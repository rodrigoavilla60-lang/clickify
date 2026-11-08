import fs from "node:fs";
import path from "node:path";
import { axe, connectMeta, expect, register, test } from "./helpers";

function emailsTo(to: string): { subject: string; text: string; html: string }[] {
  const dir = path.join(process.env.E2E_DIR!, "outbox");
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir).filter((f) => f.includes(to.replace(/[^a-z0-9@.]/gi, "_"))).sort()
    .map((f) => JSON.parse(fs.readFileSync(path.join(dir, f), "utf8")));
}

test.describe("Resumo diário por e-mail", () => {
  test("RD-1 vem ligado, manda um agora com os números de ontem e desliga", async ({ page }) => {
    const email = await register(page, "resumo");
    await connectMeta(page); // o Meta simulado tem gasto de ontem

    await page.goto("/configuracoes");
    await expect(page.getByText("Resumo diário por e-mail")).toBeVisible();
    await expect(page.getByText("Situação: Ligado")).toBeVisible();
    await axe(page);

    await page.getByRole("button", { name: "Enviar um agora" }).click();
    await expect(page.getByRole("status").filter({ hasText: `Enviado para ${email}` })).toBeVisible();
    const mail = emailsTo(email).find((m) => m.subject.includes("Ontem"))!;
    expect(mail.subject).toMatch(/^Ontem: (lucro|prejuízo) de R\$\s[\d.,]+ · Clickify$/);
    expect(mail.text).toMatch(/em anúncios: (lucro|prejuízo) de R\$/);
    expect(mail.text).toMatch(/\/hoje/);
    expect(mail.text).toMatch(/Para parar de receber este resumo: .*\/configuracoes/);

    await page.getByRole("button", { name: "Desligar o resumo" }).click();
    await expect(page.getByText("Situação: Desligado")).toBeVisible();
    await page.getByRole("button", { name: "Ligar o resumo" }).click();
    await expect(page.getByText("Situação: Ligado")).toBeVisible();
  });
});
