/* The Run box dispatches only the site's fixed set of desktop shortcuts. */
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || "playwright");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const base = process.env.PREVIEW_URL || "http://127.0.0.1:4100/";
const output = process.env.QA_OUTPUT;
if (output) fs.mkdirSync(output, { recursive: true });

(async () => {
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, reducedMotion: "reduce" });
    const errors = [];
    page.on("pageerror", e => errors.push(e.message));
    await page.goto(base);
    await page.locator("#home-loading-screen").waitFor({ state: "hidden" });
    const start = page.locator(".classic-start__button");
    const launch = page.locator("[data-desktop-run]");
    const dialog = page.locator("[data-run-dialog]");
    const field = dialog.getByRole("combobox");
    async function show() {
      await start.click();
      await launch.click();
      await dialog.waitFor({ state: "visible" });
      assert(!await launch.isVisible());
      assert(await field.evaluate(el => document.activeElement === el));
    }
    await show();
    if (output) await page.screenshot({ path: path.join(output, "desktop-run.png") });
    await field.fill("https://example.com");
    await field.press("Enter");
    assert.equal(await field.getAttribute("aria-invalid"), "true");
    assert(await dialog.getByRole("alert").isVisible());
    assert.equal(page.url(), base);
    await field.fill("constructor");
    await field.press("Enter");
    assert(await dialog.isVisible());
    await field.clear();
    await field.press("ArrowDown");
    const list = dialog.getByRole("listbox");
    assert(await list.isVisible());
    assert.deepEqual(await list.getByRole("option").allTextContents(), ["home", "publications", "gallery", "cv", "weather", "arcade", "clock"]);
    await field.press("Escape");
    assert(await list.isHidden());
    assert(await dialog.isVisible());
    await field.press("Escape");
    assert(await dialog.isHidden());
    assert(await start.evaluate(el => document.activeElement === el));
    await show();
    await dialog.getByRole("button", { name: "Show shortcuts" }).click();
    if (output) await page.screenshot({ path: path.join(output, "desktop-run-list.png") });
    await list.getByRole("option", { name: "clock" }).click();
    assert.equal(await field.inputValue(), "clock");
    await dialog.getByRole("button", { name: "OK" }).click();
    await page.locator("[data-clock-panel]").waitFor({ state: "visible" });
    assert(await dialog.isHidden());
    await page.keyboard.press("Escape");
    await show();
    await field.fill(" CV ");
    await field.press("Enter");
    await page.locator("#media-preview iframe").waitFor({ state: "visible" });
    await page.locator("[data-preview-close]").click();
    await show();
    await field.fill("Gallery");
    await field.press("Enter");
    await page.waitForURL(new URL("gallery/", base).href);
    await show();
    await dialog.getByRole("button", { name: "Cancel" }).click();
    assert(await dialog.isHidden());
    await show();
    await page.setViewportSize({ width: 390, height: 844 });
    await dialog.waitFor({ state: "hidden" });
    await start.click();
    assert(await launch.isHidden());
    assert.deepEqual(errors, []);
    console.log("PASS: shortcut-only desktop Run, keyboard, invalid input, calendar, CV and Gallery, compact breakpoint");
  } finally {
    await browser.close();
  }
})().catch(e => { console.error(e); process.exitCode = 1; });
