// Adaptadores dos checkouts brasileiros: payload da plataforma -> pedido do Clickify.
// Funções puras (sem banco), testadas em tests/checkouts.test.ts com exemplos montados a partir
// da documentação de cada plataforma. Confirmar com a 1ª venda real de cada uma (o evento cru
// fica guardado em webhook_events).

import crypto from "node:crypto";
import {
  fbclidFromUrl, mergeUtms, paymentMethodOf, str, toCents, type Buyer, type NormalizedOrder, type OrderStatus,
} from "./normalize.ts"; // com extensão: os testes rodam direto no Node
import type { CheckoutPlatform } from "./platforms.ts";
export type { CheckoutPlatform };

type Obj = Record<string, unknown>;

// Lê um caminho ignorando maiúsculas: a Kiwify manda "Customer.email" no webhook e "customer.email" na API.
export function get(o: unknown, path: string): unknown {
  let cur: unknown = o;
  for (const key of path.split(".")) {
    if (cur === null || typeof cur !== "object") return undefined;
    if (Array.isArray(cur)) {
      cur = cur[Number(key)];
      continue;
    }
    const rec = cur as Obj;
    const found = Object.keys(rec).find((k) => k.toLowerCase() === key.toLowerCase());
    cur = found === undefined ? undefined : rec[found];
  }
  return cur;
}

function first(o: unknown, ...paths: string[]): unknown {
  for (const p of paths) {
    const v = get(o, p);
    if (v !== undefined && v !== null && v !== "") return v;
  }
  return undefined;
}

// Datas sem fuso ("2026-11-01 14:03" na Kiwify, "2026-11-01 14:03:00.000000" na Yampi) estão no
// horário de Brasília; sem isto o servidor (em UTC) erraria a venda em 3 horas, às vezes de dia.
export function toDateBr(v: unknown, tz = "-03:00"): Date | null {
  if (v === null || v === undefined || v === "") return null;
  if (typeof v === "number") return new Date(v > 1e12 ? v : v * 1000);
  const s = String(v).trim();
  const m = s.match(/^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2}(?::\d{2})?)(\.\d+)?$/);
  const d = m ? new Date(`${m[1]}T${m[2].length === 5 ? `${m[2]}:00` : m[2]}${tz}`) : new Date(s);
  return Number.isNaN(d.getTime()) ? null : d;
}

// Comprador: para cada campo, os caminhos possíveis no payload daquela plataforma.
function buyer(o: unknown, paths: Partial<Record<keyof Buyer, string[]>>): Buyer {
  const out: Buyer = {};
  for (const [k, ps] of Object.entries(paths) as [keyof Buyer, string[]][]) out[k] = str(first(o, ...ps));
  const url = first(o, "url", "checkout_url", "TrackingParameters.url");
  if (!out.fbclid) out.fbclid = fbclidFromUrl(url);
  out.url = str(url);
  return out;
}

function reais(v: unknown): number {
  return toCents(v);
}

function cents(v: unknown): number {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? Math.round(n) : 0;
}

function build(o: Omit<NormalizedOrder, "currency"> & { currency?: unknown }): NormalizedOrder {
  return { ...o, currency: (str(o.currency) ?? "BRL").toUpperCase() };
}

// ---------------- Kiwify ----------------
const KIWIFY: Record<string, OrderStatus> = {
  paid: "approved", approved: "approved", waiting_payment: "pending", pending: "pending",
  refused: "refused", refunded: "refunded", chargedback: "chargeback", chargeback: "chargeback",
};

