/* Homepage entrance (prayer progress bar, minimum and bounded deadline, keyboard and script-free fallbacks) and the standalone Playground model loader. */
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || "playwright");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const base = process.env.PREVIEW_URL || "http://127.0.0.1:4100/";
const out =
  process.env.QA_OUTPUT || require("node:os").tmpdir() + "/loading-qa";
fs.mkdirSync(out, { recursive: true });
async function pauseClock(page) {
  const start = new Date("2026-01-01T12:00:00Z");
  await page.clock.install({ time: start });
  await page.clock.pauseAt(new Date(start.getTime() + 1000));
}
async function checkGraphic(page, host, reduced) {
  const metrics = await host.evaluate(host => {
    const frame = host.getBoundingClientRect();
    const fits = element => {
      const box = element.getBoundingClientRect();
      return box.width > 0 && box.height > 0 &&
        box.left >= frame.left - 1 && box.right <= frame.right + 1 &&
        box.top >= frame.top - 1 && box.bottom <= frame.bottom + 1;
    };
    const bar = host.querySelector(".prayer-loader__bar");
    return {
      fits: fits(bar) && fits(host.querySelector("[data-prayer-label]")),
      decorative: bar.getAttribute("aria-hidden") === "true",
    };
  });
  assert(metrics.fits, "the bar and its label fit the loading surface");
  assert(metrics.decorative, "assistive technology reads the loading label once");
  const filled = () => host.locator(".prayer-loader").evaluate(el => {
    const fill = el.querySelector(".prayer-loader__fill").getBoundingClientRect().width;
    const count = Number(getComputedStyle(el).getPropertyValue("--count"));
    return { n: Number(el.style.getPropertyValue("--filled") || 0), count, fill };
  });
  const before = await filled();
  await page.clock.runFor(150);
  const after = await filled();
  assert(after.n < after.count, "the bar never completes before its content is ready");
  if (reduced) assert.equal(after.n, before.n, "reduced motion shows a still bar");
  else assert(after.n > before.n && after.fill > before.fill, "the bar fills while waiting");
}
async function checkFastModel(page) {
  // Use the same status notifications the model promise sends while the SDK request is held.
  const stage = page.locator("[data-companion-stage]");
  // Let initial layout and visibility notifications settle before simulating a completed request.
  await page.clock.runFor(150);
  await page.evaluate(() => {
    SiteCompanion.setReady("error");
    SiteCompanion.setReady("loading");
    SiteCompanion.setReady("ready");
    const loader = document.querySelector("#live2d-widget .prayer-loader");
    window.__fillAtReveal = null;
    new MutationObserver(() => {
      if (window.__fillAtReveal || document.querySelector("#live2d-widget").classList.contains("is-loading")) return;
      window.__fillAtReveal = [Number(loader.style.getPropertyValue("--filled")),
        Number(getComputedStyle(loader).getPropertyValue("--count"))];
    }).observe(document.querySelector("#live2d-widget"), { attributes: true, attributeFilter: ["class"] });
  });
  await page.clock.runFor(299);
  assert.equal(await stage.getAttribute("aria-busy"), "true", "a cached model still shows its loader briefly");
  await page.clock.runFor(800);
  assert.equal(await stage.getAttribute("aria-busy"), "false", "a ready model appears once the bar completes");
  const [filled, count] = await page.evaluate(() => window.__fillAtReveal);
  assert.equal(filled, count, "the bar is full when the model appears");
}

