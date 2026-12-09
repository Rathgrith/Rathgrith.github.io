/* Default docked Playground: tools only (radio, arcade, weather), no character
   or model download until its large window opens; the homepage rail is pinned
   from the portrait down. */
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || "playwright");
const assert = require("node:assert/strict");
const base = process.env.PREVIEW_URL || "http://127.0.0.1:4100/";

(async () => {
  const browser = await chromium.launch({ channel: "chrome", headless: true });
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    const modelRequests = [];
    page.on("request", (request) => {
      if (/live2dcubismcore|\.model3\.json|pixi/.test(request.url())) modelRequests.push(request.url());
    });

    for (const path of ["", "gallery/"]) {
      await page.goto(new URL(path, base).href);
      const widget = page.locator("#live2d-widget");
      await widget.locator("[data-vn-home-radio]").waitFor();
      assert(await widget.evaluate((e) => e.classList.contains("is-tools-only")), path + " docks tools only");
      for (const tool of ["[data-vn-home-radio]", "[data-danmaku-open]", ".vn-weather-strip"])
        assert(await widget.locator(tool).isVisible(), path + " keeps " + tool);
      for (const part of [".vn-scene-frame", ".companion-conversation", ".companion-footer", ".vn-cast"])
        assert.equal(await widget.locator(part).isVisible(), false, path + " hides " + part);
    }
    assert.deepEqual(modelRequests, [], "no model is downloaded for a tools-only dock");

    await page.goto(base);
    await page.locator("#live2d-widget [data-vn-home-radio]").waitFor();
    await page.evaluate(() => scrollTo(0, 1500));
    await page.waitForTimeout(200);
    const pinned = await page.evaluate(() => ({
      avatar: document.querySelector(".profile_box .author__avatar").getBoundingClientRect().top,
      windowTop: document.querySelector("[data-window-top]").getBoundingClientRect().bottom,
      tools: document.querySelector("#live2d-widget").getBoundingClientRect().bottom,
    }));
    assert(pinned.avatar >= pinned.windowTop && pinned.avatar < pinned.windowTop + 40,
      "the rail is pinned from the portrait: " + JSON.stringify(pinned));
    assert(pinned.tools <= 900, "the Playground tools stay on screen with it");

    await page.locator('.classic-navigation a[href$="/playground/"]').click();
    await page.waitForFunction(() => {
      const widget = document.querySelector("#live2d-widget");
      return !widget.classList.contains("is-tools-only") && widget.dataset.dialogueState === "ready";
    }, null, { timeout: 60000 });
    assert(modelRequests.length > 0, "the large window loads the character");
    assert(await page.locator("#live2d-widget .vn-scene-frame").isVisible());
    await page.locator("[data-companion-task]").click();
    await page.waitForFunction(() => document.querySelector("#live2d-widget").classList.contains("is-tools-only"));

    assert.deepEqual(errors, []);
    console.log("PASS: tools-only docks on home and gallery without a model download, rail pinned from the portrait, character in the large window");
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