export function normalizeKiwify(p: Obj): NormalizedOrder | null {
  const rawStatus = str(first(p, "order_status", "status"))?.toLowerCase();
  // Carrinho abandonado não tem status: não é pedido.
  if (!rawStatus) return null;
  const status = KIWIFY[rawStatus];
  if (!status) throw new Error(`status da Kiwify desconhecido: ${rawStatus}`);
  const id = str(first(p, "order_id", "id"));
  if (!id) throw new Error("pedido da Kiwify sem order_id");
  const tracking = (first(p, "TrackingParameters", "tracking") ?? {}) as Obj;
  return build({
    externalId: id,
    status,
    // Kiwify manda valores em centavos (ex.: 10388 = R$ 103,88).
    amountCents: cents(first(p, "Commissions.charge_amount", "payment.charge_amount", "Commissions.product_base_price", "payment.product_base_price")),
    currency: first(p, "Commissions.currency", "payment.charge_currency", "currency"),
    productName: str(first(p, "Product.product_name", "product.name")),
    email: str(first(p, "Customer.email", "customer.email")),
    orderedAt: toDateBr(first(p, "created_at")) ?? new Date(),
    approvedAt: status === "approved" ? toDateBr(first(p, "approved_date")) ?? new Date() : toDateBr(first(p, "approved_date")),
    paymentMethod: paymentMethodOf(first(p, "payment_method")),
    buyer: buyer(p, {
      name: ["Customer.full_name", "customer.full_name", "Customer.first_name"], phone: ["Customer.mobile", "customer.mobile"],
      city: ["Customer.city"], state: ["Customer.state"], zip: ["Customer.zipcode"], document: ["Customer.CPF", "Customer.cnpj"],
      ip: ["Customer.ip", "customer.ip"], fbclid: ["TrackingParameters.fbclid"],
    }),
    ...mergeUtms(tracking),
  });
}

// ---------------- Hotmart ----------------
const HOTMART: Record<string, OrderStatus> = {
  APPROVED: "approved", COMPLETE: "approved",
  WAITING_PAYMENT: "pending", PRINTED_BILLET: "pending", BILLET_PRINTED: "pending", PROCESSING_TRANSACTION: "pending",
  STARTED: "pending", UNDER_ANALISYS: "pending", UNDER_ANALYSIS: "pending", PRE_ORDER: "pending", OVERDUE: "pending",
  CANCELLED: "refused", CANCELED: "refused", EXPIRED: "refused", NO_FUNDS: "refused", BLOCKED: "refused",
  REFUNDED: "refunded", PARTIALLY_REFUNDED: "refunded",
  CHARGEBACK: "chargeback", DISPUTE: "chargeback", PROTEST: "chargeback",
};

// A Hotmart não repassa utm_*. O Clickify manda colar os IDs do Meta no parâmetro sck
// (ex.: sck=120001-120002-120003) e lê aqui, na ordem campanha, conjunto, anúncio.
export function metaIdsFrom(...values: unknown[]): string[] {
  for (const v of values) {
    const ids = String(v ?? "").match(/\d{6,}/g);
    if (ids?.length) return ids.slice(0, 3);
  }
  return [];
}

export function normalizeHotmart(p: Obj): NormalizedOrder {
  const d = (get(p, "data") ?? p) as Obj;
  const id = str(first(d, "purchase.transaction"));
  if (!id) throw new Error("compra da Hotmart sem purchase.transaction");
  const raw = str(first(d, "purchase.status"))?.toUpperCase() ?? str(get(p, "event"))?.replace(/^PURCHASE_/, "") ?? "";
  const status = HOTMART[raw];
  if (!status) throw new Error(`status da Hotmart desconhecido: ${raw || "(vazio)"}`);
  const [campaign, adset, ad] = metaIdsFrom(get(d, "purchase.origin.sck"), get(d, "purchase.origin.xcod"));
  return build({
    externalId: id,
    status,
    // Hotmart manda o valor em reais (double).
    amountCents: reais(first(d, "purchase.price.value", "purchase.full_price.value")),
    currency: first(d, "purchase.price.currency_value"),
    productName: str(first(d, "product.name")),
    email: str(first(d, "buyer.email")),
    orderedAt: toDateBr(first(d, "purchase.order_date")) ?? new Date(),
    approvedAt: status === "approved" ? toDateBr(first(d, "purchase.approved_date")) ?? new Date() : toDateBr(first(d, "purchase.approved_date")),
    paymentMethod: paymentMethodOf(first(d, "purchase.payment.type")),
    buyer: buyer(d, {
      name: ["buyer.name"], phone: ["buyer.checkout_phone", "buyer.phone"], city: ["buyer.address.city"],
      state: ["buyer.address.state"], zip: ["buyer.address.zipcode"], country: ["buyer.address.country_iso"],
      document: ["buyer.document"],
    }),
    utm_source: str(first(d, "purchase.origin.src")) ?? (campaign ? "FB" : null),
    utm_campaign: campaign ?? null,
    utm_medium: adset ?? null,
    utm_content: ad ?? null,
    utm_term: null,
  });
}

