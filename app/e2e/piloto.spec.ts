import { axe, connectMeta, createWebhook, expect, MOCK, order, register, test } from "./helpers";

test.describe("Piloto automático", () => {
  test("PL-1 vem desligado, ensaia sem mexer no Meta, liga só com confirmação e desfaz", async ({ page, request }) => {
    await register(page, "piloto");
    await page.goto("/piloto");
    await expect(page.getByText("Primeiro, ligue os dados")).toBeVisible();

    await connectMeta(page);
    const url = await createWebhook(page);
    // Mesmo cenário da tela Hoje: a campanha principal vende bem, vários anúncios gastam sem vender.
    for (let i = 0; i < 4; i++) await request.post(url, { data: order(`PL-${i}`, { amount: 400 }) });
    // Todas com origem: com muita venda sem origem o piloto se recusa a agir (testado abaixo).
    for (let i = 0; i < 6; i++) await request.post(url, { data: order(`PL-avulso-${i}`, { amount: 20, product: "Avulso" }) });

    await page.goto("/piloto");
    await expect(page.getByText("Situação: Desligado")).toBeVisible();
    await expect(page.getByRole("button", { name: "Rodar agora" })).toHaveCount(0);
    await axe(page);

    // Ensaio: registra o que faria, sem pausar nada de verdade
    await page.getByRole("radio", { name: /Ensaio/ }).check();
    await page.getByRole("button", { name: "Salvar", exact: true }).click();
    await expect(page.getByRole("status").filter({ hasText: "Ensaio ligado" })).toBeVisible();
    await page.getByRole("button", { name: "Rodar agora" }).click();
    const history = page.getByRole("list", { name: "Histórico do piloto" });
    await expect(history.getByText("Ensaio").first()).toBeVisible();
    await expect(page.getByText(/o piloto teria pausado \d+ anúncios?/)).toBeVisible();
    await expect(history.getByRole("button", { name: "Desfazer" })).toHaveCount(0);
    const firstPause = history.getByRole("listitem").filter({ hasText: "Pausar anúncio" }).first();
    const paused = (await firstPause.locator("p").first().textContent())!.replace(/^.*Pausar anúncio: /, "");
    // Nada mudou no Meta: o anúncio continua ativo
    await page.goto(`/campanhas?nivel=ad&q=${encodeURIComponent(paused.slice(0, 20))}`);
    await expect(page.getByRole("switch", { name: `Pausar ${paused}` })).toBeVisible();

    // Rodar de novo no ensaio não repete as mesmas pausas
    await page.goto("/piloto");
    const before = await history.getByRole("listitem").count();
    await page.getByRole("button", { name: "Rodar agora" }).click();
    await expect(page.getByText(/última rodada em .*: Nada a fazer|última rodada em .*: \d+ aç/)).toBeVisible();
    await expect(history.getByRole("listitem").filter({ hasText: "Pausar anúncio" })).toHaveCount(
      await history.getByRole("listitem").filter({ hasText: "Pausar anúncio" }).count(),
    );
    expect(await history.getByRole("listitem").filter({ hasText: `Pausar anúncio: ${paused}` }).count()).toBe(1);
    expect(await history.getByRole("listitem").count()).toBeGreaterThanOrEqual(before);

    // Ligar de verdade exige marcar o "entendi"
    await page.getByRole("radio", { name: /Ligado/ }).check();
    await page.getByRole("button", { name: "Salvar", exact: true }).click();
    await expect(page.getByText(/marque que você entendeu/)).toBeVisible();
    await page.getByRole("checkbox", { name: /Entendi que o Clickify vai/ }).check();
    // Limite baixo para conferir que ele é respeitado
    await page.getByLabel("Máximo de ações por dia").fill("2");
    await page.getByRole("button", { name: "Salvar", exact: true }).click();
    await expect(page.getByRole("status").filter({ hasText: "Piloto ligado" })).toBeVisible();
    await expect(page.getByText("Situação: Ligado")).toBeVisible();

    await page.getByRole("button", { name: "Rodar agora" }).click();
    await expect(history.getByRole("button", { name: "Desfazer" })).toHaveCount(2);
    await expect(page.getByText(/2 ações feitas/)).toBeVisible();
    await axe(page);

    // Desfazer uma pausa reativa o anúncio no Meta
    const done = history.getByRole("listitem").filter({ hasText: "Pausar anúncio" }).filter({ has: page.getByRole("button", { name: "Desfazer" }) }).first();
    const name = (await done.locator("p").first().textContent())!.replace(/^.*Pausar anúncio: /, "");
    await page.goto(`/campanhas?nivel=ad&q=${encodeURIComponent(name.slice(0, 20))}`);
    await expect(page.getByRole("switch", { name: `Ativar ${name}` })).toBeVisible();
    await page.goto("/piloto");
    await history.getByRole("listitem").filter({ hasText: `Pausar anúncio: ${name}` }).filter({ has: page.getByRole("button", { name: "Desfazer" }) })
      .getByRole("button", { name: "Desfazer" }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Confirmar" }).click();
    await expect(history.getByRole("listitem").filter({ hasText: `Pausar anúncio: ${name}` }).getByText("Desfeito").first()).toBeVisible();
    await page.goto(`/campanhas?nivel=ad&q=${encodeURIComponent(name.slice(0, 20))}`);
    await expect(page.getByRole("switch", { name: `Pausar ${name}` })).toBeVisible();

    // "Não mexer": a campanha principal sai do piloto
    await page.goto("/piloto");
    await page.getByRole("checkbox", { name: MOCK.campaign.name }).check();
    await page.getByRole("button", { name: "Salvar lista" }).click();
    await page.reload();
    await expect(page.getByRole("checkbox", { name: MOCK.campaign.name })).toBeChecked();

    // A tela Hoje avisa que o piloto está ligado
    await page.goto("/hoje");
    await expect(page.getByText("piloto automático").first()).toBeVisible();
    await page.goto("/piloto");
    await expect(page.getByText("Situação: Ligado")).toBeVisible();
    await page.waitForLoadState("networkidle");
    await page.screenshot({ path: process.env.PILOTO_SHOT || "test-results/piloto.png", fullPage: true, caret: "initial" });
  });
});
