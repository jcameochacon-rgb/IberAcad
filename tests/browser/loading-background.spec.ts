import { test, expect } from "@playwright/test";

test("el splash conserva el panel al pasar de consultar a editar calificaciones", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Correo electrónico").fill("director@example.invalid");
  await page.getByLabel("Contraseña", { exact: true }).fill("ContraseñaFicticia!");
  await page.getByRole("button", { name: "Iniciar sesión", exact: true }).click();
  await expect(page).toHaveURL(/\/panel$/);

  let release!: () => void;
  const gate = new Promise<void>((resolve) => { release = resolve; });
  // Delay the destination RSC response, including any automatic prefetch.
  await page.route((url) => url.pathname === "/panel/calificaciones/registro" && url.searchParams.get("accion") === "editar", async (route) => {
    await gate;
    await route.continue();
  });
  try {
    await page.goto("/panel/calificaciones?accion=consultar");
    const source = page.getByRole("heading", { name: "Consultar calificaciones", exact: true });
    await expect(source).toBeVisible();
    const shell = page.locator(".workspace-shell");
    await shell.evaluate((element) => element.setAttribute("data-test-source-panel", "true"));
    const edit = page.getByRole("navigation", { name: "Módulos académicos" }).getByRole("link", { name: "Editar calificaciones", exact: true });
    await expect(edit).toBeVisible();
    await edit.click();
    const overlay = page.locator(".academic-loading:visible");
    await expect(overlay).toHaveCount(1);
    await expect(overlay).toBeVisible();
    await expect(overlay).toHaveCSS("backdrop-filter", "blur(5px)");
    // Old content must still exist and be visible, not a snapshot or a blank fallback.
    await expect(page.locator('[data-test-source-panel="true"]')).toBeVisible();
    await expect(source).toBeVisible();
    await expect(page.locator(".academic-loading[data-initial]" )).toHaveCount(0);
  } finally {
    release();
  }
  await expect(page.getByRole("heading", { name: "Editar calificaciones", exact: true })).toBeVisible();
  await expect(page.locator(".academic-loading:visible")).toHaveCount(0);
});
