import { expect, test } from "@playwright/test";

const tabs = ["Principal", "Mapa", "Ataques", "Inventario", "Habilidades", "Conjuros", "Chat"];

async function openPreview(page, parameters = "") {
  await page.goto(`/dev/preview.html${parameters ? `?${parameters}` : ""}`);
  await page.evaluate(() => document.fonts.ready);
}

async function assertNoHorizontalOverflow(page) {
  const viewport = await page.evaluate(() => ({
    innerWidth: window.innerWidth,
    scrollWidth: document.documentElement.scrollWidth
  }));
  expect(viewport.scrollWidth).toBeLessThanOrEqual(viewport.innerWidth);
}

async function readLayout(page) {
  return page.evaluate(() => {
    const rect = (selector) => { const node = document.querySelector(selector); if (!node) return null; const r = node.getBoundingClientRect(); return { top: r.top, bottom: r.bottom, width: r.width, height: r.height }; };
    const layers = [...document.querySelectorAll("*")].filter((node) => { const style = getComputedStyle(node); const r = node.getBoundingClientRect(); return ["fixed", "absolute"].includes(style.position) && r.width >= innerWidth * .8 && r.height >= innerHeight * .8 && style.display !== "none"; }).map((node) => ({ tag: node.tagName, className: node.className, zIndex: getComputedStyle(node).zIndex, pointerEvents: getComputedStyle(node).pointerEvents }));
    return { viewport: { width: innerWidth, height: innerHeight, visualWidth: visualViewport?.width ?? innerWidth, visualHeight: visualViewport?.height ?? innerHeight }, app: rect("#mobile-companion"), shell: rect(".mc-shell"), content: rect(".mc-content"), tabs: rect(".mc-tabs"), layers, center: document.elementsFromPoint(innerWidth / 2, innerHeight / 2).slice(0, 6).map((n) => `${n.tagName}.${n.className}`) };
  });
}

async function assertLayoutContract(page) {
  const layout = await readLayout(page);
  try {
    expect(layout.app.width).toBeLessThanOrEqual(layout.viewport.visualWidth + 2);
    expect(layout.app.height).toBeLessThanOrEqual(layout.viewport.visualHeight + 2);
    expect(layout.tabs?.height).toBeGreaterThanOrEqual(50);
    expect(layout.tabs?.height).toBeLessThanOrEqual(110);
    expect(layout.content.bottom).toBeLessThanOrEqual(layout.tabs.top + 2);
    expect(layout.viewport.width - await page.evaluate(() => document.documentElement.scrollWidth)).toBeGreaterThanOrEqual(0);
  } catch (error) {
    console.error("Mobile Companion layout diagnostic", layout);
    throw error;
  }
}

