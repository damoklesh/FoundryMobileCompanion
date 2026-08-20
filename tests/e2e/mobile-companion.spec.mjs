import { expect, test } from "@playwright/test";

const saves = [
  { label: "Fortaleza", modifier: "+8", total: "22" },
  { label: "Reflejos", modifier: "+5", total: "19" },
  { label: "Voluntad", modifier: "+10", total: "24" }
];

async function openPreview(page, parameters = "naturalRoll=14") {
  await page.goto(`/dev/preview.html?${parameters}`);
  await page.evaluate(() => document.fonts.ready);
}

async function saveButtonRects(page) {
  return page.locator(".mc-save-grid button").evaluateAll((buttons) =>
    buttons.map((button) => {
      const rect = button.getBoundingClientRect();
      return {
        x: Math.round(rect.x * 100) / 100,
        y: Math.round(rect.y * 100) / 100,
        width: Math.round(rect.width * 100) / 100,
        height: Math.round(rect.height * 100) / 100
      };
    })
  );
}

test.describe("recorridos críticos de Mobile Companion", () => {
  test("muestra la ficha, sus salvaciones y la navegación del POC", async ({ page }) => {
    await openPreview(page);

    await expect(page.getByRole("heading", { level: 1, name: "Thorgar Ironwolf" })).toBeVisible();
    await expect(page.getByText("Humano · Guerrero 8")).toBeVisible();
    await expect(page.getByRole("heading", { name: "CA" })).toBeVisible();
    await expect(page.locator(".mc-ac > strong")).toHaveText("21");
    await expect(page.locator(".mc-health p")).toContainText("34/ 42");

    const saveButtons = page.locator(".mc-save-grid button");
    await expect(saveButtons).toHaveCount(3);
    for (const { label, modifier } of saves) {
      await expect(page.getByRole("button", { name: new RegExp(label) })).toContainText(modifier);
    }

    const tabs = page.locator(".mc-tabs button");
    await expect(tabs).toHaveCount(5);
    await expect(tabs.first()).toHaveClass(/is-active/);
    for (const tab of await tabs.all().then((items) => items.slice(1))) {
      await expect(tab).toBeDisabled();
    }

    const viewport = await page.evaluate(() => ({
      innerWidth: window.innerWidth,
      scrollWidth: document.documentElement.scrollWidth
    }));
    expect(viewport.scrollWidth).toBeLessThanOrEqual(viewport.innerWidth);
  });

  test("las tres salvaciones muestran dado natural, modificador y total", async ({ page }) => {
    await openPreview(page, "naturalRoll=14&duration=320");

    for (const { label, modifier, total } of saves) {
      await page.getByRole("button", { name: new RegExp(label) }).click();

      const overlay = page.getByRole("status");
      await expect(overlay).toBeVisible();
      await expect(overlay.locator(".roll-result-overlay__label")).toHaveText(label);
      await expect(overlay.locator(".roll-result-overlay__natural-value")).toHaveText("14");
      await expect(overlay.locator(".roll-result-overlay__modifier-value")).toHaveText(modifier);
      await expect(overlay.locator(".roll-result-overlay__total-value")).toHaveText(total);
      await expect(overlay).toBeHidden({ timeout: 1000 });
    }
  });

  test("el overlay flota centrado, no bloquea y no desplaza la ficha", async ({ page }) => {
    await openPreview(page, "naturalRoll=14&duration=5000");
    const before = await saveButtonRects(page);

    await page.getByRole("button", { name: /Fortaleza/ }).click();
    const overlay = page.getByRole("status");
    await expect(overlay).toBeVisible();
    const during = await saveButtonRects(page);
    expect(during).toEqual(before);

    const geometry = await overlay.evaluate((layer) => {
      const card = layer.querySelector(".roll-result-overlay__card");
      const nav = document.querySelector(".mc-tabs");
      const cardRect = card.getBoundingClientRect();
      const navRect = nav.getBoundingClientRect();
      const layerStyle = getComputedStyle(layer);
      return {
        cardCenter: cardRect.left + cardRect.width / 2,
        cardBottom: cardRect.bottom,
        navTop: navRect.top,
        viewportCenter: window.innerWidth / 2,
        position: layerStyle.position,
        pointerEvents: layerStyle.pointerEvents,
        zIndex: Number(layerStyle.zIndex)
      };
    });

    expect(geometry.position).toBe("fixed");
    expect(geometry.pointerEvents).toBe("none");
    expect(geometry.zIndex).toBeGreaterThan(100000);
    expect(Math.abs(geometry.cardCenter - geometry.viewportCenter)).toBeLessThan(1);
    expect(geometry.cardBottom).toBeLessThanOrEqual(geometry.navTop);
  });

  test("desaparece automáticamente en aproximadamente 1.8 segundos", async ({ page }) => {
    await openPreview(page);
    const startedAt = Date.now();

    await page.getByRole("button", { name: /Fortaleza/ }).click();
    const overlay = page.getByRole("status");
    await expect(overlay).toBeVisible();
    await expect(overlay).toBeHidden({ timeout: 2600 });

    const elapsed = Date.now() - startedAt;
    expect(elapsed).toBeGreaterThanOrEqual(1500);
    expect(elapsed).toBeLessThan(2500);
  });

  test("una tirada rápida sustituye a la anterior sin apilar overlays", async ({ page }) => {
    await openPreview(page, "naturalRoll=14&duration=5000");

    await page.getByRole("button", { name: /Fortaleza/ }).click();
    await expect(page.getByRole("status").locator(".roll-result-overlay__label")).toHaveText("Fortaleza");
    await page.getByRole("button", { name: /Reflejos/ }).click();

    await expect(page.locator(".roll-result-overlay")).toHaveCount(1);
    await expect(page.getByRole("status").locator(".roll-result-overlay__label")).toHaveText("Reflejos");
  });
});

test.describe("correspondencia visual", () => {
  test("la pantalla principal conserva el diseño medieval responsive", async ({ page }) => {
    await openPreview(page);
    await expect(page).toHaveScreenshot("mobile-main.png", { fullPage: false });
  });

  test("el feedback de Fortaleza corresponde al diseño solicitado", async ({ page }) => {
    await openPreview(page, "naturalRoll=14&duration=5000");
    await page.getByRole("button", { name: /Fortaleza/ }).click();
    await expect(page.getByRole("status")).toBeVisible();
    await expect(page).toHaveScreenshot("fortitude-overlay.png", { fullPage: false });
  });
});