// ---------------- Yampi ----------------
const YAMPI: Record<string, OrderStatus> = {
  paid: "approved", authorized: "approved", invoiced: "approved", shipped: "approved", on_carriage: "approved",
  delivered: "approved", handling_products: "approved",
  waiting_payment: "pending", pending: "pending", in_review: "pending",
  cancelled: "refused", canceled: "refused", refused: "refused",
  refunded: "refunded", chargeback: "chargeback",
};

export function normalizeYampi(p: Obj): NormalizedOrder | null {
  const event = str(get(p, "event")) ?? "";
  if (event && !event.startsWith("order.")) return null; // produto, cliente, carrinho: não é pedido
  const r = (get(p, "resource") ?? p) as Obj;
  const id = str(first(r, "id", "number"));
  if (!id) throw new Error("pedido da Yampi sem id");
  const alias = str(first(r, "status.data.alias", "status.alias", "status"))?.toLowerCase() ?? "";
  const status = YAMPI[alias] ?? (event === "order.paid" ? "approved" : undefined);
  if (!status) throw new Error(`status da Yampi desconhecido: ${alias || "(vazio)"}`);
  return build({
    externalId: id,
    status,
    amountCents: reais(first(r, "value_total", "buyer_value_total")),
    currency: "BRL",
    productName: str(first(r, "items.data.0.sku.data.title", "items.data.0.name")),
    email: str(first(r, "customer.data.email", "customer.email")),
    orderedAt: toDateBr(first(r, "created_at.date", "created_at")) ?? new Date(),
    approvedAt: status === "approved" ? toDateBr(first(r, "updated_at.date", "updated_at")) ?? new Date() : null,
    paymentMethod: paymentMethodOf(first(r, "payments.0.alias", "payments.data.0.alias", "payment_method")),
    buyer: buyer(r, {
      name: ["customer.data.name", "customer.data.first_name"], phone: ["customer.data.phone.full_number", "customer.data.phone"],
      city: ["shipping_address.data.city"], state: ["shipping_address.data.uf"], zip: ["shipping_address.data.zipcode"],
      document: ["customer.data.cpf"], ip: ["ip"], userAgent: ["user_agent"],
    }),
    ...mergeUtms(r),
  });
}

// ---------------- Eduzz ----------------
const EDUZZ: Record<string, OrderStatus> = {
  paid: "approved", approved: "approved",
  open: "pending", waiting_payment: "pending", waitingpayment: "pending", scheduled: "pending", recovering: "pending",
  negotiated: "pending",
  canceled: "refused", cancelled: "refused", expired: "refused",
  refunded: "refunded", waiting_refund: "refunded", waitingrefund: "refunded",
  chargeback: "chargeback",
};

export function normalizeEduzz(p: Obj): NormalizedOrder | null {
  const event = str(get(p, "event")) ?? "";
  if (event && !event.includes("invoice")) return null; // eventos de contrato, aluno...: não é pedido
  const d = (get(p, "data") ?? p) as Obj;
  const id = str(first(d, "id"));
  if (!id) throw new Error("fatura da Eduzz sem id");
  const fromEvent = event.split(".").pop()?.replace(/^invoice_/, "") ?? "";
  const raw = (str(first(d, "status")) ?? fromEvent).toLowerCase().replace(/\s/g, "_");
  const status = EDUZZ[raw] ?? EDUZZ[fromEvent];
  if (!status) throw new Error(`status da Eduzz desconhecido: ${raw || "(vazio)"}`);
  const utm = (get(d, "utm") ?? {}) as Obj;
  return build({
    externalId: id,
    status,
    // Eduzz manda em reais (ex.: 301.5).
    amountCents: reais(first(d, "paid.value", "price.value")),
    currency: first(d, "paid.currency", "price.currency"),
    productName: str(first(d, "items.0.name")),
    email: str(first(d, "buyer.email", "student.email")),
    orderedAt: toDateBr(first(d, "createdAt")) ?? new Date(),
    approvedAt: status === "approved" ? toDateBr(first(d, "paidAt")) ?? new Date() : toDateBr(first(d, "paidAt")),
    paymentMethod: paymentMethodOf(first(d, "paymentMethod", "payment.method")),
    buyer: buyer(d, {
      name: ["buyer.name"], phone: ["buyer.cellphone", "buyer.phone"], city: ["buyer.address.city"],
      state: ["buyer.address.state"], zip: ["buyer.address.zipCode"], country: ["buyer.address.country"],
      document: ["buyer.document"],
    }),
    utm_source: str(get(utm, "source")),
    utm_medium: str(get(utm, "medium")),
    utm_campaign: str(get(utm, "campaign")),
    utm_content: str(get(utm, "content")),
    utm_term: str(get(utm, "term")),
  });
}

