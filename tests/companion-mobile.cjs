/* Phone radio dock: regular pages load no companion; #site-radio sits in
   [data-radio-dock-mobile] after the document, keeps its controls reachable,
   opens the arcade / weather floating windows ([data-float-open]) in place
   (full screen on phones), moves to the desktop rail and back, and survives
   soft navigation as one node. */
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || "playwright");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const out =
  process.env.QA_OUTPUT || require("node:os").tmpdir() + "/homepage-qa";
const base = process.env.PREVIEW_URL || "http://127.0.0.1:4100/";
fs.mkdirSync(out, { recursive: true });
(async () => {
  const b = await chromium.launch({
    channel: "chrome",
    headless: true,
    args: ["--disable-gpu"],
  });
  try {
    const p = await b.newPage({
        viewport: { width: 390, height: 844 },
        isMobile: true,
        hasTouch: true,
        reducedMotion: "reduce",
      }),
      errors = [];
    let modelRequests = 0;
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("request", (r) => {
      if (/model3\.json|live2dcubismcore/.test(r.url())) modelRequests++;
    });
    await p.goto(base);
    const radio = p.locator("[data-radio-dock-mobile] #site-radio");
    await radio.waitFor({ state: "visible" });
    await p.waitForFunction(() => !document.body.classList.contains("home-loading"));
    assert.equal(await p.locator("#live2d-widget").count(), 0, "Phones get no companion window");
    assert.equal(await p.evaluate(() => typeof window.SiteCompanion), "undefined");
    assert.equal(modelRequests, 0, "Regular pages never fetch a Live2D model");
    assert.equal(await p.evaluate(() => scrollY), 0, "Mounting the dock must not jump the page");
    assert.equal(await p.locator(".classic-page-index").count(), 1);
    await p.screenshot({ path: out + "/mobile-default.png" });

    const bounds = await p.evaluate(() => {
      const rect = (s) => document.querySelector(s).getBoundingClientRect();
      return {
        articleTop: rect(".page").top,
        articleBottom: rect(".page").bottom,
        navBottom: rect(".classic-page-index").bottom,
        radioTop: rect("#site-radio").top,
        radioWidth: rect("#site-radio").width,
        docOverflow: document.documentElement.scrollWidth > innerWidth,
      };
    });
    assert(
      bounds.navBottom <= bounds.articleTop &&
        bounds.radioTop >= bounds.articleBottom &&
        bounds.radioWidth > 0 &&
        !bounds.docOverflow,
      "Index before the article, radio after it: " + JSON.stringify(bounds)
    );

    // Inline strip: no station window, no PV button, a hidden volume slider.
    assert.equal(await p.locator(".vn-radio-receiver").count(), 0, "The dock never attaches a station window");
    assert(await radio.locator("[data-bgm-volume]").isHidden());
    await radio.scrollIntoViewIfNeeded();
    for (const control of ["[data-bgm-play]", "[data-bgm-mute]", "[data-bgm-prev]", "[data-bgm-next]"]) {
      const button = radio.locator(control);
      assert(await button.isVisible(), control + " is visible");
      await button.tap({ trial: true });
      assert(
        await button.evaluate((el) => {
          const r = el.getBoundingClientRect();
          const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
          return r.width >= 24 && r.height >= 24 && (hit === el || el.contains(hit));
        }),
        control + " is an unobstructed touch target"
      );
    }
    const apps = await radio.locator(".classic-radio-dock__links [data-float-open]").evaluateAll((buttons) =>
      buttons.map((button) => button.dataset.floatOpen)
    );
    assert.deepEqual(apps, ["arcade", "weather"]);
    await p.screenshot({ path: out + "/mobile-bottom.png" });

    // Crossing the desktop breakpoint moves the same dock into the rail and back.
    await p.evaluate(() => (window.phoneRadio = document.querySelector("#site-radio")));
    await p.setViewportSize({ width: 1440, height: 1000 });
    await p.waitForFunction(() => document.querySelector("[data-radio-dock] #site-radio") === window.phoneRadio);
    await p.setViewportSize({ width: 390, height: 844 });
    await p.waitForFunction(() => document.querySelector("[data-radio-dock-mobile] #site-radio") === window.phoneRadio);

    // Soft navigation keeps one dock node and places it after the Gallery.
    await p.locator('[data-classic-page="gallery"]').click();
    await p.waitForURL("**/gallery/");
    await p.waitForFunction(() => document.querySelector("[data-radio-dock-mobile] #site-radio") === window.phoneRadio);
    assert.equal(await p.locator("#site-radio").count(), 1);
    assert(
      await p.evaluate(
        () =>
          document.querySelector("#site-radio").getBoundingClientRect().top >=
          document.querySelector(".page").getBoundingClientRect().bottom
      )
    );
    await p.locator('[data-classic-page="home"]').click();
    await p.waitForURL(base);
    assert(
      await p
        .locator(".classic-page-index")
        .evaluate((e) => e.parentElement.hasAttribute("data-mobile-page-index"))
    );

    // The arcade button opens the arcade window full screen, without leaving the page.
    const arcadeButton = radio.locator('.classic-radio-dock__links [data-float-open="arcade"]');
    await arcadeButton.tap();
    await p.locator("#site-arcade .vn-danmaku-view:not([hidden])").waitFor({ state: "visible", timeout: 15000 });
    assert.equal(new URL(p.url()).href, base, "the arcade opens in place");
    const win = await p.locator("#float-arcade").evaluate((el) => {
      const r = el.getBoundingClientRect();
      return { left: r.left, right: r.right, top: r.top, width: innerWidth };
    });
    assert(Math.abs(win.left) <= 1 && Math.abs(win.right - win.width) <= 1 && Math.abs(win.top) <= 1,
      "a phone shows the arcade window full screen: " + JSON.stringify(win));
    await p.locator("#float-arcade [data-float-close]").tap();
    await p.locator("#float-arcade").waitFor({ state: "hidden" });
    await p.waitForFunction(() => document.activeElement?.matches('#site-radio [data-float-open="arcade"]'));
    assert.equal(await p.locator("#site-radio").count(), 1);
    assert.equal(modelRequests, 0, "No page fetches a Live2D model");
    assert.deepEqual(errors, []);
    console.log(
      "PASS: phone radio dock after the article with no companion or model load, reachable play/mute/prev/next, full-screen arcade window from the dock, breakpoint moves and one persistent dock across navigation"
    );
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
