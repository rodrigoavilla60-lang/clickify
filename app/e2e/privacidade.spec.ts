import { axe, connectMeta, expect, MOCK, register, test } from "./helpers";

test.describe("Privacidade e lista de contas", () => {
  test("PRIV-1 olhinho esconde nomes em todas as telas e fica lembrado; contas desligadas ficam recolhidas", async ({ page }) => {
    await register(page, "priv");
    await connectMeta(page);

    // Só a conta ativa aparece; as outras ficam em "Ver as outras contas"
    await expect(page.getByRole("list", { name: "Contas ativas" })).toContainText("Conta Principal");
    await expect(page.getByText("Conta de Testes")).toBeHidden();
    await page.getByText(/Ver as outras contas do seu Facebook \(1\)/).click();
    await expect(page.getByRole("list", { name: "Outras contas" })).toContainText("Conta de Testes");
    await expect(page.getByText("Desligada")).toBeVisible();
    await axe(page);

    // Olhinho: a tarja cobre o nome (texto transparente) e o estado vale para as outras telas
    const name = page.locator(".sensitive", { hasText: "Conta Principal" });
    await expect(name).not.toHaveCSS("color", "rgba(0, 0, 0, 0)");
    await page.getByRole("button", { name: "Modo privado: esconder nomes" }).click();
    await expect(name).toHaveCSS("color", "rgba(0, 0, 0, 0)");
    await expect(page.getByRole("button", { name: "Modo privado ligado: mostrar nomes" })).toHaveAttribute("aria-pressed", "true");

    await page.goto("/campanhas");
    await expect(page.locator(".sensitive", { hasText: MOCK.campaign.name }).first()).toHaveCSS("color", "rgba(0, 0, 0, 0)");
    await axe(page);

    // Desliga de novo
    await page.getByRole("button", { name: "Modo privado ligado: mostrar nomes" }).click();
    await expect(page.locator(".sensitive", { hasText: MOCK.campaign.name }).first()).not.toHaveCSS("color", "rgba(0, 0, 0, 0)");
  });
});