// ---------------- Assinaturas ----------------
function hmac(alg: "sha1" | "sha256", secret: string, body: string, enc: "hex" | "base64") {
  return crypto.createHmac(alg, secret).update(body, "utf8").digest(enc);
}

function same(a: string, b: string) {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}

// Cada plataforma prova a origem de um jeito. Sem segredo cadastrado, o token da URL é a única proteção.
export function signatureOk(platform: CheckoutPlatform, secret: string | null, raw: string, headers: Headers, url: URL): boolean {
  if (!secret) return true;
  const h = (name: string) => headers.get(name)?.trim() ?? "";
  switch (platform) {
    case "shopify":
      return same(h("x-shopify-hmac-sha256"), hmac("sha256", secret, raw, "base64"));
    case "kiwify":
      // HMAC-SHA1 do corpo exatamente como chegou, em hex, no parâmetro ?signature= da URL.
      return same((url.searchParams.get("signature") ?? "").toLowerCase(), hmac("sha1", secret, raw, "hex"));
    case "yampi":
      return same(h("x-yampi-hmac-sha256"), hmac("sha256", secret, raw, "base64"));
    case "eduzz": {
      // A documentação não diz se é hex ou base64: aceita os dois.
      const given = h("x-signature");
      return same(given.toLowerCase(), hmac("sha256", secret, raw, "hex")) || same(given, hmac("sha256", secret, raw, "base64"));
    }
    case "hotmart":
      return same(h("x-hotmart-hottok"), secret);
    default:
      return true;
  }
}

// ================= Checkouts novos (2026-11) =================
// Montados pela documentação pública de cada um (Perfect Pay, Ticto, Cakto, Greenn, Monetizze) e,
// na Braip, pelo formato conhecido do postback. Todos começam como "beta" até a 1ª venda real.

// "Não Informado" (Ticto) e afins viram vazio.
function clean(v: unknown): string | null {
  const s = str(v);
  return s && !/^(n[ãa]o informado|null|undefined|-)$/i.test(s) ? s : null;
}

type U = ReturnType<typeof mergeUtms>;

function utmsOf(...sources: unknown[]): U {
  const objs = sources.filter((s): s is Obj => !!s && typeof s === "object" && !Array.isArray(s));
  const u = mergeUtms(...objs);
  for (const k of Object.keys(u) as (keyof U)[]) u[k] = clean(u[k]);
  return u;
}

// Quem coloca os IDs do Meta no src/sck (como na Hotmart) também é atribuído.
function withSck(u: U, ...sck: unknown[]): U {
  if (u.utm_campaign) return u;
  const [campaign, adset, ad] = metaIdsFrom(...sck.map(clean));
  return campaign ? { ...u, utm_source: u.utm_source ?? "FB", utm_campaign: campaign, utm_medium: adset ?? null, utm_content: ad ?? null } : u;
}

// ---------------- Perfect Pay ----------------
// sale_status_enum já chega normalizado pela Perfect Pay (authorized/completed -> 2 etc.).
const PERFECTPAY: Record<number, OrderStatus> = {
  1: "pending", 2: "approved", 3: "pending", 4: "pending", 5: "refused", 6: "refused", 7: "refunded",
  8: "approved", 9: "chargeback", 10: "approved", 11: "refused", 13: "refused", 15: "refused", 16: "approved",
  17: "chargeback", 18: "refunded", 19: "refunded", 20: "refunded",
};

