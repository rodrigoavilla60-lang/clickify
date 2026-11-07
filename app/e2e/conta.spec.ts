import fs from "node:fs";
import path from "node:path";
import { axe, expect, register, test } from "./helpers";

function emailsTo(to: string): { subject: string; text: string }[] {
  const dir = path.join(process.env.E2E_DIR!, "outbox");
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir).filter((f) => f.includes(to.replace(/[^a-z0-9@.]/gi, "_"))).sort()
    .map((f) => JSON.parse(fs.readFileSync(path.join(dir, f), "utf8")));
}

test.describe("Confirmação de conta", () => {
  test("CONTA-1 cadastro manda e-mail de confirmação; o link confirma uma vez e o aviso some", async ({ page }) => {
    const email = await register(page, "conta");
    const banner = page.getByRole("region", { name: "Confirmação de e-mail" });
    await expect(banner).toContainText(`mandamos um link para ${email}`);
    await axe(page);

    const mails = emailsTo(email);
    expect(mails).toHaveLength(1);
    expect(mails[0].subject).toBe("Confirme sua conta no Clickify");
    const link = mails[0].text.match(/https?:\/\/\S+\/confirmar-email\?token=\S+/)![0];

    // Reenviar manda outro link
    await banner.getByRole("button", { name: "Reenviar link" }).click();
    await expect(banner.getByRole("status")).toContainText("Mandamos um novo link");
    expect(emailsTo(email)).toHaveLength(2);

    // O link funciona mesmo sem sessão aberta (outro aparelho)
    await page.context().clearCookies();
    await page.goto(new URL(link).pathname + new URL(link).search);
    await expect(page.getByRole("heading", { name: "E-mail confirmado" })).toBeVisible();
    await axe(page);
    await page.goto(new URL(link).pathname + new URL(link).search);
    await expect(page.getByRole("heading", { name: "Seu e-mail já estava confirmado" })).toBeVisible();
    await page.goto("/confirmar-email?token=nao-existe-esse-token-aqui");
    await expect(page.getByRole("heading", { name: "Link inválido ou vencido" })).toBeVisible();

    // Entrando de novo, o aviso não aparece mais
    await page.goto("/login");
    await page.getByLabel("E-mail").fill(email);
    await page.getByLabel("Senha").fill("senha-de-teste-123");
    await page.getByRole("button", { name: "Entrar" }).click();
    await expect(page).toHaveURL(/\/(hoje|onboarding)$/);
    await expect(page.getByRole("region", { name: "Confirmação de e-mail" })).toHaveCount(0);
  });
});
