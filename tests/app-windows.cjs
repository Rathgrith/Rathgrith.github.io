/* The arcade (弾幕遊戯) and weather (天気観測) open as free Win98 windows on
   any page: lazy arcade scripts, entry points (radio dock, desktop icon, Start
   menu, ?open=), dragging, maximize/restore, front-most caption, close with
   focus return, survival across soft navigation, and full-screen phones. */
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || "playwright");
const assert = require("node:assert/strict");
const base = process.env.PREVIEW_URL || "http://127.0.0.1:4100/";

(async () => {
  const browser = await chromium.launch({ channel: "chrome", headless: true });
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    const requests = [], errors = [];
    page.on("request", (request) => requests.push(request.url()));
    page.on("pageerror", (error) => errors.push(error.message));
    await page.goto(base);
    await page.locator("#site-radio").waitFor();
    const arcadeScripts = () => requests.filter((url) => /\/danmaku\/(?!window\.js)[^/]+\.js/.test(url));
    assert.equal(arcadeScripts().length, 0, "The arcade's scripts wait for its window");
    assert.equal(await page.locator(".classic-tab", { hasText: "Playground" }).count(), 0, "No Playground tab");

    // The radio dock's ✦ opens the arcade window over the page.
    const arcadeButton = page.locator('#site-radio [data-float-open="arcade"]');
    await arcadeButton.click();
    const arcade = page.locator("#float-arcade");
    await arcade.locator("#site-arcade .vn-danmaku-view:not([hidden])").waitFor();
    assert(arcadeScripts().length > 10, "Opening the window loads the game");
    assert.equal(await arcade.locator("[data-float-titlebar] h2").textContent(), "弾幕遊戯");
    assert.equal(page.url(), base, "The page stays put");
    const box = await arcade.boundingBox();
    const taskbar = await page.locator(".classic-taskbar").boundingBox();
    assert(box.y >= 0 && box.y + box.height <= taskbar.y + 1, "The window stands above the taskbar");

    // The title bar drags the window.
    await arcade.evaluate((el) => Promise.all(el.getAnimations({ subtree: false }).map((a) => a.finished)));
    const start = await arcade.boundingBox();
    const bar = await arcade.locator("[data-float-titlebar]").boundingBox();
    await page.mouse.move(bar.x + 120, bar.y + bar.height / 2);
    await page.mouse.down();
    await page.mouse.move(bar.x + 60, bar.y + bar.height / 2 + 40, { steps: 5 });
    await page.mouse.up();
    const moved = await arcade.boundingBox();
    assert(Math.abs(moved.x - start.x + 60) < 2 && Math.abs(moved.y - start.y - 40) < 2, "The title bar drags the window");

    // Maximize fills the desktop above the taskbar; restore returns the drag.
    await arcade.locator("[data-float-maximize]").click();
    const full = await arcade.boundingBox();
    // Edge to edge like the taskbar (the page's scrollbar keeps its gutter).
    assert(full.x <= 1 && full.y <= 1 && full.width >= taskbar.width - 1 && Math.abs(full.y + full.height - taskbar.y) <= 2,
      JSON.stringify({ full, taskbar }));
    await arcade.locator("[data-float-maximize]").click();
    const restored = await arcade.boundingBox();
    assert(Math.abs(restored.x - moved.x) < 2 && Math.abs(restored.y - moved.y) < 2, "Restore keeps the place");

    // The weather window opens in front; the arcade's caption greys.
    await page.goto(new URL("?open=weather", base).href);
    const weather = page.locator("#float-weather");
    await weather.locator("#site-weather [data-weather-widget]").waitFor();
    assert(!page.url().includes("open="), "The deep link is consumed");
    await page.locator('#site-radio [data-float-open="arcade"]').click();
    await page.locator("#float-arcade #site-arcade .vn-danmaku-view:not([hidden])").waitFor();
    assert(await page.locator("#float-arcade").evaluate((el) => el.classList.contains("is-front")));
    assert(!(await weather.evaluate((el) => el.classList.contains("is-front"))));
    // Opening a window again, or clicking into it, brings it to the front.
    await page.evaluate(() => window.SiteFloatWindow.open("weather"));
    assert(await weather.evaluate((el) => el.classList.contains("is-front")), "Reopening brings a window to the front");
    await page.locator("#float-arcade").evaluate((el) => el.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true })));
    assert(await page.locator("#float-arcade").evaluate((el) => el.classList.contains("is-front")), "Touching a window brings it forward");

    // Windows outlive soft navigation; the arcade's own 閉じる closes it and
    // focus returns to its opener.
    // (The open arcade covers the tabs; a scripted click still soft-navigates.)
    await page.locator('.classic-navigation a[href$="/gallery/"]').first().evaluate((link) => link.click());
    await page.waitForURL(/\/gallery\/$/);
    await page.locator(".classic-gallery-rail").waitFor();
    assert(await page.locator("#float-arcade").isVisible(), "The arcade stays open across pages");
    const opener = page.locator('#site-radio [data-float-open="arcade"]');
    await opener.click();
    await page.locator("#float-arcade [data-danmaku-exit]").click();
    await page.locator("#float-arcade").waitFor({ state: "hidden" });
    assert(await opener.evaluate((el) => el === document.activeElement), "Focus returns to the opener");
    await weather.locator("[data-float-close]").click();
    await weather.waitFor({ state: "hidden" });

    // Browser and desktop games share the folder and both collection counts.
    const games = page.locator(".games-pane .game-file");
    const count = await games.count();
    assert.equal(await page.locator("#games .classic-tag").textContent(), String(count));
    assert.equal(await page.locator('a[href="#games"] .classic-collection-count').textContent(), String(count));
    const skyDuet = games.filter({ hasText: "Sky Duet" });
    assert.equal(await skyDuet.locator(".game-demo video").count(), 1);
    assert.equal(await skyDuet.locator(".game-downloads a").count(), 4);
    const danmaku = games.filter({ hasText: "弾幕遊戯" });
    assert.equal(await danmaku.locator("video, .game-downloads").count(), 0);

    // Open in place after soft navigation, retaining a shareable deep link.
    const gameLink = danmaku.locator('a[data-float-open="arcade"]');
    const gameUrl = await gameLink.evaluate(link => link.href);
    assert.equal(gameUrl, new URL("?open=arcade", base).href);
    await gameLink.click();
    await page.locator("#float-arcade #site-arcade .vn-danmaku-view:not([hidden])").waitFor();
    assert.equal(page.url(), new URL("gallery/", base).href);
    await page.locator("#float-arcade [data-float-close]").click();
    await page.locator("#float-arcade").waitFor({ state: "hidden" });
    assert(await gameLink.evaluate(link => link === document.activeElement));

    // The desktop icon (double click) and the Start menu open the apps too.
    await page.locator('.classic-desktop [data-float-open="weather"]').dblclick();
    await weather.waitFor();
    await weather.locator("[data-float-close]").click();
    await page.locator(".classic-start summary").click();
    await page.locator('.classic-start__links [data-float-open="arcade"]').click();
    await page.locator("#float-arcade").waitFor();
    assert(page.url().endsWith("/gallery/"));
    await page.close();

    // The retired Playground page sends old links home, opening the arcade.
    const old = await browser.newPage({ viewport: { width: 1280, height: 800 } });
    await old.goto(new URL("playground/?open=danmaku", base).href);
    await old.waitForURL(base);
    await old.locator("#float-arcade #site-arcade .vn-danmaku-view:not([hidden])").waitFor();
    await old.close();

    // Phones: a window fills the screen, without maximize or dragging.
    const phone = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    await phone.goto(new URL("?open=weather", base).href);
    const sheet = phone.locator("#float-weather");
    await sheet.waitFor();
    await phone.waitForTimeout(400);
    const phoneBox = await sheet.boundingBox();
    assert(phoneBox.x <= 1 && phoneBox.y <= 1 && phoneBox.width >= 389, JSON.stringify(phoneBox));
    assert(!(await sheet.locator("[data-float-maximize]").isVisible()));
    assert.equal(await phone.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
    await phone.goto(new URL("gallery/", base).href);
    await phone.locator('.games-pane .game-file a[data-float-open="arcade"]').tap();
    await phone.locator("#float-arcade #site-arcade .vn-danmaku-view:not([hidden])").waitFor();
    assert.equal(phone.url(), new URL("gallery/", base).href);
    await phone.close();

    assert.deepEqual(errors, []);
    console.log("App windows passed: lazy arcade, entry points, drag, maximize, front window, soft navigation, close/focus, Playground redirect and phones.");
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
