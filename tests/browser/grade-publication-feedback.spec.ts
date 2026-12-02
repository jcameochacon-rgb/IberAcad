import { test, expect } from "@playwright/test";

// Isolate the shared dialog lifecycle; no grade writes or database changes.
test("publicación de notas: carga modal, fondo visible, éxito y cierre sin éxito", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Correo electrónico").fill("director@example.invalid");
  await page.getByLabel("Contraseña", { exact: true }).fill("ContraseñaFicticia!");
  await page.getByRole("button", { name: "Iniciar sesión", exact: true }).click();
  await expect(page).toHaveURL(/\/panel$/);
  await page.goto("/panel/calificaciones?accion=consultar");
  const background = page.getByRole("heading", { name: "Consultar calificaciones", exact: true });
  await expect(background).toBeVisible();
  const loading = page.locator(".grade-publication-dialog");
  const success = page.locator(".iber-success-dialog");
  for (const mode of ["registrar", "editar"]) {
    await page.evaluate((mode) => window.dispatchEvent(new CustomEvent("iber:grade-publication-start", { detail: { mode, count: 6 } })), mode);
    await expect(loading).toBeVisible();
    await expect(loading).toContainText(mode === "editar" ? "Actualizando y publicando" : "Registrando y publicando");
    await expect(loading).toContainText("6 estudiantes");
    await expect(background).toBeVisible();
    await expect(success).not.toBeVisible();
    await page.keyboard.press("Escape");
    await expect(loading).toBeVisible();
    await page.evaluate(() => window.dispatchEvent(new Event("iber:grade-publication-end")));
    await expect(loading).not.toBeVisible();
    if (mode === "registrar") {
      await page.evaluate(() => window.dispatchEvent(new CustomEvent("iber:success", { detail: "6 calificaciones guardadas y publicadas." })));
      await expect(success).toBeVisible();
      await expect(success).toContainText("6 calificaciones guardadas y publicadas.");
      await success.getByRole("button", { name: "Aceptar" }).click();
    } else {
      await expect(success).not.toBeVisible();
    }
  }
});