export function normalizePerfectPay(p: Obj): NormalizedOrder | null {
  const code = Number(get(p, "sale_status_enum"));
  if (code === 0 || code === 12) return null; // sem status / ainda no checkout
  const status = PERFECTPAY[code];
  if (!status) throw new Error(`status da Perfect Pay desconhecido: ${String(get(p, "sale_status_enum") ?? "(vazio)")}`);
  const id = str(get(p, "code"));
  if (!id) throw new Error("venda da Perfect Pay sem code");
  const m = (get(p, "metadata") ?? {}) as Obj;
  return build({
    externalId: id,
    status,
    amountCents: reais(get(p, "sale_amount")), // em reais (ex.: 197.90)
    currency: first(p, "currency_enum_key"),
    productName: str(first(p, "product.name", "plan.name")),
    email: str(get(p, "customer.email")),
    orderedAt: toDateBr(get(p, "date_created")) ?? new Date(),
    approvedAt: status === "approved" ? toDateBr(get(p, "date_approved")) ?? new Date() : toDateBr(get(p, "date_approved")),
    paymentMethod: paymentMethodOf(first(p, "payment_type_enum_key", "payment_method_enum_key")),
    buyer: buyer(p, {
      name: ["customer.full_name"], phone: ["customer.phone_formated_ddi", "customer.phone_number"],
      city: ["customer.city"], state: ["customer.state"], zip: ["customer.zip_code"], country: ["customer.country"],
      document: ["customer.identification_number"], ip: ["customer.ip"], userAgent: ["customer.user_agent"],
    }),
    ...withSck(utmsOf(m), get(m, "sck"), get(m, "src")),
  });
}

// ---------------- Ticto ----------------
const TICTO: Record<string, OrderStatus> = {
  authorized: "approved", paid: "approved", approved: "approved",
  waiting_payment: "pending", bank_slip_created: "pending", bank_slip_delayed: "pending", pix_created: "pending",
  refused: "refused", pix_expired: "refused", close: "refused",
  refunded: "refunded", chargeback: "chargeback", claimed: "chargeback",
};
const TICTO_IGNORE = new Set(["abandoned_cart", "trial", "card_exchanged", "extended", "uncanceled", "all_charges_paid"]);

export function normalizeTicto(p: Obj): NormalizedOrder | null {
  const raw = str(get(p, "status"))?.toLowerCase() ?? "";
  // Carrinho abandonado e eventos só de assinatura (cartão trocado, trial...) não mudam a venda.
  if (!raw || TICTO_IGNORE.has(raw) || raw.startsWith("subscription") || raw.startsWith("trial")) return null;
  const status = TICTO[raw];
  if (!status) throw new Error(`status da Ticto desconhecido: ${raw}`);
  const id = str(first(p, "order.hash", "order.transaction_hash", "transaction.hash", "order.id"));
  if (!id) throw new Error("pedido da Ticto sem order.hash");
  const t = (get(p, "tracking") ?? {}) as Obj;
  const phone = [str(get(p, "customer.phone.ddi")), str(get(p, "customer.phone.ddd")), str(get(p, "customer.phone.number"))].filter(Boolean).join("");
  const b = buyer(p, {
    name: ["customer.name"], city: ["customer.address.city"], state: ["customer.address.state"],
    zip: ["customer.address.zip_code"], country: ["customer.address.country"], document: ["customer.cpf", "customer.cnpj"],
  });
  return build({
    externalId: id,
    status,
    amountCents: cents(first(p, "order.paid_amount", "item.amount")), // em centavos
    currency: "BRL",
    productName: str(first(p, "item.product_name", "item.offer_name")),
    email: str(get(p, "customer.email")),
    orderedAt: toDateBr(get(p, "order.order_date")) ?? new Date(),
    approvedAt: status === "approved" ? toDateBr(get(p, "status_date")) ?? new Date() : null,
    paymentMethod: paymentMethodOf(get(p, "payment_method")),
    buyer: { ...b, phone: phone || b.phone },
    ...withSck(utmsOf(t), get(t, "sck"), get(t, "src")),
  });
}