(async () => {
  const browser = await chromium.launch({ channel: "chrome", headless: true });
  const errors = [];
  try {
    for (const options of [
      { width: 1440, height: 1000, reducedMotion: "no-preference" },
      { width: 390, height: 844, reducedMotion: "no-preference" },
      { width: 320, height: 740, reducedMotion: "reduce" },
    ]) {
      const page = await browser.newPage({
        viewport: { width: options.width, height: options.height },
        isMobile: options.width <= 390,
        hasTouch: options.width <= 390,
        deviceScaleFactor: options.width === 390 ? 2 : 1,
        reducedMotion: options.reducedMotion,
      });
      page.on("pageerror", (e) => errors.push(e.message));
      // Inspect the entrance at deterministic points within its actual 0.9s lifetime.
      await pauseClock(page);
      // Delay the local portrait indefinitely (the homepage must still dismiss
      // by its bounded deadline) and hold the Playground's remote model loader.
      await page.route("**/images/avatars/alice-portrait-*.webp", () => {});
      let failModel;
      const heldModel = new Promise(resolve => { failModel = resolve; });
      await page.route("**/live2dcubismcore.min.js", async route => {
        await heldModel;
        await route.abort();
      });
      await page.goto(base, { waitUntil: "domcontentloaded" });
      const overlay = page.locator("#home-loading-screen");
      assert(await overlay.isVisible(), "the entrance is shown on a fresh homepage load");
      await page.clock.runFor(20);
      assert.equal(
        await overlay.locator("[data-prayer-label]").textContent(),
        "少女祈祷中…"
      );
      const palettes = new Set();
      for (const character of ["marisa", "patchouli", "alice"]) {
        await page.evaluate(id => document.documentElement.dataset.live2dCharacter = id, character);
        palettes.add(await overlay.locator(".prayer-loader__fill").evaluate(el => getComputedStyle(el).backgroundImage));
      }
      assert.equal(palettes.size, 3, "all three themes recolor the bar");
      await checkGraphic(page, overlay, options.reducedMotion === "reduce");
      await overlay.screenshot({
        path: `${out}/homepage-prayer-${options.width}.png`,
      });
      await page.evaluate(() => {
        const loader = document.querySelector("#home-loading-screen .prayer-loader");
        window.__homeFill = [];
        new MutationObserver(() => window.__homeFill.push(Number(loader.style.getPropertyValue("--filled"))))
          .observe(loader, { attributes: true, attributeFilter: ["style"] });
      });
      await page.clock.runFor(500);
      assert.equal(await page.locator("#main").getAttribute("aria-busy"), "true",
        "a pending portrait keeps the entrance until its deadline");
      await page.clock.runFor(1000);
      await overlay.waitFor({ state: "detached", timeout: 1000 });
      assert.equal(
        await page.locator("#main").getAttribute("aria-busy"),
        "false"
      );
      if (options.reducedMotion !== "reduce") {
        const fills = await page.evaluate(() => window.__homeFill);
        assert.equal(fills[fills.length - 1], 20, "the entrance bar completes before it is dismissed");
      }
      // The homepage no longer loads the companion at all; its model loader
      // lives on the standalone Playground.
      assert.equal(await page.locator("#live2d-widget").count(), 0, "the homepage has no companion window");
      assert.equal(await page.evaluate(() => typeof window.SiteCompanion), "undefined");

      // A direct Playground visit has no homepage overlay; the model loader
      // shows the same bar while the SDK request is held.
      await page.goto(new URL("playground/", base).href, { waitUntil: "domcontentloaded" });
      const model = page.locator("#live2d-widget.is-loading .companion-load-status");
      await model.waitFor({ state: "visible" });
      assert.equal(await page.locator("#home-loading-screen").count(), 0);
      assert.equal(await model.locator("[data-vn-load-label]").textContent(), "少女祈祷中…");
      await checkGraphic(page, model, options.reducedMotion === "reduce");
      await model.screenshot({ path: out + "/playground-prayer-" + options.width + ".png" });
      if (options.width === 390) await checkFastModel(page);
      failModel();
      const errorPanel = page.locator("#live2d-widget.has-live2d-error .companion-load-status");
      await errorPanel.waitFor();
      assert(await errorPanel.locator(".prayer-loader__bar").isHidden());
      assert.equal(await errorPanel.locator("[data-vn-load-label]").textContent(), "接続できませんでした");
      assert(await errorPanel.locator("[data-vn-retry]").isVisible());
      await page.close();
    }
    for (const readyAt of [0, 600]) {
      const cached = await browser.newPage({ reducedMotion: "reduce" });
      await pauseClock(cached);
      await cached.addInitScript(() => {
        document.fonts.load = () => Promise.resolve([]);
        const decode = HTMLImageElement.prototype.decode;
        HTMLImageElement.prototype.decode = function () {
          if (this.closest(".author__avatar-link")) {
            return new Promise((resolve) => { window.releasePortrait = resolve; });
          }
          return decode.call(this);
        };
      });
      await cached.goto(base, { waitUntil: "domcontentloaded" });
      await cached.waitForFunction(() => typeof window.releasePortrait === "function");
      const overlay = cached.locator("#home-loading-screen");
      const busy = () => cached.locator("#main").getAttribute("aria-busy");
      await cached.clock.runFor(readyAt);
      assert(await overlay.isVisible());
      assert.equal(await busy(), "true");
      await cached.evaluate(() => window.releasePortrait());
      if (readyAt === 0) {
        await cached.clock.runFor(299);
        assert.equal(await busy(), "true", "ready assets still show the 0.3 second minimum");
        await cached.clock.runFor(32); // One rendered frame for the minimum timer; reduced motion completes at once.
      } else {
        await cached.clock.runFor(1);
      }
      assert.equal(await busy(), "false", "the entrance releases when both time and assets are ready");
      await cached.close();
    }
    const input = await browser.newPage();
    await input.route("**/images/avatars/alice-portrait-*.webp", () => {});
    await input.goto(base, { waitUntil: "domcontentloaded" });
    await input.keyboard.press("Tab");
    await input
      .locator("#home-loading-screen")
      .waitFor({ state: "detached", timeout: 500 });
    assert(
      await input
        .locator(".classic-skip-link")
        .evaluate((el) => document.activeElement === el),
      "Dismissal must preserve keyboard input"
    );
    await input.close();
    const nojs = await browser.newPage({ javaScriptEnabled: false });
    await nojs.goto(base);
    assert.equal(await nojs.locator("#home-loading-screen").isVisible(), false);
    assert(await nojs.locator("#main").isVisible());
    await nojs.close();
    const fallback = await browser.newPage({ reducedMotion: "reduce" });
    await fallback.route("**/site/home-loading.js*", (r) => r.abort());
    await fallback.goto(base, { waitUntil: "domcontentloaded" });
    await fallback
      .locator("#home-loading-screen")
      .waitFor({ state: "hidden", timeout: 500 });
    assert.equal(
      await fallback
        .locator("#home-loading-screen")
        .evaluate((el) => getComputedStyle(el).pointerEvents),
      "none"
    );
    assert.deepEqual(errors, []);
    console.log(
      "PASS: themed progress bar that fills while waiting and always completes before dismissal, still reduced-motion bar, no companion on the homepage, standalone Playground model loader, error and retry, 0.3s minimum, 0.9s bounded entrance, keyboard dismissal and script-free fallback"
    );
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
