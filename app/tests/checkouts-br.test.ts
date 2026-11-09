import { test } from "node:test";
import assert from "node:assert/strict";
import {
  bodySecretOk, braipAmount, normalizeBraip, normalizeCakto, normalizeGreenn, normalizeMonetizze, normalizePerfectPay,
  normalizeTicto, parseForm,
} from "../src/lib/checkouts.ts";

// Exemplos montados a partir da documentação pública de cada checkout (novembro de 2026).

test("Perfect Pay: venda aprovada com UTMs em metadata, valor em reais", () => {
  const n = normalizePerfectPay({
    token: "b3e2f1a4c5d6789012345678abcdef01", code: "PPCPM123456789", sale_amount: 197.9, currency_enum_key: "BRL",
    payment_type_enum_key: "credit_card", sale_status_enum: 2, sale_status_enum_key: "approved",
    date_created: "2026-07-20 14:32:10", date_approved: "2026-07-20 14:32:15",
    product: { code: "PPPB0000", name: "Curso de Marketing Digital" },
    customer: { full_name: "Maria Silva", email: "maria@exemplo.com", phone_formated_ddi: "+5511999999999", ip: "200.1.1.1" },
    metadata: { src: null, sck: null, utm_source: "FB", utm_medium: "Conjunto|222", utm_campaign: "Campanha|111", utm_content: "Anúncio|333", utm_term: null, ttclid: null },
  })!;
  assert.equal(n.externalId, "PPCPM123456789");
  assert.equal(n.status, "approved");
  assert.equal(n.amountCents, 19790);
  assert.equal(n.paymentMethod, "card");
  assert.equal(n.utm_campaign, "Campanha|111");
  assert.equal(n.email, "maria@exemplo.com");
  assert.equal(n.approvedAt?.toISOString(), "2026-07-20T17:32:15.000Z"); // horário de Brasília
});

test("Perfect Pay: status normalizados e ignorados", () => {
  const base = { code: "X1", sale_amount: 10 };
  assert.equal(normalizePerfectPay({ ...base, sale_status_enum: 1 })!.status, "pending");
  assert.equal(normalizePerfectPay({ ...base, sale_status_enum: 7 })!.status, "refunded");
  assert.equal(normalizePerfectPay({ ...base, sale_status_enum: 9 })!.status, "chargeback");
  assert.equal(normalizePerfectPay({ ...base, sale_status_enum: 6 })!.status, "refused");
  assert.equal(normalizePerfectPay({ ...base, sale_status_enum: 12 }), null);
});

test("Ticto: venda realizada, valor em centavos, 'Não Informado' vira vazio e sck com IDs do Meta", () => {
  const n = normalizeTicto({
    version: "2.0", status: "authorized", status_date: "2024-05-20 14:49:14", token: "tok", payment_method: "credit_card",
    tracking: { utm_source: "Não Informado", utm_medium: "Não Informado", utm_campaign: "Não Informado", utm_content: "Não Informado", utm_term: "Não Informado", src: "Não Informado", sck: "120001-120002-120003" },
    order: { id: 710, hash: "TOCE0E1122005PDB10HZ", transaction_hash: "TPC12CE162005BN72QGD", paid_amount: 10000, order_date: "2024-05-20 14:49:06" },
    item: { product_name: "PRODUTO TICTO", amount: 10000 },
    customer: { name: "João", email: "joao@exemplo.com", phone: { ddi: "55", ddd: "11", number: "999999999" } },
  })!;
  assert.equal(n.externalId, "TOCE0E1122005PDB10HZ");
  assert.equal(n.status, "approved");
  assert.equal(n.amountCents, 10000);
  assert.equal(n.productName, "PRODUTO TICTO");
  assert.equal(n.utm_source, "FB");
  assert.equal(n.utm_campaign, "120001");
  assert.equal(n.utm_content, "120003");
  assert.equal(n.buyer?.phone, "5511999999999");
  assert.equal(normalizeTicto({ status: "pix_created", order: { hash: "A" } })!.status, "pending");
  assert.equal(normalizeTicto({ status: "chargeback", order: { hash: "A" } })!.status, "chargeback");
  assert.equal(normalizeTicto({ status: "abandoned_cart" }), null);
  assert.equal(normalizeTicto({ status: "card_exchanged", order: { hash: "A" } }), null);
});

test("Cakto: compra aprovada pelo evento, valor em reais, UTMs dentro de data", () => {
  const n = normalizeCakto({
    secret: "123", event: "purchase_approved",
    data: {
      id: "81b408ee-2a91-427d-80bd-226cbeae1fa0", refId: "AUAe5xK", status: "paid", amount: 5.55, paymentMethod: "pix",
      customer: { name: "Example", email: "Example@Example.com", phone: "34999999999" },
      product: { name: "Webhook Example" }, paidAt: "2024-08-22T11:39:57.113068-03:00", createdAt: "2024-08-22T11:38:32.945877-03:00",
      utm_source: "FB", utm_campaign: "Campanha|111",
    },
  })!;
  assert.equal(n.externalId, "81b408ee-2a91-427d-80bd-226cbeae1fa0");
  assert.equal(n.status, "approved");
  assert.equal(n.amountCents, 555);
  assert.equal(n.paymentMethod, "pix");
  assert.equal(n.utm_campaign, "Campanha|111");
  assert.equal(normalizeCakto({ event: "refund", data: { id: "x", amount: 1 } })!.status, "refunded");
  assert.equal(normalizeCakto({ event: "pix_gerado", data: { id: "x", amount: 1 } })!.status, "pending");
  assert.equal(normalizeCakto({ event: "checkout_abandonment", data: {} }), null);
});