test.describe("recorridos críticos de Mobile Companion", () => {
  test("contrato geométrico conserva contenido y navegación en viewports móviles", async ({ page }) => {
    for (const width of [360, 390, 412, 744]) {
      await page.setViewportSize({ width, height: width === 744 ? 872 : 800 });
      await openPreview(page, "tab=inventory");
      await assertLayoutContract(page);
      const tabs = page.locator(".mc-tabs");
      await expect(tabs).toBeVisible();
      await page.locator(".mc-content").evaluate((node) => { node.scrollTop = node.scrollHeight; });
      await assertLayoutContract(page);
    }
  });
  test("el modo inmersivo oculta el chrome de Foundry y restaura desktop", async ({ page }) => {
    await openPreview(page);
    await expect(page.locator("body")).toHaveClass(/mobile-companion-mode/);
    const foundryChrome = page.locator("[data-preview-foundry-ui]");
    await expect(foundryChrome).toHaveCount(10);
    for (const element of await foundryChrome.all()) await expect(element).toBeHidden();

    await page.getByRole("button", { name: "Habilidades" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Habilidades" })).toBeVisible();

    await page.evaluate(() => document.body.classList.remove("mobile-companion-mode"));
    await expect(page.locator("#sidebar")).toBeVisible();
    await expect(page.locator("#pause")).toBeVisible();
  });

  test("navega por las siete vistas sin desbordamiento", async ({ page }) => {
    await openPreview(page);
    await expect(page.locator("canvas")).toHaveCount(0);
    const navigation = page.getByRole("navigation", { name: "Navegación" });
    await expect(navigation.getByRole("button")).toHaveCount(7);

    for (const tab of tabs) {
      const button = navigation.getByRole("button", { name: tab });
      await expect(button).toBeEnabled();
      await button.click();
      await expect(button).toHaveAttribute("aria-current", "page");
      if (tab !== "Principal") await expect(page.getByRole("heading", { level: 1, name: tab })).toBeVisible();
      await assertNoHorizontalOverflow(page);
    }
  });

  test("muestra estados activos y permite actualizar la vida desde un diálogo móvil", async ({ page }) => {
    await openPreview(page);
    await expect(page.locator(".mc-status-chip")).toHaveCount(2);
    await expect(page.locator('.mc-status-chip[title="Invisible"]')).toBeVisible();
    await expect(page.locator('.mc-status-chip[title="Tumbado/a"]')).toBeVisible();

    await page.getByRole("button", { name: "Editar vida: 34 / 42" }).click();
    const dialog = page.getByRole("dialog", { name: "Actualizar vida" });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole("spinbutton", { name: "Vida actual" })).toBeFocused();
    await expect(page).toHaveScreenshot("mobile-health-dialog.png", { fullPage: false });
    await dialog.getByRole("spinbutton", { name: "Vida actual" }).fill("-2");
    await dialog.getByRole("button", { name: "Guardar" }).click();
    await expect(dialog).toBeHidden();
    await expect(page.getByRole("button", { name: "Editar vida: -2 / 42" })).toBeVisible();
    await assertNoHorizontalOverflow(page);
  });

  test("Shake to Roll requiere activación explícita y muestra su estado compacto", async ({ page }) => {
    await openPreview(page);
    const enable = page.getByRole("button", { name: "Activar: Shake to Roll" });
    await expect(enable).toHaveAttribute("data-shake-state", "disabled");
    if (page.viewportSize().height <= 560) await expect(enable.locator("span")).toBeHidden();
    await enable.click();
    const disable = page.getByRole("button", { name: "Desactivar: Shake to Roll" });
    await expect(disable).toHaveAttribute("data-shake-state", "ready");
    await expect(disable).toContainText("Listo");
    await disable.click();
    await expect(page.getByRole("button", { name: "Activar: Shake to Roll" })).toHaveAttribute("data-shake-state", "disabled");
    await assertNoHorizontalOverflow(page);
  });

  test("diferencia épicamente un crítico y una pifia", async ({ page }) => {
    await openPreview(page, "naturalRoll=20&duration=1800");
    await page.getByRole("button", { name: /Fortaleza/ }).click();
    let overlay = page.getByRole("status");
    await expect(overlay).toHaveClass(/is-critical/);
    await expect(overlay).toHaveAttribute("data-outcome", "critical");
    await expect(overlay).toContainText("Crítico");
    await expect(page).toHaveScreenshot("mobile-critical-overlay.png", { fullPage: false });
    await expect(overlay).toBeHidden({ timeout: 2600 });

    await openPreview(page, "naturalRoll=1&duration=1800");
    await page.getByRole("button", { name: /Fortaleza/ }).click();
    overlay = page.getByRole("status");
    await expect(overlay).toHaveClass(/is-fumble/);
    await expect(overlay).toHaveAttribute("data-outcome", "fumble");
    await expect(overlay).toContainText("Pifia");
    await expect(page).toHaveScreenshot("mobile-fumble-overlay.png", { fullPage: false });
    await expect(overlay).toBeHidden({ timeout: 2600 });
  });

  test("mapa táctico representa relaciones visibles y confirma movimiento", async ({ page }) => {
    await openPreview(page, "tab=map&duration=350");
    await expect(page.locator("canvas")).toHaveCount(0);
    await expect(page.getByText("Cripta de los Susurros")).toBeVisible();
    await expect(page.locator('.mc-map-token[title^="Thorgar"]')).toBeVisible();
    await expect(page.locator('.mc-map-token[title^="Lysandra"]')).toBeVisible();
    await expect(page.locator('.mc-map-token[data-relation="self"]')).toHaveCount(1);
    await expect(page.locator('.mc-map-token[data-relation="ally"]')).toHaveCount(1);
    await expect(page.locator('.mc-map-token[data-relation="enemy"]')).toHaveCount(1);
    await expect(page.locator('.mc-map-token[title^="Esqueleto"]')).toBeVisible();
    const tokenPortrait = page.locator('.mc-map-token[data-relation="enemy"] .mc-map-token-portrait');
    await expect(tokenPortrait).toHaveCSS("overflow", "hidden");
    await expect(tokenPortrait.locator("img")).toHaveCSS("object-fit", "cover");
    const portraitBox = await tokenPortrait.boundingBox();
    const imageBox = await tokenPortrait.locator("img").boundingBox();
    expect(Math.abs(imageBox.width - portraitBox.width)).toBeLessThanOrEqual(1);
    expect(Math.abs(imageBox.height - portraitBox.height)).toBeLessThanOrEqual(1);
    await expect(page.locator(".mc-map-geometry")).toBeVisible();
    await expect(page.locator('.mc-map-wall[data-wall-id="preview-wall"]')).toHaveCount(1);
    await expect(page.locator('.mc-map-wall[data-wall-id="preview-door"] .mc-map-door-marker')).toHaveCount(1);
    await expect(page.locator(".mc-map-scene > b")).toHaveText("E9");
    const selfBefore = await page.locator('.mc-map-token[data-relation="self"]').boundingBox();
    const allyBefore = await page.locator('.mc-map-token[data-relation="ally"]').boundingBox();
    await expect(page.locator('.mc-map-token[data-relation="ally"]')).toHaveAttribute("title", /C10$/);

    await page.getByRole("button", { name: "Mover" }).click();
    await page.getByRole("gridcell", { name: "F9" }).click();
    await expect(page.getByText("≈ 5 ft")).toBeVisible();
    await page.getByRole("button", { name: "Confirmar" }).click();
    await expect(page.getByRole("status")).toContainText("Posición actual: F9");
    await expect(page.locator(".mc-map-scene > b")).toHaveText("F9");
    const selfAfter = await page.locator('.mc-map-token[data-relation="self"]').boundingBox();
    const allyAfter = await page.locator('.mc-map-token[data-relation="ally"]').boundingBox();
    expect(Math.abs(selfAfter.x - selfBefore.x)).toBeLessThanOrEqual(1);
    expect(allyBefore.x - allyAfter.x).toBeGreaterThan(20);
    await expect(page.locator('.mc-map-token[data-relation="ally"]')).toHaveAttribute("title", /C10$/);
    await assertNoHorizontalOverflow(page);
  });

  test("habilidades busca, filtra, conserva IDs compuestos y muestra RollResultOverlay", async ({ page }) => {
    await openPreview(page, "tab=skills&naturalRoll=17&duration=350");
    await expect(page.locator('[data-mc-domain-row="skills"]')).toHaveCount(8);

    await page.getByPlaceholder("Buscar habilidades...").fill("alquimia");
    await expect(page.locator('[data-mc-domain-row="skills"]:visible')).toHaveCount(1);
    await expect(page.getByText("Artesanía (Alquimia)")).toBeVisible();

    await page.getByPlaceholder("Buscar habilidades...").fill("sin-coincidencias");
    await expect(page.getByText("Ningún resultado coincide con la búsqueda.")).toBeVisible();

    await page.getByPlaceholder("Buscar habilidades...").fill("");
    await page.getByRole("button", { name: "Entrenadas" }).click();
    await expect(page.locator('[data-mc-domain-row="skills"]:visible')).toHaveCount(6);

    await page.getByRole("button", { name: /Artesanía \(Alquimia\)/ }).click();
    const overlay = page.getByRole("status");
    await expect(overlay.locator(".roll-result-overlay__label")).toHaveText("Artesanía (Alquimia)");
    await expect(overlay.locator(".roll-result-overlay__natural-value")).toHaveText("17");
    await expect(overlay.locator(".roll-result-overlay__modifier-value")).toHaveText("+10");
    await expect(overlay.locator(".roll-result-overlay__total-value")).toHaveText("27");
    await expect(overlay).toBeHidden({ timeout: 1000 });

    const skillAlignment = await page.locator(".mc-skill-row:visible").first().evaluate((row) => {
      const rowRect = row.getBoundingClientRect();
      const copyRect = row.querySelector(".mc-row-copy").getBoundingClientRect();
      return Math.abs((rowRect.top + rowRect.height / 2) - (copyRect.top + copyRect.height / 2));
    });
    expect(skillAlignment).toBeLessThanOrEqual(1);
  });

  test("conjuros cambia de spellbook, filtra disponibilidad y usa una entrada nativa", async ({ page }) => {
    await openPreview(page, "tab=spells&duration=350");
    await expect(page.getByText("Proyectil mágico")).toBeVisible();
    await expect(page.getByRole("button", { name: /Invisibilidad/ })).toBeDisabled();

    await page.getByRole("tab", { name: "Clérigo" }).click();
    await expect(page.getByText("Curar heridas leves")).toBeVisible();
    await expect(page.getByText("Proyectil mágico")).toHaveCount(0);
    await page.getByRole("button", { name: "Disponibles" }).click();
    await expect(page.locator('[data-mc-domain-row="spells"]:visible')).toHaveCount(3);

    const castButton = page.getByRole("button", { name: "Lanzar Curar heridas leves" });
    await castButton.click();
    await expect(castButton).toHaveAttribute("aria-busy", "true");
    await expect(page.getByRole("status")).toContainText("Curar heridas leves");
    await expect(page.getByRole("status")).toBeHidden({ timeout: 1000 });
  });

  test("ataques conserva IDs PF1, separa alcance y abre el diálogo nativo", async ({ page }) => {
    await openPreview(page, "tab=attacks&duration=350");
    await expect(page.getByText("Rapier +1 agil")).toBeVisible();
    await expect(page.getByText("Dagger")).toBeVisible();
    await page.getByRole("button", { name: "A distancia", exact: true }).click();
    await expect(page.locator('[data-mc-domain-row="attacks"]:visible')).toHaveCount(1);
    const shortbow = page.getByRole("button", { name: /Shortbow/ });
    await expect(shortbow).toHaveAttribute("data-item-id", "5arn1Lkc7xcGN1rT");
    await expect(shortbow).toHaveAttribute("data-action-id", "v3teurqmkaib0rai");
    await shortbow.click();
    const dialog = page.getByRole("dialog", { name: "Ataque PF1: Shortbow" });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole("button", { name: "Single Attack" })).toBeVisible();
    await expect(dialog.getByRole("button", { name: "Full Attack" })).toBeVisible();
    await expect(page.getByRole("status")).toHaveCount(0);
    await dialog.getByRole("button", { name: "Single Attack" }).click();
    await expect(dialog).toBeHidden();
    const attackOverlay = page.getByRole("status");
    await expect(attackOverlay.locator(".roll-result-overlay__label")).toHaveText("Shortbow");
    await expect(attackOverlay.locator(".roll-result-overlay__natural-value")).toHaveText("19");
    await expect(attackOverlay.locator(".roll-result-overlay__modifier-value")).toHaveText("+10");
    await expect(attackOverlay.locator(".roll-result-overlay__total-value")).toHaveText("29");
    await expect(attackOverlay).toBeHidden({ timeout: 1000 });

    const attackAlignment = await page.locator(".mc-attack-row:visible").first().evaluate((row) => {
      const rowRect = row.getBoundingClientRect();
      const copyRect = row.querySelector(".mc-row-copy").getBoundingClientRect();
      return Math.abs((rowRect.top + rowRect.height / 2) - (copyRect.top + copyRect.height / 2));
    });
    expect(attackAlignment).toBeLessThanOrEqual(1);
  });

  test("inventario filtra consumibles y solo Usar ejecuta una acción", async ({ page }) => {
    await openPreview(page, "tab=inventory&duration=350");
    await expect(page.getByText("38 / 100")).toBeVisible();
    await page.getByRole("button", { name: "Consumibles" }).click();
    await expect(page.locator('[data-mc-domain-row="inventory"]:visible')).toHaveCount(1);
    await expect(page.getByText("Poción de curar heridas")).toBeVisible();
    await page.getByRole("button", { name: "Usar" }).click();
    await expect(page.getByRole("status")).toContainText("Poción de curar heridas");
  });

  test("chat es de solo lectura, filtra susurros y no revela contenido oculto", async ({ page }) => {
    await openPreview(page, "tab=chat");
    await expect(page.getByText(/Chat en modo lectura/)).toBeVisible();
    await expect(page.locator("textarea, [contenteditable=true]")).toHaveCount(0);
    await page.getByRole("button", { name: "Susurros" }).click();
    await expect(page.locator(".mc-chat-message:visible")).toHaveCount(2);
    await expect(page.getByText("Contenido oculto por Foundry")).toBeVisible();
    await expect(page.getByText(/SECRET/)).toHaveCount(0);

    await page.getByRole("button", { name: "Tiradas" }).click();
    const compactRoll = page.locator('[data-message-id="m2"]');
    await expect(compactRoll).toContainText("15 +12 →");
    expect((await compactRoll.boundingBox()).height).toBeLessThan(115);

    const attackCard = page.locator('[data-message-id="m6"]');
    await expect(attackCard).toContainText("Ataque Arco Normal (Attack)");
    await expect(attackCard).toContainText("Ataque #1");
    await expect(attackCard).toContainText("29");
    await expect(attackCard).toContainText("Daño");
    await expect(attackCard).toContainText("12");
    await expect(attackCard).not.toContainText("Footnotes");
    expect((await attackCard.boundingBox()).height).toBeLessThan(150);
  });

  test("RollResultOverlay flota sin desplazar la ficha y desaparece automáticamente", async ({ page }) => {
    await openPreview(page, "naturalRoll=14&duration=500");
    const before = await page.locator(".mc-save-grid button").evaluateAll((buttons) => buttons.map((button) => {
      const rect = button.getBoundingClientRect();
      return [rect.x, rect.y, rect.width, rect.height].map((value) => Math.round(value * 100) / 100);
    }));
    await page.getByRole("button", { name: /Fortaleza/ }).click();
    const overlay = page.getByRole("status");
    await expect(overlay).toBeVisible();
    const during = await page.locator(".mc-save-grid button").evaluateAll((buttons) => buttons.map((button) => {
      const rect = button.getBoundingClientRect();
      return [rect.x, rect.y, rect.width, rect.height].map((value) => Math.round(value * 100) / 100);
    }));
    expect(during).toEqual(before);
    await expect(overlay).toBeHidden({ timeout: 1200 });
  });

  test("descansar protege la doble pulsación y publica feedback", async ({ page }) => {
    await openPreview(page, "duration=350");
    const rest = page.getByRole("button", { name: "Descansar" });

    await rest.click();
    await expect(rest).toBeDisabled();
    await expect(rest).toHaveAttribute("aria-busy", "true");
    await expect(page.getByRole("status")).toContainText("Descansar");
    await expect(page.getByRole("status")).toBeHidden({ timeout: 1000 });
  });

  test("iniciativa usa la acción PF1 y bloquea la doble pulsación", async ({ page }) => {
    await openPreview(page, "duration=350");
    const initiative = page.getByRole("button", { name: "Iniciativa" });
    await initiative.click();
    await expect(initiative).toBeDisabled();
    await expect(initiative).toHaveAttribute("aria-busy", "true");
    await expect(page.getByRole("status")).toContainText("tracker de combate");
  });

  test("construye 1d20 + 2d4, tira y se reinicia sin persistencia", async ({ page }) => {
    await openPreview(page, "naturalRoll=14&duration=800");
    await page.getByRole("button", { name: "Dados" }).click();
    const dialog = page.getByRole("dialog", { name: "Tirada personalizada" });
    await expect(dialog).toBeVisible();
    await expect(dialog.locator("[data-mc-dice-formula]")).toHaveText("1d20");

    await dialog.getByRole("button", { name: "Añadir d4" }).click();
    await dialog.getByRole("button", { name: "Añadir d4" }).click();
    await expect(dialog.locator("[data-mc-dice-formula]")).toHaveText("1d20 + 2d4");
    await assertNoHorizontalOverflow(page);

    await dialog.getByRole("button", { name: "Tirar" }).click();
    const overlay = page.locator(".generic-roll-overlay");
    await expect(overlay).toBeVisible();
    await expect(overlay.locator(".generic-roll-overlay__formula")).toHaveText("1d20 + 2d4");
    await expect(overlay.locator(".generic-roll-overlay__total")).toHaveText("18");
    await expect(dialog).toBeHidden();
    await expect(overlay).toBeHidden({ timeout: 1500 });

    await page.getByRole("button", { name: "Dados" }).click();
    await expect(page.getByRole("dialog").locator("[data-mc-dice-formula]")).toHaveText("1d20");
    await expect(page.getByLabel("d4: 0")).toBeVisible();
  });

  test("respeta la preferencia de movimiento reducido", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await openPreview(page, "naturalRoll=14&duration=350");
    await page.getByRole("button", { name: /Fortaleza/ }).click();
    const overlayCard = page.locator(".roll-result-overlay__card");
    await expect(overlayCard).toBeVisible();
    await expect(overlayCard).toHaveCSS("animation-name", "none");
  });
});

