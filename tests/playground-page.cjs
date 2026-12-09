/* Standalone /playground/: full-viewport fit at many sizes, radio column, arcade modes, caption links, ?open= deep links and the way back to the homepage. */
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || "playwright");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const base = process.env.PREVIEW_URL || "http://127.0.0.1:4100/";
const out = process.env.QA_OUTPUT || require("node:path").join(require("node:os").tmpdir(), "playground-page");
fs.mkdirSync(out, { recursive: true });
(async () => {
  const browser = await chromium.launch({ channel: "chrome", headless: true });
  try {
    for (const [width, height] of [
      [1440, 1000],
      [1920, 1080],
      [1024, 1366],
      [768, 1000],
      [375, 812],
      [320, 740],
      [600, 360],
    ].filter(
      (s) => !process.env.QA_WIDTH || s[0] === Number(process.env.QA_WIDTH)
    )) {
      const p = await browser.newPage({ viewport: { width, height } }),
        errors = [];
      p.on("pageerror", (e) => errors.push(e.message));
      await p.goto(base + "playground/");
      await p.locator("[data-danmaku-open]").waitFor({ state: "visible" });
      await p.evaluate(() => document.fonts.ready);
      const fit = await p.evaluate(() => {
        const w = document.getElementById("live2d-widget"),
          b = w.getBoundingClientRect(),
          v = w.querySelector(".vn-main-view");
        return {
          x: b.x,
          y: b.y,
          w: b.width,
          h: b.height,
          documentOverflow:
            document.documentElement.scrollWidth > innerWidth ||
            document.documentElement.scrollHeight > innerHeight,
          viewXOverflow: v.scrollWidth > v.clientWidth + 1,
          scale: w.dataset.playgroundScale,
        };
      });
      assert.equal(fit.x, 0);
      assert.equal(fit.y, 0);
      assert.equal(fit.w, width);
      assert.equal(fit.h, height);
      assert(!fit.documentOverflow && !fit.viewXOverflow, JSON.stringify(fit));
      // Entry is shuffled: every title must fit the fixed radio column, not
      // merely whichever short title happened to be selected for this run.
      const radioDetails = p.locator(".pg-radio");
      const initiallyOpen = await radioDetails.evaluate(element => element.open);
      assert.equal(initiallyOpen, width >= 840 && height >= 590 && width >= height * 1.2);
      if (!initiallyOpen) await radioDetails.locator("summary").click();
      const tracks = await p.locator("[data-radio-station] option").count();
      assert(tracks > 1, "radio stations are populated before layout checks");
      for (let i = 0; i < tracks; i++) {
        const radioFit = await p.evaluate((index) => {
          const station = document.querySelector("[data-radio-station]");
          station.value = String(index);
          station.dispatchEvent(new Event("change"));
          const view = document.querySelector(".vn-main-view"),
            radio = document.querySelector(".vn-bgm"),
            deck = radio.querySelector(".vn-bgm-deck").getBoundingClientRect(),
            frame = radio.getBoundingClientRect();
          return {
            track: radio.dataset.radioTrack,
            overflow: view.scrollWidth > view.clientWidth + 1,
            deckFits: deck.left >= frame.left && deck.right <= frame.right,
          };
        }, i);
        assert(
          !radioFit.overflow && radioFit.deckFits,
          `${width}x${height} ${JSON.stringify(radioFit)}`
        );
      }
      if (!initiallyOpen) await radioDetails.locator("summary").click();
      assert(!(await p.locator(".classic-masthead").count()));
      assert(!(await p.locator("[data-site-options-floating]").count()));
      // The standalone window cannot be docked, resized or reset.
      assert.equal(await p.locator("[data-companion-minimize], [data-companion-resize], [data-companion-reset-position]").count(), 0);
      assert.equal(
        await p.locator("[data-radio-audio]").count(),
        0,
        "standalone radio is stopped on entry"
      );
      assert.equal(
        await p.locator("[data-bgm-play]").getAttribute("aria-label"),
        "ラジオを再生"
      );
      await p.screenshot({ path: out + `/dialogue-${width}.png` });
      for (const mode of ["score", "flower"]) {
        await p.locator("[data-danmaku-open]").click();
        await p.locator(`[data-danmaku-game-mode="${mode}"]`).click();
        await p.locator('[data-danmaku-challenge="marisa"]').click();
        const field = await p.locator("[data-danmaku-canvas]").boundingBox();
        assert(field.width > 100 && field.height > 150, JSON.stringify(field));
        assert(field.y + field.height <= height + 1);
        assert.equal(
          await p.locator("[data-danmaku-music]").getAttribute("aria-pressed"),
          "true"
        );
        assert.equal(
          await p.locator("[data-danmaku-sfx]").getAttribute("aria-pressed"),
          "true"
        );
        await p.locator("[data-danmaku-pause]").click();
        await p.screenshot({ path: out + `/${mode}-${width}.png` });
        await p.locator("[data-danmaku-menu]").click();
        await p.locator("[data-danmaku-exit]").click();
        assert.equal(
          await p.locator("[data-radio-audio]").count(),
          0,
          "battle controls never implicitly start the radio"
        );
      }
      if (width === 1440) {
        if (await p.locator("[data-companion-maximize]").isVisible()) {
          await p.getByRole("button", { name: "全画面", exact: true }).click();
          await p.waitForFunction(() => document.fullscreenElement);
          await p.getByRole("button", { name: "全画面を終了", exact: true }).click();
          await p.waitForFunction(() => !document.fullscreenElement);
        }
        await p.locator("[data-playground-home]").click();
        await p.waitForURL(base);
        assert(await p.locator(".classic-masthead").isVisible());
        // Regular pages carry the radio dock, never the companion window.
        await p.locator("#site-radio").waitFor({ state: "attached" });
        assert.equal(await p.locator("#live2d-widget").count(), 0, "the homepage has no companion window");
        // The Playground tab navigates to the standalone page.
        await p.locator('.classic-navigation a[href$="/playground/"]').click();
        await p.waitForURL(base + "playground/");
        await p.locator("[data-danmaku-open]").waitFor({ state: "visible" });
        assert(await p.evaluate(() => document.body.dataset.playgroundStandalone === "true"));
        // Deep links open the arcade or the weather panel, then tidy the URL.
        await p.goto(base + "playground/?open=danmaku");
        await p.locator(".vn-danmaku-view").waitFor({ state: "visible" });
        await p.waitForFunction(() => !location.search);
        await p.goto(base + "playground/?open=weather");
        await p.locator('[data-vn-panel="weather"]').waitFor({ state: "visible" });
        await p.waitForFunction(() => !location.search);
      }
      if (width === 320) {
        await p.locator("[data-playground-home]").click();
        await p.waitForURL(base);
        const nav = await p
          .locator(".classic-navigation")
          .evaluate((el) => ({ w: el.clientWidth, s: el.scrollWidth }));
        assert(nav.s <= nav.w + 1, JSON.stringify(nav));
      }
      assert.deepEqual(errors, []);
      console.log("PASS", width, height, fit);
      await p.close();
    }
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
