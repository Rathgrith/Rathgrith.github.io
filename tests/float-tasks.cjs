/* Exercise independent Win98 tasks, minimization without unloading, and the
   handoff between desktop and compact layouts. */
const assert = require("node:assert/strict");
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || "playwright");
const base = process.env.PREVIEW_URL || "http://127.0.0.1:4100/";

(async () => {
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    const page = await browser.newPage({
      viewport: { width: 1280, height: 800 }, reducedMotion: "reduce",
    });
    const errors = [];
    page.on("pageerror", e => errors.push(e.message));
    await page.goto(base);
    const task = id => page.locator('[data-float-task="' + id + '"]');
    const panel = id => page.locator("#float-" + id);
    const active = () => page.evaluate(() => SiteFloatWindow.activeId());
    const weather = panel("weather");
    const arcade = panel("arcade");
    const weatherTask = task("weather");
    const arcadeTask = task("arcade");
    const open = id => page.evaluate(id => SiteFloatWindow.open(id), id);
    assert.equal(await page.locator("[data-float-task]").count(), 0);
    await open("weather");
    assert.equal(await weatherTask.getAttribute("aria-pressed"), "true");
    await weather.locator("[data-float-maximize]").click();
    await weather.locator("[data-float-minimize]").click();
    assert(await weather.isHidden());
    assert(await weatherTask.isVisible());
    assert.equal(await weatherTask.getAttribute("aria-pressed"), "false");
    assert.equal(await active(), null);
    await weatherTask.press("Enter");
    assert(await weather.isVisible());
    assert.equal(await weather.locator("[data-float-maximize]").getAttribute("aria-pressed"), "true");
    await weather.locator("[data-float-maximize]").click();

    await page.evaluate(() => Promise.all([
      SiteFloatWindow.open("arcade"), SiteFloatWindow.open("weather"),
    ]));
    assert.equal(await active(), "weather", "Slow app loading cannot steal focus");
    await open("arcade");
    await page.locator("[data-window-task]").click();
    assert.equal(await active(), null, "The main window can take the foreground");
    assert(await arcade.isVisible());
    await arcadeTask.click();
    assert.equal(await arcadeTask.count(), 1);
    assert.equal(await active(), "arcade");
    await weatherTask.click();
    assert.equal(await active(), "weather");
    assert(await arcade.isVisible());
    await weatherTask.click();
    assert(await weather.isHidden());
    assert.equal(await active(), "arcade");
    await arcade.locator('[data-danmaku-challenge="marisa"]').click();
    await arcade.locator("[data-danmaku-battle]").waitFor();
    await arcadeTask.click();
    assert(await arcade.isHidden());
    await arcadeTask.click();
    assert(await arcade.locator("[data-danmaku-resume]").isVisible(),
      "Restoring a minimized run shows its pause controls");
    await arcade.locator("[data-danmaku-resume]").click();
    assert(await arcade.locator("[data-danmaku-overlay]").isHidden());

    await weatherTask.click();
    await page.setViewportSize({ width: 1000, height: 700 });
    assert(await page.locator(".classic-taskbar").evaluate(bar =>
      bar.scrollWidth <= bar.clientWidth && bar.getBoundingClientRect().bottom <= innerHeight + 1));
    await weatherTask.click();
    await page.setViewportSize({ width: 390, height: 800 });
    await weather.waitFor();
    assert(await weatherTask.isHidden());
    assert(await weather.locator("[data-float-minimize]").isHidden());
    assert.equal(await active(), "arcade", "The foreground window survives a breakpoint change");
    await arcade.locator("[data-float-close]").click();
    assert.equal(await arcadeTask.count(), 0);
    await page.setViewportSize({ width: 1440, height: 900 });
    await weatherTask.waitFor();
    await weather.locator("[data-float-minimize]").click();
    await page.evaluate(() => SiteFloatWindow.close("weather"));
    assert.equal(await weatherTask.count(), 0, "Closing a minimized window releases its task");
    const preview = page.locator("#media-preview");
    await page.locator('.classic-tab[data-media-preview="pdf"]').click();
    await preview.locator("iframe").waitFor();
    assert.equal(await task("preview").getAttribute("aria-pressed"), "true");
    await preview.locator("[data-float-maximize]").click();
    await preview.locator("iframe").evaluate(el => { window.currentPdf = el; });
    await task("preview").click();
    assert(await preview.isHidden());
    await open("weather");
    await task("preview").click();
    assert.equal(await active(), "preview");
    assert(await preview.evaluate(el => el.classList.contains("is-maximized")));
    assert(await preview.locator("iframe").evaluate(el => el === window.currentPdf),
      "Minimizing keeps the existing PDF frame alive");
    await preview.locator("[data-float-minimize]").click();
    assert.equal(await active(), "weather");
    await page.evaluate(() => SiteFloatWindow.close("preview"));
    assert.equal(await preview.locator("iframe").count(), 0);
    assert.equal(await task("preview").count(), 0);
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await open("weather");
    await page.evaluate(() => {
      SiteFloatWindow.close("weather");
      return SiteFloatWindow.restore("weather");
    });
    await weather.evaluate(el => Promise.all(el.getAnimations().map(a => a.finished)));
    assert(await weather.isVisible());
    assert.equal(await weatherTask.count(), 1);
    assert.deepEqual(errors, []);
    console.log("PASS: independent app tasks, focus, keyboard, minimized game pause, compact handoff and cleanup");
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exit(1); });