// ---------------- Cakto ----------------
const CAKTO_EVENT: Record<string, OrderStatus> = {
  purchase_approved: "approved", subscription_renewed: "approved",
  purchase_refused: "refused", pix_gerado: "pending", boleto_gerado: "pending", picpay_gerado: "pending",
  refund: "refunded", chargeback: "chargeback",
};
const CAKTO_STATUS: Record<string, OrderStatus> = {
  paid: "approved", authorized: "approved", waiting_payment: "pending", pending: "pending", processing: "pending",
  refused: "refused", canceled: "refused", cancelled: "refused", expired: "refused",
  refunded: "refunded", chargedback: "chargeback", chargeback: "chargeback",
};

export function normalizeCakto(p: Obj): NormalizedOrder | null {
  const event = str(get(p, "event"))?.toLowerCase() ?? "";
  if (event === "checkout_abandonment" || event === "subscription_canceled") return null;
  const d = (get(p, "data") ?? p) as Obj;
  const status = CAKTO_EVENT[event] ?? CAKTO_STATUS[str(get(d, "status"))?.toLowerCase() ?? ""];
  if (!status) throw new Error(`evento da Cakto desconhecido: ${event || "(vazio)"}`);
  const id = str(first(d, "id", "refId"));
  if (!id) throw new Error("pedido da Cakto sem id");
  return build({
    externalId: id,
    status,
    amountCents: reais(first(d, "amount", "baseAmount", "offer.price")), // em reais (ex.: 5.55)
    currency: "BRL",
    productName: str(first(d, "product.name", "offer.name")),
    email: str(get(d, "customer.email")),
    orderedAt: toDateBr(get(d, "createdAt")) ?? new Date(),
    approvedAt: status === "approved" ? toDateBr(get(d, "paidAt")) ?? new Date() : toDateBr(get(d, "paidAt")),
    paymentMethod: paymentMethodOf(get(d, "paymentMethod")),
    buyer: buyer(d, { name: ["customer.name"], phone: ["customer.phone"], document: ["customer.docNumber", "customer.document"] }),
    // A documentação não mostra onde vêm as UTMs; integrações relatam que chegam dentro de data.
    ...withSck(utmsOf(d, get(d, "utm"), get(d, "tracking"), get(d, "utms")), get(d, "sck"), get(d, "src")),
  });
}

// ---------------- Wiapy ----------------
// Formato ainda nao confirmado com evento real: normalizador tolerante aos campos
// comuns (status PT/EN, valor em reais ou centavos, UTMs). Evento nao-venda -> null.
const WIAPY_STATUS: Record<string, OrderStatus> = {
  paid: "approved", approved: "approved", aprovada: "approved", pago: "approved",
  pending: "pending", waiting_payment: "pending", pendente: "pending", aguardando: "pending",
  refused: "refused", recusada: "refused", canceled: "refused", cancelled: "refused", expired: "refused",
  refunded: "refunded", reembolsada: "refunded", chargeback: "chargeback", chargedback: "chargeback",
};
export function normalizeWiapy(p: Obj): NormalizedOrder | null {
  const d = (get(p, "data") ?? get(p, "order") ?? p) as Obj;
  const raw = str(first(d, "status", "payment_status", "event"))?.toLowerCase() ?? "";
  const status = WIAPY_STATUS[raw];
  if (!status) return null;
  const id = str(first(d, "id", "order_id", "transaction_id", "refId"));
  if (!id) throw new Error("pedido da Wiapy sem id");
  const amount = first(d, "amount", "total", "value", "price", "offer.price");
  return build({
    externalId: id, status,
    amountCents: typeof amount === "number" && amount >= 1000 && Number.isInteger(amount) ? amount : reais(amount),
    currency: "BRL",
    productName: str(first(d, "product.name", "offer.name", "product_name")),
    email: str(first(d, "customer.email", "buyer.email", "email")),
    orderedAt: toDateBr(first(d, "createdAt", "created_at")) ?? new Date(),
    approvedAt: status === "approved" ? toDateBr(first(d, "paidAt", "paid_at")) ?? new Date() : null,
    paymentMethod: paymentMethodOf(first(d, "paymentMethod", "payment_method")),
    buyer: buyer(d, { name: ["customer.name", "buyer.name"], phone: ["customer.phone", "buyer.phone"], document: ["customer.document", "customer.docNumber"] }),
    ...withSck(utmsOf(d, get(d, "utm"), get(d, "tracking"), get(d, "utms")), get(d, "sck"), get(d, "src")),
  });
}