test.describe("Mobile Lightweight Mode", () => {
  test("la primera entrada móvil activa noCanvas con una sola recarga", async ({ page }) => {
    await page.goto("/dev/lightweight-mode-preview.html?mobile=true&noCanvas=false");
    await expect(page.locator('[data-state="status"]')).toHaveText("active");
    await expect(page.locator('[data-state="noCanvas"]')).toHaveText("true");
    await expect(page.locator('[data-state="reloads"]')).toHaveText("1");
    await expect(page.locator('[data-state="sets"]')).toHaveText("1");
    await page.reload();
    await expect(page.locator('[data-state="reloads"]')).toHaveText("1");
    await expect(page.locator('[data-state="sets"]')).toHaveText("1");
  });

  test("escritorio no toca noCanvas", async ({ page }) => {
    await page.goto("/dev/lightweight-mode-preview.html?mobile=false&noCanvas=false");
    await expect(page.locator('[data-state="status"]')).toHaveText("desktop");
    await expect(page.locator('[data-state="noCanvas"]')).toHaveText("false");
    await expect(page.locator('[data-state="reloads"]')).toHaveText("0");
    await expect(page.locator('[data-state="sets"]')).toHaveText("0");
  });

  test("restaurar mantiene el canvas activo en las siguientes cargas", async ({ page }) => {
    await page.goto("/dev/lightweight-mode-preview.html?mobile=true&noCanvas=false");
    await expect(page.locator('[data-state="noCanvas"]')).toHaveText("true");
    await page.getByRole("button", { name: "Restaurar canvas" }).click();
    await expect(page.locator('[data-state="status"]')).toHaveText("disabled");
    await expect(page.locator('[data-state="noCanvas"]')).toHaveText("false");
    await expect(page.locator('[data-state="reloads"]')).toHaveText("2");
    await page.reload();
    await expect(page.locator('[data-state="noCanvas"]')).toHaveText("false");
    await expect(page.locator('[data-state="reloads"]')).toHaveText("2");
  });
});

test.describe("correspondencia visual con las maquetas", () => {
  for (const [tab, query] of [
    ["main", ""], ["map", "tab=map"], ["attacks", "tab=attacks"], ["inventory", "tab=inventory"],
    ["skills", "tab=skills"], ["spells", "tab=spells"], ["chat", "tab=chat"]
  ]) {
    test(`${tab} mantiene el lenguaje visual medieval responsive`, async ({ page }) => {
      await openPreview(page, query);
      await expect(page).toHaveScreenshot(`mobile-${tab}.png`, { fullPage: false });
    });
  }

  test("el constructor de dados conserva el estilo medieval responsive", async ({ page }) => {
    await openPreview(page);
    await page.getByRole("button", { name: "Dados" }).click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await expect(page).toHaveScreenshot("mobile-dice-builder.png", { fullPage: false });
  });
});
