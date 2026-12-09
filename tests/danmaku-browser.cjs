/* The 弾幕遊戯 window end to end, plus its #site-radio entry and the old Playground link. */
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || "playwright");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const out =
  process.env.QA_OUTPUT || require("node:os").tmpdir() + "/danmaku-qa";
const base = process.env.PREVIEW_URL || "http://127.0.0.1:4100/";
// The arcade lives in the 弾幕遊戯 float window on every page.
const { openArcade, ARCADE_VIEW } = require("./helpers/open-arcade.cjs");
fs.mkdirSync(out, { recursive: true });
(async () => {
  const browser = await chromium.launch({
    channel: "chrome",
    headless: true,
    args: ["--disable-gpu"],
  });
  try {
    const page = await browser.newPage({
        viewport: { width: 1440, height: 1000 },
      }),
      errors = [],
      bad = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("response", (r) => {
      if (r.url().startsWith(base) && r.status() >= 400) bad.push(r.url());
    });
    await page.route("**/danmaku/engine.js*", async (route) => {
      const response = await route.fetch();
      await route.fulfill({
        response,
        body:
          (await response.text()) +
          "\nconst createForQA = DanmakuEngine.create; DanmakuEngine.create = function(...args) { return window.gameForQA = createForQA(...args); };",
      });
    });
    await openArcade(page, base);
    assert(await page.locator("[data-danmaku-lobby]").isVisible());
    assert.equal(
      await page.locator("#float-arcade [data-float-titlebar] h2").textContent(),
      "弾幕遊戯"
    );
    await page
      .locator("#float-arcade")
      .screenshot({ path: out + "/lobby.png" });
    const pairs = [
      ["alice", "marisa"],
      ["marisa", "patchouli"],
      ["patchouli", "alice"],
    ];
    for (const [player, enemy] of pairs) {
      await page.locator(`[data-danmaku-player="${player}"]`).click();
      await page.locator(`[data-danmaku-challenge="${enemy}"]`).click();
      await page.waitForFunction(() => gameForQA.state.phase === "playing");
      await page.evaluate(() => {
        gameForQA.state.countdown = 0;
        gameForQA.state.player.invulnerable = 999;
      });
      const x = await page.evaluate(() => gameForQA.state.player.x);
      await page.keyboard.down("ArrowLeft");
      await page.waitForTimeout(200);
      await page.keyboard.up("ArrowLeft");
      assert((await page.evaluate(() => gameForQA.state.player.x)) < x - 10);
      await page.evaluate(() => {
        gameForQA.state.time = 55;
        for (let i = 0; i < 180; i++) gameForQA.step(1 / 60);
      });
      await page.waitForTimeout(180);
      assert(
        Number(await page.locator("[data-danmaku-score]").textContent()) > 50
      );
      const pixels = await page
        .locator("[data-danmaku-canvas]")
        .evaluate((c) => {
          const a = c
            .getContext("2d")
            .getImageData(0, 0, c.width, c.height).data;
          let light = 0;
          for (let i = 0; i < a.length; i += 4)
            if (a[i] + a[i + 1] + a[i + 2] > 430) light++;
          return light;
        });
      assert(pixels > 600, "Real sprites and bullets must render");
      await page
        .locator("#float-arcade")
        .screenshot({ path: out + `/${player}-vs-${enemy}.png` });
      await page.keyboard.press("x");
      assert.equal(await page.evaluate(() => gameForQA.state.bombs), 1);
      await page.waitForTimeout(350);
      assert.equal(await page.evaluate(() => gameForQA.state.spell.id), player);
      assert(await page.locator("[data-danmaku-bomb]").isDisabled());
      await page
        .locator("#float-arcade")
        .screenshot({ path: out + `/${player}-spell.png` });
      await page.keyboard.press("p");
      const t = await page.evaluate(() => gameForQA.state.time);
      await page.waitForTimeout(150);
      assert.equal(await page.evaluate(() => gameForQA.state.time), t);
      await page.locator("[data-danmaku-resume]").click();
      assert((await page.evaluate(() => gameForQA.state.countdown)) > 0);
      // A final hit must enter the score screen and save exactly this matchup.
      await page.evaluate(() => {
        const s = gameForQA.state;
        s.countdown = 0;
        s.spell = null;
        s.lives = 1;
        s.player.invulnerable = 0;
        s.bullets.push({
          x: s.player.x,
          y: s.player.y,
          vx: 0,
          vy: 0,
          radius: 3,
          shape: "orb",
          color: "#fff",
        });
      });
      await page.waitForFunction(
        () =>
          document.querySelector("#site-arcade").dataset.danmakuState ===
          "over"
      );
      assert(await page.locator("[data-danmaku-retry]").isVisible());
      assert(
        (await page.evaluate(
          (key) =>
            JSON.parse(localStorage.getItem("site-danmaku-records-v3"))[key],
          player + ":" + enemy
        )) > 50
      );
      await page.locator("[data-danmaku-retry]").click();
      assert.equal(await page.evaluate(() => gameForQA.state.lives), 3);
      await page.keyboard.press("p");
      await page.locator("[data-danmaku-menu]").click();
    }
    // Auto records stay separate even after manual takeover; pickups update the HUD.
    await page.locator('[data-danmaku-player="alice"]').click();
    const manualBest = await page.evaluate(
      () =>
        JSON.parse(localStorage.getItem("site-danmaku-records-v3"))[
          "alice:marisa"
        ]
    );
    await page.locator(".danmaku-lobby [data-danmaku-auto]").click();
    await page.locator('[data-danmaku-challenge="marisa"]').click();
    assert(await page.evaluate(() => gameForQA.state.auto));
    await page.evaluate(() => {
      const s = gameForQA.state;
      s.countdown = 0;
      s.items.push({ type: "power", x: 170, y: 295, vx: 0, vy: 0, age: 0 });
    });
    await page.waitForFunction(() => gameForQA.state.pickups.power > 0);
    await page.evaluate(() => {
      const s = gameForQA.state;
      for (const type of ["life", "clear"])
        s.items.push({
          type,
          x: s.player.x,
          y: s.player.y,
          vx: 0,
          vy: 0,
          age: 0,
        });
    });
    await page.waitForFunction(() => gameForQA.state.pickups.clear > 0);
    await page.waitForFunction(
      () =>
        document.querySelector("[data-danmaku-power]").textContent ===
          "2/" + DanmakuEngine.maxPower &&
        document.querySelector("[data-danmaku-lives]").textContent === "4" &&
        document.querySelector("[data-danmaku-bombs]").textContent === "3"
    );
    assert.equal(
      await page.locator("[data-danmaku-record-mode]").textContent(),
      "自動記録"
    );
    await page.keyboard.press("p");
    const pausedItems = await page.evaluate(() =>
      JSON.stringify(gameForQA.state.items)
    );
    await page.waitForTimeout(120);
    assert.equal(
      await page.evaluate(() => JSON.stringify(gameForQA.state.items)),
      pausedItems
    );
    await page.locator("[data-danmaku-resume]").click();
    await page.keyboard.press("ArrowLeft");
    assert.equal(await page.evaluate(() => gameForQA.state.auto), false);
    assert.equal(await page.evaluate(() => gameForQA.state.assisted), true);
    await page.keyboard.press("t");
    assert.equal(await page.evaluate(() => gameForQA.state.auto), true);
    await page.locator(".danmaku-controls [data-danmaku-auto]").click();
    assert.equal(await page.evaluate(() => gameForQA.state.auto), false);
    await page.evaluate((best) => {
      const s = gameForQA.state;
      s.countdown = 0;
      s.spell = null;
      s.items = [];
      s.lives = 1;
      s.player.invulnerable = 0;
      s.score = best + 5000;
      s.bullets.push({
        x: s.player.x,
        y: s.player.y,
        vx: 0,
        vy: 0,
        radius: 3,
        shape: "orb",
        color: "#fff",
      });
    }, manualBest);
    await page.waitForFunction(() => gameForQA.state.phase === "over");
    const autoRecords = await page.evaluate(() =>
      JSON.parse(localStorage.getItem("site-danmaku-records-v3"))
    );
    assert.equal(autoRecords["alice:marisa"], manualBest);
    assert(autoRecords["alice:marisa:auto"] >= manualBest + 5000);
    await page.locator("[data-danmaku-menu]").click();
    await page.locator('[data-danmaku-challenge="patchouli"]').click();
    // Grabbing the arcade window's title bar (to drag it) pauses the battle.
    await page.locator("#float-arcade [data-float-titlebar] h2").click();
    assert.equal(await page.evaluate(() => gameForQA.state.phase), "paused");
    assert(await page.locator("[data-danmaku-resume]").isVisible());
    await page.locator("[data-danmaku-resume]").click();
    // Resizing pauses the battle; the paused arena must fit every width.
    for (const width of [320, 375, 600, 999, 1000, 1280, 1920]) {
      await page.setViewportSize({ width, height: 900 });
      await page.waitForTimeout(180);
      // The game lays out from the window body, which may scroll vertically.
      await page.locator("[data-danmaku-controls]").scrollIntoViewIfNeeded();
      const g = await page.evaluate(() => {
        const rect = (s) => document.querySelector(s).getBoundingClientRect(),
          body = document.querySelector("#float-arcade [data-float-body]"),
          w = body.getBoundingClientRect(),
          win = rect("#float-arcade"),
          c = rect("[data-danmaku-canvas]"),
          ctrl = rect("[data-danmaku-controls]");
        return {
          overflow:
            document.documentElement.scrollWidth > innerWidth ||
            body.scrollWidth > body.clientWidth + 1 ||
            win.left < -1 ||
            win.right > innerWidth + 1,
          inside:
            c.left >= w.left &&
            c.right <= w.right &&
            ctrl.bottom <= w.bottom + 1,
          ratio: c.width / c.height,
          height: c.height,
          hud:
            document.querySelector(".danmaku-hud").scrollWidth <=
            document.querySelector(".danmaku-hud").clientWidth,
        };
      });
      assert(
        !g.overflow &&
          g.inside &&
          g.hud &&
          Math.abs(g.ratio - 2 / 3) < 0.01 &&
          g.height > 240,
        JSON.stringify({ width, ...g })
      );
      if (width === 375)
        await page
          .locator("#float-arcade")
          .screenshot({ path: out + "/mobile-paused.png" });
    }
    await page.setViewportSize({ width: 600, height: 360 });
    await page.waitForTimeout(180);
    // Short landscape: the arcade window fills the screen and the arcade fits
    // its body without scrolling.
    const landscape = await page.evaluate(() => {
      const view = document.querySelector(".vn-danmaku-view").getBoundingClientRect(),
        body = document.querySelector("#float-arcade [data-float-body]"),
        b = body.getBoundingClientRect(),
        win = document.querySelector("#float-arcade").getBoundingClientRect();
      return {
        view: [view.top, view.bottom],
        body: [b.top, b.bottom, body.scrollHeight, body.clientHeight],
        win: [win.left, win.top, win.width, win.height],
        // Full screen spans the layout viewport (the root's stable scrollbar
        // gutter, when classic scrollbars show, stays outside it).
        page: [innerWidth - 16, innerHeight],
      };
    });
    assert(
      landscape.view[0] >= landscape.body[0] - 1 &&
        landscape.view[1] <= landscape.body[1] + 1 &&
        landscape.body[2] <= landscape.body[3] + 1 &&
        landscape.win[0] <= 1 && landscape.win[1] <= 1 &&
        landscape.win[2] >= landscape.page[0] - 1 &&
        Math.abs(landscape.win[3] - landscape.page[1]) <= 1,
      "short landscape arcade fills the screen and fits its window: " +
        JSON.stringify(landscape)
    );
    // 閉じる closes the window and returns the radio to the page.
    await page.locator("[data-danmaku-exit]").click();
    await page.locator("#float-arcade").waitFor({ state: "hidden" });
    assert.equal(await page.evaluate(() => SiteFloatWindow.isOpen("arcade")), false);
    assert.equal(
      await page.locator("#site-arcade").getAttribute("data-danmaku-state"),
      "closed"
    );
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.waitForTimeout(180);
    // A fresh visit keeps the saved records.
    await openArcade(page, base);
    await page.locator('[data-danmaku-player="alice"]').click();
    assert(
      Number(
        (
          await page.locator('[data-danmaku-record="marisa"]').textContent()
        ).replace(/\D/g, "")
      ) > 50
    );
    assert.deepEqual(errors, []);
    assert.deepEqual(bad, []);
    await page.close();
    // The #site-radio dock opens the arcade window in place, without navigating.
    const home = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
    home.on("pageerror", (e) => errors.push(e.message));
    await home.goto(base);
    assert.equal(await home.locator("#live2d-widget").count(), 0);
    assert.equal(await home.locator("#float-arcade:not([hidden])").count(), 0);
    const homeUrl = home.url();
    await home.locator('#site-radio [data-float-open="arcade"]').click();
    await home.locator(ARCADE_VIEW).waitFor({ state: "visible" });
    await home.locator("[data-danmaku-lobby]").waitFor({ state: "visible" });
    assert.equal(home.url(), homeUrl);
    // The window's own close button also closes the arcade; reopening shows the lobby.
    await home.locator("#float-arcade [data-float-close]").click();
    await home.locator("#float-arcade").waitFor({ state: "hidden" });
    await home.locator('#site-radio [data-float-open="arcade"]').click();
    await home.locator("[data-danmaku-lobby]").waitFor({ state: "visible" });
    // A former Playground link lands on the homepage with the arcade open.
    await home.goto(new URL("playground/?open=danmaku", base).href);
    await home.waitForURL((url) => url.pathname === "/" && url.search === "");
    await home.locator(ARCADE_VIEW).waitFor({ state: "visible" });
    await home.locator("[data-danmaku-lobby]").waitFor({ state: "visible" });
    await home.close();
    // The game works with blocked model CDN and localStorage, including real touch input.
    const mobile = await browser.newPage({
      viewport: { width: 375, height: 812 },
      isMobile: true,
      hasTouch: true,
      reducedMotion: "reduce",
    });
    mobile.on("pageerror", (e) => errors.push(e.message));
    await mobile.addInitScript(() =>
      Object.defineProperty(window, "localStorage", {
        get() {
          throw new DOMException("blocked", "SecurityError");
        },
      })
    );
    await mobile.route("**/live2dcubismcore.min.js", (r) => r.abort());
    await mobile.route("**/danmaku/engine.js*", async (route) => {
      const response = await route.fetch();
      await route.fulfill({
        response,
        body:
          (await response.text()) +
          "\nconst touchCreate = DanmakuEngine.create; DanmakuEngine.create = function(...args) { return window.touchGame = touchCreate(...args); };",
      });
    });
    // The arcade window opens full screen even when storage is blocked.
    await openArcade(mobile, base);
    assert(
      await mobile.locator("#float-arcade").evaluate((w) => {
        const r = w.getBoundingClientRect();
        return r.left <= 1 && r.width >= innerWidth - 16;
      }),
      "phones show the arcade window full screen"
    );
    await mobile.locator('[data-danmaku-player="marisa"]').click();
    await mobile.locator('[data-danmaku-challenge="alice"]').click();
    await mobile.waitForFunction(() => touchGame.state.countdown <= 0);
    const box = await mobile.locator("[data-danmaku-canvas]").boundingBox();
    const cdp = await mobile.context().newCDPSession(mobile);
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchStart",
      touchPoints: [
        { x: box.x + box.width * 0.5, y: box.y + box.height * 0.8 },
      ],
    });
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: [
        { x: box.x + box.width * 0.75, y: box.y + box.height * 0.7 },
      ],
    });
    await mobile.waitForTimeout(300);
    const moved = await mobile.evaluate(() => ({
      x: touchGame.state.player.x,
      y: touchGame.state.player.y,
    }));
    assert(
      moved.x > 160 && moved.y < 290,
      "A real touch drag moves the pilot without teleporting to the initial contact"
    );
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchEnd",
      touchPoints: [],
    });
    await mobile.waitForTimeout(1500);
    assert(
      Number(await mobile.locator("[data-danmaku-score]").textContent()) > 0
    );
    await mobile.locator("[data-danmaku-bomb]").click();
    assert.equal(await mobile.evaluate(() => touchGame.state.bombs), 1);
    assert.equal(await mobile.evaluate(() => touchGame.state.phase), "playing");
    assert(
      await mobile
        .locator("[data-danmaku-canvas]")
        .evaluate((el) => el === document.activeElement)
    );
    await mobile
      .locator("#float-arcade")
      .screenshot({ path: out + "/mobile-touch.png" });
    await mobile.locator("[data-danmaku-pause]").click();
    assert(await mobile.locator("[data-danmaku-resume]").isVisible());
    assert.deepEqual(errors, []);
    console.log(
      "PASS: radio dock opens the arcade window, old Playground link redirects, three live matchups, pickups/HUD, auto/keyboard takeover, separate records, keyboard/touch, pause/retry/results, fresh visit, title-bar pause, window close, seven widths, short landscape, blocked storage/CDN"
    );
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