// ---------------- Greenn ----------------
const GREENN: Record<string, OrderStatus> = {
  paid: "approved", waiting_payment: "pending", created: "pending",
  refused: "refused", refunded: "refunded", chargedback: "chargeback", chargeback: "chargeback",
};

export function normalizeGreenn(p: Obj): NormalizedOrder | null {
  // Contratos (assinaturas) e abandono de carrinho: a venda chega no seu próprio evento "sale".
  if ((str(get(p, "type"))?.toLowerCase() ?? "sale") !== "sale") return null;
  const raw = str(first(p, "currentStatus", "sale.status"))?.toLowerCase() ?? "";
  const status = GREENN[raw];
  if (!status) throw new Error(`status da Greenn desconhecido: ${raw || "(vazio)"}`);
  const id = str(get(p, "sale.id"));
  if (!id || id === "0") throw new Error("venda da Greenn sem sale.id");
  // UTMs e afins chegam como uma lista de { meta_key, meta_value }.
  const metas: Obj = {};
  const list = get(p, "saleMetas");
  if (Array.isArray(list)) for (const m of list) {
    const k = str(get(m, "meta_key"))?.toLowerCase();
    if (k) metas[k] = get(m, "meta_value");
  }
  return build({
    externalId: id,
    status,
    amountCents: reais(first(p, "sale.amount", "product.amount")), // em reais
    currency: "BRL",
    productName: str(get(p, "product.name")),
    email: str(get(p, "client.email")),
    orderedAt: toDateBr(get(p, "sale.created_at")) ?? new Date(),
    approvedAt: status === "approved" ? toDateBr(get(p, "sale.updated_at")) ?? new Date() : null,
    paymentMethod: paymentMethodOf(get(p, "sale.method")),
    buyer: buyer(p, {
      name: ["client.name"], phone: ["client.cellphone"], city: ["client.city"], state: ["client.uf"],
      zip: ["client.zipcode"], document: ["client.cpf_cnpj"],
    }),
    ...withSck(utmsOf(metas), metas.sck, metas.src),
  });
}

// ---------------- Monetizze ----------------
// codigo_status: 1 aguardando, 2 finalizada, 3 cancelada, 4 devolvida, 5 bloqueada, 6 completa.
const MONETIZZE_CODE: Record<number, OrderStatus> = { 1: "pending", 2: "approved", 3: "refused", 4: "refunded", 5: "refused", 6: "approved" };
const MONETIZZE_TEXT: Record<string, OrderStatus> = {
  "aguardando pagamento": "pending", finalizada: "approved", completa: "approved", cancelada: "refused",
  devolvida: "refunded", bloqueada: "refused", chargeback: "chargeback", "em disputa": "chargeback",
};

export function normalizeMonetizze(p: Obj): NormalizedOrder | null {
  const v = (get(p, "venda") ?? {}) as Obj;
  const id = str(get(v, "codigo"));
  if (!id) return null; // sem código de venda = recuperação de carrinho abandonado
  const text = str(get(v, "status"))?.toLowerCase() ?? "";
  const status = MONETIZZE_CODE[Number(get(v, "codigo_status"))] ?? MONETIZZE_TEXT[text];
  if (!status) throw new Error(`status da Monetizze desconhecido: ${text || String(get(v, "codigo_status") ?? "(vazio)")}`);
  return build({
    externalId: id,
    status,
    amountCents: reais(get(v, "valor")), // em reais (ex.: 1457.00)
    currency: "BRL",
    productName: str(get(p, "produto.nome")),
    email: str(get(p, "comprador.email")),
    orderedAt: toDateBr(get(v, "dataInicio")) ?? new Date(),
    approvedAt: status === "approved" ? toDateBr(get(v, "dataFinalizada")) ?? new Date() : toDateBr(get(v, "dataFinalizada")),
    paymentMethod: paymentMethodOf(get(v, "formaPagamento")),
    buyer: buyer(p, {
      name: ["comprador.nome"], phone: ["comprador.telefone"], city: ["comprador.cidade"], state: ["comprador.estado"],
      zip: ["comprador.cep"], country: ["comprador.pais"], document: ["comprador.cnpj_cpf"],
    }),
    ...withSck(utmsOf(v), get(v, "src")),
  });
}

