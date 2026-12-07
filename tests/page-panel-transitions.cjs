/* Real transition lifecycles: interruption, reduced motion and API fallback. */
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || "playwright");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const base = process.env.PREVIEW_URL || "http://127.0.0.1:4100/";
const out = process.env.QA_OUTPUT || "/tmp/page-panel-transitions";
fs.mkdirSync(out, { recursive: true });

(async () => {
  const browser = await chromium.launch({ channel: "chrome", headless: true });
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.addInitScript(() => {
      if (window !== window.top) return;
      localStorage.setItem("site-live2d-enabled", "false");
      window.__pageTransitions = 0;
      window.__nativeTransition = document.startViewTransition?.bind(document);
      if (window.__nativeTransition) document.startViewTransition = (update) => {
        window.__pageTransitions++;
        return window.__nativeTransition(update);
      };
    });
    await page.goto(base);
    await page.locator("#home-loading-screen").waitFor({ state: "hidden" });
    assert(await page.evaluate(() => !!window.__nativeTransition));

    // Seek a real entrance to inspect its intermediate frame, then interrupt it.
    const entry = await page.evaluate(() => {
      document.querySelector(".author__avatar-link").click();
      const root = document.getElementById("media-preview");
      const animation = root.getAnimations()[0];
      animation.pause();
      animation.currentTime = 120;
      return { phase: root.dataset.panelMotion, duration: animation.effect.getTiming().duration };
    });
    assert.deepEqual(entry, { phase: "opening", duration: 240 });
    await page.locator("#media-preview img").evaluate((image) => image.decode());
    await page.screenshot({ path: `${out}/panel-enter-midpoint.png` });
    const closing = await page.evaluate(() => {
      document.querySelector("[data-preview-close]").click();
      const root = document.getElementById("media-preview");
      return { phase: root.dataset.panelMotion, open: root.open, images: root.querySelectorAll("img").length };
    });
    assert.deepEqual(closing, { phase: "closing", open: true, images: 1 });
    await page.evaluate(() => document.querySelector(".author__avatar-link").click());
    await page.waitForFunction(() => !document.getElementById("media-preview").dataset.panelMotion);
    assert(await page.locator("#media-preview").evaluate((root) => root.open && !!root.querySelector("img")), "A stale close cannot clear a reopened panel");

    await page.evaluate(() => document.querySelector("[data-preview-close]").click());
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.locator("#media-preview").waitFor({ state: "hidden" });
    const reduced = await page.evaluate(() => {
      document.querySelector(".author__avatar-link").click();
      const root = document.getElementById("media-preview");
      const moving = root.getAnimations().length;
      document.querySelector("[data-preview-close]").click();
      return { moving, open: root.open, images: root.querySelectorAll("img").length };
    });
    assert.deepEqual(reduced, { moving: 0, open: false, images: 0 });
    await page.locator('[data-classic-page="gallery"]').click();
    await page.waitForURL(base + "gallery/");
    assert.equal(await page.evaluate(() => window.__pageTransitions), 0);

    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.locator('[data-classic-page="home"]').click();
    await page.waitForURL(base);
    assert.equal(await page.evaluate(() => window.__pageTransitions), 1);
    await page.waitForFunction(() => !document.documentElement.hasAttribute("data-document-transition"));

    // A fresh panel intent cancels an older slow navigation and its pending fade.
    await page.route(base + "gallery/", async (route) => {
      if (route.request().resourceType() !== "fetch") return route.continue();
      const response = await route.fetch();
      await new Promise((resolve) => setTimeout(resolve, 350));
      try { await route.fulfill({ response }); } catch (_) {}
    });
    await page.locator('[data-classic-page="gallery"]').click();
    await page.locator('.classic-tab[data-media-preview="pdf"]').click();
    await page.waitForTimeout(450);
    assert.equal(page.url(), base);
    assert(await page.locator("#media-preview").evaluate((root) => root.open));
    await page.locator("[data-preview-close]").click();
    await page.locator("#media-preview").waitFor({ state: "hidden" });
    await page.unroute(base + "gallery/");

    await page.locator(".profile-map-trigger").click();
    await page.waitForFunction(() => document.getElementById("visitor-map-dialog").open);
    await page.locator(".visitor-map__close").click();
    await page.locator("#visitor-map-dialog").waitFor({ state: "hidden" });
    assert.equal(await page.locator("[data-panel-motion]").count(), 0);

    // Unsupported browsers retain the existing finite document entrance.
    await page.evaluate(() => { document.startViewTransition = undefined; });
    await page.locator('[data-classic-page="gallery"]').click();
    await page.waitForURL(base + "gallery/");
    assert.equal(await page.evaluate(() => window.__pageTransitions), 1);
    await page.waitForFunction(() => !document.documentElement.hasAttribute("data-document-transition"));
    assert.equal(await page.locator("#gallery").count(), 1);
    assert.deepEqual(errors, []);
    console.log("PASS: page crossfade, native API fallback, panel entry/exit, reopen interruption, navigation cancellation, map dismissal and live reduced-motion changes");
  } finally { await browser.close(); }
})().catch((error) => { console.error(error); process.exitCode = 1; });
