// Catálogo dos checkouts: nomes, campo de segredo e passo a passo. Sem dependências do Node,
// porque a tela de criar webhook (componente de navegador) também usa.
// Os caminhos de menu de cada plataforma mudam com frequência: os textos avisam isso.

export type CheckoutPlatform =
  | "shopify" | "kiwify" | "hotmart" | "yampi" | "eduzz"
  | "perfectpay" | "ticto" | "cakto" | "greenn" | "monetizze" | "braip" | "wiapy"
  | "generic" | "capture";

export interface PlatformInfo {
  label: string;
  beta?: boolean;
  secret: { label: string; help: string } | null;
  steps: string[];
}

export const PLATFORMS: Record<CheckoutPlatform, PlatformInfo> = {
  shopify: {
    label: "Shopify",
    secret: { label: "Chave de assinatura do Shopify", help: "Fica em Configurações → Notificações → Webhooks, no fim da página." },
    steps: [
      "No admin do Shopify: Configurações → Notificações → Webhooks.",
      "Crie um webhook para cada evento: Criação de pedido, Pagamento de pedido, Atualização de pedido e Criação de reembolso.",
      "Formato JSON, cole a URL acima e salve.",
    ],
  },
  kiwify: {
    label: "Kiwify",
    beta: true,
    secret: { label: "Token do webhook na Kiwify", help: "A Kiwify mostra o token ao criar o webhook." },
    steps: [
      "Na Kiwify, abra a área de Webhooks (em Apps) e crie um webhook novo.",
      "Cole a URL acima e escolha os produtos que entram no rastreio.",
      "Marque os eventos: Compra aprovada, Pix gerado, Boleto gerado, Compra recusada, Reembolso e Chargeback.",
      "Copie o token que a Kiwify gerar e cole no campo de token deste webhook (ou recrie o webhook aqui com ele).",
    ],
  },
  hotmart: {
    label: "Hotmart",
    beta: true,
    secret: { label: "Hottok (token da Hotmart)", help: "Aparece na tela de webhooks da Hotmart." },
    steps: [
      "Na Hotmart, abra Ferramentas → Webhook (API e notificações) e cadastre um webhook.",
      "Cole a URL acima, versão 2.0.0, e marque os eventos de compra: aprovada, completa, boleto impresso, cancelada, expirada, reembolsada e chargeback.",
      "A Hotmart não repassa UTMs: nos anúncios, use o texto de parâmetros da Hotmart que está na tela UTMs (ele manda os IDs do anúncio no campo sck).",
    ],
  },
  yampi: {
    label: "Yampi",
    beta: true,
    secret: { label: "Chave secreta do webhook na Yampi", help: "A Yampi mostra a chave ao criar o webhook." },
    steps: [
      "Na Yampi, abra a área de Webhooks e crie um webhook novo.",
      "Cole a URL acima e marque os eventos order.created, order.paid e order.status.updated.",
      "Copie a chave secreta que a Yampi mostrar e use neste webhook.",
    ],
  },
  eduzz: {
    label: "Eduzz",
    beta: true,
    secret: { label: "Chave secreta (tela Segurança da Eduzz)", help: "Gere na tela Segurança do Developers da Eduzz." },
    steps: [
      "No Developers da Eduzz, crie uma configuração de webhook com a URL acima.",
      "Marque os eventos de Fatura: paga, aguardando pagamento, cancelada, expirada, reembolsada e chargeback.",
      "Na tela Segurança, gere uma chave secreta e use neste webhook.",
    ],
  },
  perfectpay: {
    label: "Perfect Pay",
    beta: true,
    secret: { label: "Public token da Perfect Pay", help: "Fica na tela de criação do webhook, em Segurança → Public token." },
    steps: [
      "Na Perfect Pay, abra Ferramentas → Webhook - Vendas e crie um webhook.",
      "Cole a URL acima e escolha o formato PerfectPay.",
      "Marque os eventos: aprovado, aguardando pagamento, cancelado, recusado, devolvido e chargeback.",
      "Copie o Public token (em Segurança) e use neste webhook.",
    ],
  },
  ticto: {
    label: "Ticto",
    beta: true,
    secret: { label: "Token do webhook na Ticto", help: "A Ticto mostra o token na tela do webhook." },
    steps: [
      "Na Ticto, abra Integrações → Webhook e crie um webhook novo.",
      "Cole a URL acima, escolha a versão 2.0 e o formato JSON.",
      "Marque todos os eventos (ou pelo menos Venda Realizada, Pix e Boleto gerados, Recusada, Reembolso e Chargeback).",
      "Copie o token que a Ticto mostrar e use neste webhook.",
    ],
  },
  cakto: {
    label: "Cakto",
    beta: true,
    secret: { label: "Secret do webhook na Cakto", help: "A Cakto mostra o secret ao criar o webhook." },
    steps: [
      "Na Cakto, abra Integrações → Webhooks e crie um webhook novo.",
      "Cole a URL acima e marque os eventos: compra aprovada, compra recusada, Pix gerado, boleto gerado, reembolso e chargeback.",
      "Copie o secret do webhook e use aqui. Dá para mandar um evento de teste para conferir.",
    ],
  },
  greenn: {
    label: "Greenn",
    beta: true,
    secret: null,
    steps: [
      "Na Greenn, abra o produto → Entrega → Sistemas externos → Webhooks (Webhook 2.0).",
      "Cole a URL acima e marque os eventos de venda: aguardando pagamento, paga, recusada, reembolsada e chargeback.",
      "A Greenn não manda uma chave para conferir a origem: a URL deste webhook é a proteção. Não compartilhe.",
    ],
  },
  monetizze: {
    label: "Monetizze",
    beta: true,
    secret: { label: "Chave única do postback", help: "Fica em Ferramentas → Postback, na Monetizze." },
    steps: [
      "Na Monetizze, abra Ferramentas → Postback e crie uma configuração nova.",
      "Cole a URL acima, escolha o formato JSON (o formato de formulário também funciona) e marque os eventos de venda.",
      "Copie a chave única que aparece na mesma tela e use neste webhook.",
    ],
  },
  braip: {
    label: "Braip",
    beta: true,
    secret: { label: "Chave do postback na Braip", help: "Em Ferramentas → Postback → Documentação (é diferente do token da API)." },
    steps: [
      "Na Braip, abra Ferramentas → Postback e crie uma configuração nova.",
      "Cole a URL acima e marque todos os eventos de venda (aprovado, pendente, cancelado, chargeback e reembolsado).",
      "Copie a chave de autenticação em Postback → Documentação e use neste webhook.",
      "A Braip não publica o formato fora da conta: confira se a 1ª venda real aparece certinha em Vendas.",
    ],
  },
  wiapy: {
    label: "Wiapy",
    beta: true,
    secret: null,
    steps: [
      "Na Wiapy, abra a área de Webhooks/integrações e crie um webhook novo.",
      "Cole a URL acima e marque os eventos de venda aprovada, pendente, recusada, reembolso e chargeback.",
      "Vincule os produtos que entram no rastreio e salve.",
    ],
  },
  generic: {
    label: "Outro checkout (JSON genérico)",
    secret: null,
    steps: ["Configure o checkout para mandar um POST com o formato abaixo."],
  },
  capture: {
    label: "Outro checkout (capturar formato)",
    secret: null,
    steps: [
      "Cole a URL acima no seu checkout e faça uma venda de teste.",
      "O Clickify guarda o que chegar, sem criar venda. Com esse exemplo real, dá para escrever a integração certinha.",
    ],
  },
};

export function isPlatform(v: string): v is CheckoutPlatform {
  return v in PLATFORMS;
}

// O texto de parâmetros da Hotmart: ela só repassa src e sck.
export const HOTMART_PARAMS = "src=FB&sck={{campaign.id}}-{{adset.id}}-{{ad.id}}";