// ---------------- Braip ----------------
// Postback "STATUS_ALTERADO". A Braip não publica a documentação fora da conta: o status é lido
// pelo texto (mais estável que o código) e a venda fica marcada como beta até a 1ª venda real.
const BRAIP: [RegExp, OrderStatus][] = [
  [/chargeback|contesta/, "chargeback"],
  [/estorn|devolvid|reembols/, "refunded"],
  [/aprovad|completa|finalizad|^pago$|^paga$/, "approved"],
  [/aguardando|pendente|processamento|an[aá]lise|atrasad|parcialmente/, "pending"],
  [/cancelad|recusad|expirad|bloquead/, "refused"],
];

// Valor sem casas decimais vem em centavos ("9700"); com ponto ou vírgula, em reais ("97.00").
export function braipAmount(v: unknown): number {
  const s = String(v ?? "").trim();
  if (!s) return 0;
  return /[.,]/.test(s) ? reais(s) : cents(s);
}

export function normalizeBraip(p: Obj): NormalizedOrder | null {
  const type = str(get(p, "type"))?.toUpperCase() ?? "";
  if (type.includes("ABANDON")) return null;
  const id = str(first(p, "trans_key", "trans_code"));
  if (!id) return null;
  const text = str(get(p, "trans_status"))?.toLowerCase() ?? "";
  const status = BRAIP.find(([re]) => re.test(text))?.[1];
  if (!status) throw new Error(`status da Braip desconhecido: ${text || "(vazio)"}`);
  return build({
    externalId: id,
    status,
    amountCents: braipAmount(first(p, "trans_total_value", "trans_value")),
    currency: "BRL",
    productName: str(first(p, "product_name", "prod_name", "plan_name")),
    email: str(first(p, "client_email", "email")),
    orderedAt: toDateBr(get(p, "trans_createdate")) ?? new Date(),
    approvedAt: status === "approved" ? toDateBr(get(p, "trans_updatedate")) ?? new Date() : null,
    paymentMethod: paymentMethodOf(first(p, "trans_payment_name", "trans_payment")),
    buyer: buyer(p, { name: ["client_name"], phone: ["client_cel", "client_phone"], document: ["client_documment", "client_document"] }),
    ...withSck(utmsOf(p, get(p, "meta"), get(p, "tracking")), get(p, "src"), get(p, "sck")),
  });
}

// Plataformas que provam a origem com um campo no próprio corpo (comparado ao segredo cadastrado).
const BODY_SECRET: Partial<Record<CheckoutPlatform, string[]>> = {
  perfectpay: ["token"], ticto: ["token"], cakto: ["secret"], monetizze: ["chave_unica"], braip: ["basic_authentication"],
};

export function bodySecretOk(platform: CheckoutPlatform, secret: string | null, payload: Obj): boolean {
  const fields = BODY_SECRET[platform];
  if (!secret || !fields) return true;
  return same(str(first(payload, ...fields)) ?? "", secret.trim());
}

// Monetizze e Braip mandam como formulário (venda[valor]=97.00). Vira o mesmo objeto do JSON.
export function parseForm(raw: string): Obj {
  const out: Obj = {};
  for (const [key, value] of new URLSearchParams(raw)) {
    const parts = key.replace(/\]/g, "").split("[");
    let cur: Obj = out;
    parts.forEach((part, i) => {
      if (i === parts.length - 1) cur[part] = value;
      else cur = (cur[part] && typeof cur[part] === "object" ? cur[part] : (cur[part] = {})) as Obj;
    });
  }
  // A Monetizze também manda o conteúdo inteiro como JSON num campo "json".
  if (typeof out.json === "string") {
    try {
      const j = JSON.parse(out.json);
      if (j && typeof j === "object" && !Array.isArray(j)) return { ...out, ...j };
    } catch { /* fica com o formulário */ }
  }
  return out;
}
