/* The desktop calendar is read-only, uses local dates and never takes over the page. */
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || "playwright");
const assert = require("node:assert/strict");
const path = require("node:path");
const fs = require("node:fs");
const base = process.env.PREVIEW_URL || "http://127.0.0.1:4100/";
const output = process.env.QA_OUTPUT;
if (output) fs.mkdirSync(output, { recursive: true });

(async () => {
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    for (const [width, height, theme] of [[1440, 900, "alice"], [320, 620, "marisa"], [640, 350, "patchouli"]]) {
      const touch = width < 1000;
      const page = await browser.newPage({
        viewport: { width, height }, hasTouch: touch, isMobile: touch, reducedMotion: "reduce", timezoneId: "Asia/Tokyo"
      });
      const errors = [];
      page.on("pageerror", e => errors.push(e.message));
      await page.addInitScript(id => localStorage.setItem("site-live2d-character", id), theme);
      await page.goto(base);
      await page.locator("#home-loading-screen").waitFor({ state: "hidden" });
      const button = page.locator(".desk-clock-toggle");
      const panel = page.locator("[data-clock-panel]");
      assert.equal(await panel.count(), 0, "Build the analog dial only on demand");
      await button.scrollIntoViewIfNeeded();
      if (touch) await button.tap({ trial: true });
      const start = await page.evaluate(() => scrollY);
      if (touch) await button.tap();
      else await button.press("Enter");
      await panel.waitFor({ state: "visible" });
      assert.equal(await button.getAttribute("aria-expanded"), "true");
      const box = await panel.boundingBox();
      assert(box.x >= 0 && box.y >= 0 && box.x + box.width <= width && box.y + box.height <= height);
      assert(await panel.evaluate(el => el.scrollWidth <= el.clientWidth), "The panel fits horizontally");
      assert.equal(await panel.locator("[data-zone]").textContent(), "Asia/Tokyo");
      const current = await page.evaluate(() => new Date().getDate());
      assert.equal(await panel.locator('[aria-current="date"]').textContent(), String(current));
      assert.equal(await page.evaluate(() => scrollY), start, "Opening the panel leaves the page still");
      if (output) await page.screenshot({ path: path.join(output, "desktop-clock-" + width + ".png") });
      if (!touch) {
        const hand = panel.locator("[data-second]");
        const angle = await hand.getAttribute("transform");
        await page.waitForFunction(a => document.querySelector("[data-clock-panel] [data-second]").getAttribute("transform") !== a, angle);
      }
      const month = panel.locator("#desk-clock-month");
      const initial = await month.textContent();
      await panel.getByRole("button", { name: "Next month" }).click();
      assert.notEqual(await month.textContent(), initial);
      assert.equal(await panel.locator('[aria-current="date"]').count(), 0);
      await page.keyboard.press("ArrowLeft");
      assert.equal(await month.textContent(), initial);
      await panel.getByRole("button", { name: "Previous month" }).click();
      assert.notEqual(await month.textContent(), initial);
      await panel.getByRole("button", { name: "Today" }).click();
      assert.equal(await month.textContent(), initial);
      await page.keyboard.press("Escape");
      assert(await panel.isHidden());
      assert(await button.evaluate(el => document.activeElement === el));
      await button.click();
      await panel.getByRole("button", { name: "Close" }).click();
      assert(await panel.isHidden());
      await button.click();
      await page.evaluate(() => document.dispatchEvent(new Event("site:dismiss-popups")));
      assert(await panel.isHidden());
      await button.click();
      await page.locator(".classic-start__button").click();
      assert(await panel.isHidden());
      assert.deepEqual(errors, []);
      await page.close();
    }
    console.log("PASS: local date and clock, keyboard, month switching, touch, dismissal and bounded layout");
  } finally {
    await browser.close();
  }
})().catch(e => { console.error(e); process.exitCode = 1; });
