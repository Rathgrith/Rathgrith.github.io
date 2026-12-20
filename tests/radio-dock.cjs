/* Every page carries the radio dock: no companion runtime, model or arcade
   download on load, a compact receiver with its signal meter and no station
   window, buttons that open the arcade and weather windows, rails that fit
   without a scrollbar at full portrait size, and one dock that survives soft
   navigation. */
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || "playwright");
const assert = require("node:assert/strict");
const base = process.env.PREVIEW_URL || "http://127.0.0.1:4100/";
// The arcade loads only when its window opens; danmaku/window.js just registers it.
const runtime = /pixi|live2d-loader|cubism|model3\.json|danmaku\/(?!window\.js)|companion\/(dialogue|live2d-loader|speech)/i;

(async () => {
  const browser = await chromium.launch({ channel: "chrome", headless: true });
  try {
    for (const [path, rail] of [["", ".classic-profile-rail"], ["gallery/", ".classic-gallery-rail"]]) {
      for (const [width, height] of [[1440, 900], [1366, 768], [1280, 720], [1200, 600], [1000, 480]]) {
        const page = await browser.newPage({ viewport: { width, height } });
        const requests = [], errors = [];
        page.on("request", (request) => requests.push(request.url()));
        page.on("pageerror", (error) => errors.push(error.message));
        await page.goto(new URL(path, base).href);
        const dock = page.locator(`${rail} #site-radio`);
        await dock.waitFor();
        await page.waitForTimeout(600);
        const where = `${path || "home"} ${width}x${height}`;
        assert.equal(await page.locator("#live2d-widget").count(), 0, `${where}: no companion window`);
        assert.deepEqual(requests.filter((url) => runtime.test(url)), [], `${where}: no companion runtime or model`);
        const fit = await page.locator(rail).evaluate((element) => ({
          need: element.scrollHeight,
          room: element.clientHeight,
          portrait: element.querySelector(".author__avatar").getBoundingClientRect().width,
          clear: element.querySelector("#site-radio").getBoundingClientRect().bottom <=
            document.querySelector(".classic-statusbar").getBoundingClientRect().top,
          mode: element.getAttribute("data-rail-fit"),
          overflowY: getComputedStyle(element).overflowY,
          nav: [...element.querySelectorAll(".classic-page-index, .classic-year-navigation")]
            .some((nav) => nav.getClientRects().length && nav.querySelectorAll("a").length),
        }));
        assert(fit.need <= fit.room + 1, `${where}: the rail fits without a scrollbar ${JSON.stringify(fit)}`);
        // A fitted rail shows no scrollbar, which would narrow it while content changes.
        assert(fit.mode === "fit" && fit.overflowY === "hidden", `${where}: the fitted rail hides its scrollbar ${JSON.stringify(fit)}`);
        // Navigation never folds away; the portrait gives way a little first.
        assert(fit.nav, `${where}: the page's navigation stays on the rail`);
        assert(fit.clear, `${where}: the status bar must not cover the radio controls`);
        if (height >= 720) assert(fit.portrait >= 200, `${where}: the portrait keeps most of its size`);
        else assert(fit.portrait >= 48 && fit.portrait <= 100, `${where}: short windows use a compact portrait`);
        assert(await dock.locator("[data-radio-spectrum]").isVisible(), `${where}: the signal meter stays`);
        assert.deepEqual(errors, []);
        await page.close();
      }
    }

    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    await page.goto(base);
    const dock = page.locator("#site-radio");
    await dock.waitFor();
    // Inline: title and lyric are text; nothing opens the station window.
    assert.equal(await dock.locator("button[data-radio-open], button[data-radio-lyrics-open], [data-radio-pv]").count(), 0);
    await dock.locator(".radio-tuner__title").click();
    assert.equal(await page.locator(".vn-radio-receiver").count(), 0, "No station window joins the page");
    assert(await dock.locator("[data-bgm-play]").isVisible());
    assert(await dock.locator("[data-bgm-mute]").isVisible());
    const apps = await dock.locator(".classic-radio-dock__links button").evaluateAll((buttons) =>
      buttons.map((button) => button.dataset.floatOpen));
    assert.deepEqual(apps, ["arcade", "weather"]);

    // One dock follows soft navigation into the next page's rail.
    await dock.evaluate((element) => { element.dataset.marker = "kept"; });
    await page.locator('.classic-navigation a[href$="/gallery/"]').first().click();
    await page.waitForURL(/\/gallery\/$/);
    await page.locator(".classic-gallery-rail #site-radio[data-marker='kept']").waitFor();
    assert.equal(await page.locator("#site-radio").count(), 1);

    // A theme switch repaints the page without any companion.
    await page.locator('[data-classic-character="marisa"]').click();
    await page.waitForFunction(() => document.documentElement.dataset.live2dCharacter === "marisa");

    // The arcade button opens the arcade window on this page.
    await page.locator(".classic-radio-dock__links button").first().click();
    await page.locator("#float-arcade #site-arcade .vn-danmaku-view:not([hidden])").waitFor();
    assert(page.url().endsWith("/gallery/"), "The arcade opens without leaving the page");
    await page.close();

    // Phones: the dock follows the document.
    const phone = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    await phone.goto(base);
    await phone.locator("[data-radio-dock-mobile] #site-radio").waitFor({ state: "attached" });
    assert.equal(await phone.locator("[data-radio-dock] #site-radio").count(), 0);
    await phone.close();
    console.log("Radio dock passed: no companion runtime, compact receiver, fitted rails, soft navigation, app buttons and phones.");
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
