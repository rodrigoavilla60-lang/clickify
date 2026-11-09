import { axe, expect, register, test } from "./helpers";

test.describe("Espiar anúncios", () => {
  test("ESP-1 busca e nichos abrem a Biblioteca do Meta filtrada; concorrentes e referências ficam salvos", async ({ page }) => {
    await register(page, "espiar");
    await page.goto("/espiar");
    await expect(page.getByRole("heading", { name: "Espiar anúncios" })).toBeVisible();
    await axe(page);

    // Busca: monta o link com termo, país e formato
    await page.getByLabel("Produto, nicho ou concorrente").fill("secar barriga");
    await page.getByLabel("País").selectOption("US");
    await page.getByLabel("Formato", { exact: true }).selectOption("video");
    const go = page.getByRole("link", { name: "Ver anúncios ativos" });
    const href = new URL((await go.getAttribute("href"))!);
    expect(href.hostname).toBe("www.facebook.com");
    expect(href.searchParams.get("q")).toBe("secar barriga");
    expect(href.searchParams.get("country")).toBe("US");
    expect(href.searchParams.get("media_type")).toBe("video");
    expect(href.searchParams.get("active_status")).toBe("active");
    await expect(go).toHaveAttribute("target", "_blank");

    // Nichos prontos usam o país escolhido
    const nicho = page.getByRole("list", { name: "Termos de Emagrecimento" }).getByRole("link", { name: /emagrecer/ });
    expect(new URL((await nicho.getAttribute("href"))!).searchParams.get("country")).toBe("US");

    // Concorrente pela página do Facebook e pelo nome
    await page.getByLabel("Nome", { exact: true }).fill("Marca Página");
    await page.getByLabel("Página do Facebook (opcional)").fill("https://www.facebook.com/ads/library/?active_status=all&view_all_page_id=104550138055689&country=BR");
    await page.getByRole("button", { name: "Salvar concorrente" }).click();
    await expect(page.getByRole("status").filter({ hasText: "Marca Página salvo." })).toBeVisible();
    await page.getByLabel("Nome", { exact: true }).fill("Marca Nome");
    await page.getByRole("button", { name: "Salvar concorrente" }).click();
    const comps = page.getByRole("list", { name: "Concorrentes salvos" });
    await expect(comps.getByRole("listitem")).toHaveCount(2);
    const byPage = comps.getByRole("listitem").filter({ hasText: "Marca Página" }).getByRole("link", { name: /Ver anúncios/ });
    expect(new URL((await byPage.getAttribute("href"))!).searchParams.get("view_all_page_id")).toBe("104550138055689");
    const byName = comps.getByRole("listitem").filter({ hasText: "Marca Nome" }).getByRole("link", { name: /Ver anúncios/ });
    expect(new URL((await byName.getAttribute("href"))!).searchParams.get("q")).toBe("Marca Nome");

    // Página inválida mostra o erro e não salva
    await page.getByLabel("Nome", { exact: true }).fill("Errado");
    await page.getByLabel("Página do Facebook (opcional)").fill("nike");
    await page.getByRole("button", { name: "Salvar concorrente" }).click();
    await expect(page.getByText(/Cole o ID da página ou o link da Biblioteca/)).toBeVisible();
    await expect(comps.getByRole("listitem")).toHaveCount(2);

    // Referência: link só do Meta; mostra os dias no ar
    await page.getByLabel("Link do anúncio na Biblioteca").fill("https://evil.com/?id=1234567890123");
    await page.getByLabel("Nome para lembrar").fill("Chá da Marca X");
    await page.getByRole("button", { name: "Guardar anúncio" }).click();
    await expect(page.getByText(/Cole o link do anúncio na Biblioteca do Meta/)).toBeVisible();
    await expect(page.getByLabel("Nome para lembrar")).toHaveValue("Chá da Marca X"); // o erro não apaga o que foi digitado
    await page.getByLabel("Link do anúncio na Biblioteca").fill("https://www.facebook.com/ads/library/?id=1234567890123");
    await page.getByLabel("Nicho", { exact: true }).fill("Emagrecimento");
    await page.getByLabel("Formato do anúncio").selectOption("video");
    const started = new Date(Date.now() - 45 * 864e5).toISOString().slice(0, 10);
    await page.getByLabel("No ar desde").fill(started);
    await page.getByLabel("Anotações").fill("Gancho forte nos 3 primeiros segundos.");
    await page.getByRole("button", { name: "Guardar anúncio" }).click();
    const refs = page.getByRole("list", { name: "Referências guardadas" });
    const ref = refs.getByRole("listitem").filter({ hasText: "Chá da Marca X" });
    await expect(ref).toContainText(/4[456] dias no ar/);
    await expect(ref).toContainText("Emagrecimento · Vídeo");
    await expect(ref.getByRole("link", { name: /Abrir anúncio/ })).toHaveAttribute("href", "https://www.facebook.com/ads/library/?id=1234567890123");
    await axe(page);

    // Filtro por nicho e apagar
    await page.getByRole("navigation", { name: "Filtrar por nicho" }).getByRole("link", { name: "Emagrecimento" }).click();
    await expect(page).toHaveURL(/nicho=Emagrecimento/);
    await ref.getByRole("button", { name: "Apagar Chá da Marca X" }).click();
    await expect(page.getByText("Nenhuma referência nesse nicho.")).toBeVisible();
  });
});