test("Greenn: venda paga com UTMs em saleMetas; contrato é ignorado", () => {
  const n = normalizeGreenn({
    oldStatus: "waiting_payment", currentStatus: "paid", type: "sale", event: "saleUpdated",
    product: { name: "Curso X", amount: 99 },
    sale: { id: 4521, status: "paid", amount: 99, method: "PIX", created_at: "2026-11-01 10:00:00", updated_at: "2026-11-01 10:05:00" },
    client: { name: "Ana", email: "ana@exemplo.com", cellphone: "11999999999" },
    saleMetas: [{ meta_key: "utm_source", meta_value: "FB" }, { meta_key: "utm_campaign", meta_value: "Campanha|111" }],
  })!;
  assert.equal(n.externalId, "4521");
  assert.equal(n.status, "approved");
  assert.equal(n.amountCents, 9900);
  assert.equal(n.utm_campaign, "Campanha|111");
  assert.equal(n.paymentMethod, "pix");
  assert.equal(normalizeGreenn({ type: "contract", currentStatus: "paid" }), null);
  assert.equal(normalizeGreenn({ type: "sale", currentStatus: "chargedback", sale: { id: 1 } })!.status, "chargeback");
});

test("Monetizze: formulário com venda[...] e chave única", () => {
  const raw = new URLSearchParams({
    chave_unica: "82e98fd17562ae451ba4f9e3b9c2eab6", "produto[nome]": "Produto M", "venda[codigo]": "123456",
    "venda[status]": "Finalizada", "venda[codigo_status]": "2", "venda[valor]": "1457.00", "venda[dataInicio]": "2026-11-01 10:00:00",
    "venda[dataFinalizada]": "2026-11-01 10:10:00", "venda[formaPagamento]": "Cartão de crédito",
    "venda[utm_source]": "FB", "venda[utm_campaign]": "Campanha|111", "comprador[email]": "c@exemplo.com", "comprador[nome]": "Carla",
  }).toString();
  const p = parseForm(raw);
  assert.equal(bodySecretOk("monetizze", "82e98fd17562ae451ba4f9e3b9c2eab6", p), true);
  assert.equal(bodySecretOk("monetizze", "outra", p), false);
  const n = normalizeMonetizze(p)!;
  assert.equal(n.externalId, "123456");
  assert.equal(n.status, "approved");
  assert.equal(n.amountCents, 145700);
  assert.equal(n.paymentMethod, "card");
  assert.equal(n.utm_campaign, "Campanha|111");
  assert.equal(n.email, "c@exemplo.com");
  assert.equal(normalizeMonetizze(parseForm("venda[codigo]=9&venda[codigo_status]=4&venda[valor]=10.00"))!.status, "refunded");
  assert.equal(normalizeMonetizze(parseForm("comprador[email]=x@y.com")), null); // carrinho abandonado
});

test("Braip: status pelo texto, valor em centavos ou reais", () => {
  const n = normalizeBraip({
    basic_authentication: "chave", type: "STATUS_ALTERADO", trans_key: "VEN123", trans_status: "Pagamento Aprovado",
    trans_total_value: "9700", trans_createdate: "2026-11-01 10:00:00", trans_updatedate: "2026-11-01 10:05:00",
    product_name: "Produto B", client_email: "b@exemplo.com", utm_source: "FB", utm_campaign: "Campanha|111",
  })!;
  assert.equal(n.status, "approved");
  assert.equal(n.amountCents, 9700);
  assert.equal(n.utm_campaign, "Campanha|111");
  assert.equal(braipAmount("97.00"), 9700);
  assert.equal(braipAmount("97,00"), 9700);
  assert.equal(normalizeBraip({ trans_key: "A", trans_status: "Aguardando Pagamento" })!.status, "pending");
  assert.equal(normalizeBraip({ trans_key: "A", trans_status: "Chargeback" })!.status, "chargeback");
  assert.equal(normalizeBraip({ trans_key: "A", trans_status: "Devolvida" })!.status, "refunded");
  assert.equal(normalizeBraip({ trans_key: "A", trans_status: "Cancelada" })!.status, "refused");
  assert.equal(normalizeBraip({ type: "CARRINHO_ABANDONADO" }), null);
  assert.equal(bodySecretOk("braip", "chave", { basic_authentication: "chave" }), true);
});

test("token no corpo: Perfect Pay, Ticto e Cakto; Greenn não tem", () => {
  assert.equal(bodySecretOk("perfectpay", "abc", { token: "abc" }), true);
  assert.equal(bodySecretOk("perfectpay", "abc", { token: "xyz" }), false);
  assert.equal(bodySecretOk("ticto", "abc", {}), false);
  assert.equal(bodySecretOk("cakto", "123", { secret: "123" }), true);
  assert.equal(bodySecretOk("greenn", "qualquer", {}), true);
  assert.equal(bodySecretOk("ticto", null, {}), true); // sem segredo cadastrado, vale a URL
});
