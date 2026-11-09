import type { Page } from "@playwright/test";
import { axe, connectMeta, expect, MOCK, register, test } from "./helpers";

async function newHook(page: Page, platform: string, name: string, secret?: string) {
  await page.goto("/integracoes");
  await page.getByLabel("Plataforma").selectOption(platform);
  await page.getByLabel("Nome", { exact: true }).fill(name);
  if (secret) await page.getByLabel(/opcional/).fill(secret);
  await page.getByRole("button", { name: "Gerar URL" }).click();
  await expect(page).toHaveURL(/\/integracoes\/[0-9a-f-]{36}$/);
  return (await page.getByLabel("URL do webhook", { exact: true }).textContent())!.trim();
}

const utm = {
  utm_source: "FB", utm_campaign: `${MOCK.campaign.name}|${MOCK.campaign.id}`,
  utm_medium: `${MOCK.adset.name}|${MOCK.adset.id}`, utm_content: `${MOCK.ad.name}|${MOCK.ad.id}`,
};

test.describe("Checkouts novos", () => {
  test("CKB-1 Ticto (JSON com token) e Monetizze (formulário com chave) entram atribuídas", async ({ page, request }) => {
    await register(page, "ckbr");
    await connectMeta(page);

    // Os seis aparecem na lista, como beta
    await page.goto("/integracoes");
    for (const name of ["Perfect Pay", "Ticto", "Cakto", "Greenn", "Monetizze", "Braip"])
      await expect(page.getByRole("option", { name: `${name} (beta)` })).toBeAttached();
    await axe(page);
    await page.getByRole("region", { name: "Checkouts que o Clickify recebe" })
      .screenshot({ path: process.env.LOGOS_SHOT || ".data/checkouts-logos.png" });

    // Ticto: token no corpo
    const ticto = await newHook(page, "ticto", "Ticto loja", "tok-ticto");
    await expect(page.getByText("Ticto · beta")).toBeVisible();
    await expect(page.getByText("Cole a URL acima, escolha a versão 2.0 e o formato JSON.")).toBeVisible();
    const tictoBody = (token: string) => ({
      version: "2.0", status: "authorized", status_date: "2026-11-01 10:01:00", token, payment_method: "pix",
      tracking: { ...utm, utm_term: "Não Informado", src: "Não Informado", sck: "Não Informado" },
      order: { id: 1, hash: "TICTO-1", paid_amount: 19790, order_date: "2026-11-01 10:00:00" },
      item: { product_name: "Kit Ticto" }, customer: { email: "t@exemplo.com", name: "T" },
    });
    expect((await request.post(ticto, { data: tictoBody("errado") })).status()).toBe(401);
    expect(await (await request.post(ticto, { data: tictoBody("tok-ticto") })).json()).toMatchObject({ ok: true, result: "created" });

    // Monetizze: formulário com venda[...] e chave_unica
    const mon = await newHook(page, "monetizze", "Monetizze loja", "chave-mon");
    const form = (chave: string) => new URLSearchParams({
      chave_unica: chave, "produto[nome]": "Kit Monetizze", "venda[codigo]": "MON-1", "venda[status]": "Finalizada",
      "venda[codigo_status]": "2", "venda[valor]": "57.00", "venda[dataInicio]": "2026-11-01 11:00:00",
      "venda[dataFinalizada]": "2026-11-01 11:02:00", "venda[formaPagamento]": "Boleto",
      "venda[utm_source]": utm.utm_source, "venda[utm_campaign]": utm.utm_campaign, "venda[utm_medium]": utm.utm_medium,
      "venda[utm_content]": utm.utm_content, "comprador[email]": "m@exemplo.com",
    }).toString();
    const post = (body: string) => request.post(mon, { data: body, headers: { "content-type": "application/x-www-form-urlencoded" } });
    expect((await post(form("errada"))).status()).toBe(401);
    expect(await (await post(form("chave-mon"))).json()).toMatchObject({ ok: true, result: "created" });

    await page.goto("/vendas?p=30d");
    const t = page.getByRole("row", { name: /TICTO-1/ });
    await expect(t).toContainText("Ticto");
    await expect(t).toContainText("R$ 197,90");
    await expect(t).toContainText(MOCK.campaign.name);
    const m = page.getByRole("row", { name: /MON-1/ });
    await expect(m).toContainText("Monetizze");
    await expect(m).toContainText("R$ 57,00");
    await expect(m).toContainText(MOCK.campaign.name);

    // Com a 1ª venda real, Ticto e Monetizze perdem o "beta"; os outros continuam
    await page.goto("/integracoes");
    await expect(page.getByRole("option", { name: "Ticto", exact: true })).toBeAttached();
    await expect(page.getByRole("option", { name: "Monetizze", exact: true })).toBeAttached();
    await expect(page.getByRole("option", { name: "Cakto (beta)" })).toBeAttached();
  });
});
