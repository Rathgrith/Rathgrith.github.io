// Run against a built site. Exercise the visible controls without script hooks.
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || "playwright");
const assert = require("node:assert/strict");
const url = new URL("drive/", process.env.PREVIEW_URL || "http://127.0.0.1:4100/");

(async () => {
  const browser = await chromium.launch({ channel: "chrome", headless: true });
  const errors = [];
  async function open(options) {
    const p = await browser.newPage(options);
    p.setDefaultTimeout(10000);
    p.on("pageerror", e => errors.push(e.message));
    await p.route(/^https?:/, route => {
      if (new URL(route.request().url()).origin === url.origin) return route.continue();
      errors.push("Unexpected external request " + route.request().url());
      return route.abort();
    });
    await p.goto(url.href);
    await p.locator("#trip").filter({ hasText: "D1" }).waitFor();
    await p.evaluate(() => document.fonts.ready);
    return p;
  }
  try {
    const p = await open({ viewport: { width: 1440, height: 900 } });
    const read = (selector, hasText) => p.locator(selector).filter({ hasText }).waitFor();
    const key = name => p.keyboard.press(name);
    const r = await p.locator("#road").boundingBox();
    const move = (x, y) => p.mouse.move(r.x + (x + 35) * r.width / 1050, r.y + y * r.height / 450);
    const gate = gear => p.locator('#gate [aria-pressed=true][data-gear="' + gear + '"]').waitFor();

    // The stripe on top of the steering wheel rotates away and returns on release.
    const stripe = centered => p.waitForFunction(expected => {
      const rgb = document.querySelector("#road").getContext("2d").getImageData(677, 241, 1, 1).data;
      return (rgb[0] > 2 * rgb[1]) === expected;
    }, centered);
    await stripe(true);
    await move(642, 241); await p.mouse.down(); await move(741, 279); await stripe(false);
    await p.mouse.up(); await stripe(true);

    // Cancelling or changing controls mid-drag must discard the preview.
    await move(339,410); await p.mouse.down(); await move(328,435); await gate(2);
    await key("Escape");await p.mouse.up();await read("#trip","D1");
    assert(await p.locator("#gate").isHidden());
    await move(339,410);await p.mouse.down();await move(328,435);await gate(2);
    await key("3");await p.mouse.up();await read("#trip","M3");
    await key("1");await read("#trip","M1");

    // A single captured drag down the left column, then through the neutral slot.
    await move(339, 410); await p.mouse.down(); await gate(1);
    await move(328, 435); await gate(2);
    await move(339, 410); await gate(1);
    await move(328, 435); await gate(2); await p.mouse.up();
    await read("#trip", "M2");
    await p.mouse.down(); await gate(2);
    await move(334, 422); await gate(0);
    await move(356, 422); await gate(0);
    await move(361, 410); await gate(3); await p.mouse.up();
    await read("#trip", "M3");
    await p.mouse.down(); await gate(3);
    await move(351, 435); await gate(4); await p.mouse.up();
    await read("#trip", "M4");
    await p.mouse.down(); await gate(4);
    await move(356, 422); await gate(0);
    await move(378, 422); await gate(0);
    await move(383, 410); await gate(5); await p.mouse.up();
    await read("#trip", "M5");
    await p.mouse.down(); await gate(5);
    await move(374, 435); await gate(-1); await p.mouse.up();
    await read("#trip", "MR");
    await key("n"); await read("#trip", "MN");
    await key("1"); await read("#trip", "M1");
    await key("r"); await read("#status", "Night Tape");
    await key("r"); await read("#status", "Radio off");
    // Actual pixels on the slanted console, far fascia and mirror cord.
    const tap = async (x, y, expected) => {
      await move(x, y);
      await p.mouse.down(); await p.mouse.up();
      if (expected) await read("#status", expected);
    };
    await tap(362, 288, "Night Tape");
    await tap(362, 288, "Radio off");
    await tap(462, 339, "Heating");
    await tap(489, 335, "Wipers");
    await tap(319, 71, "Glare reduced");
    await tap(322, 40, "Day setting");
    await tap(335, 105, /star/i);
    await key("5");
    await read("#trip", "M5");
    await tap(362, 338, "A/C");
    await key("1");
    await tap(393, 338, "Fan");
    await tap(418, 253, "Hazards");
    await tap(179, 341);
    await p.locator("#world").waitFor();
    await p.locator("#resume").click();
    await p.locator("header [data-do=screen]").click();
    await p.locator("#leave-screen").click();
    await p.locator("header").waitFor();

    await p.keyboard.down("w");
    await p.keyboard.down("ArrowUp");await p.keyboard.up("ArrowUp");
    await read("#trip", /M1 · [1-9]\d* km\/h/);
    await p.keyboard.up("w");
    await key("c");
    await p.locator('[data-do="cruise"][aria-pressed=true]').waitFor();
    await read("#trip", /D\d · [1-9]\d+ km\/h/);
    await key("Escape"); await p.locator("#pause").waitFor();
    const parked = await p.locator("#trip").innerText();
    await key("n");
    assert.equal(await p.locator("#trip").innerText(), parked);
    await p.locator("#resume").click();
    await p.keyboard.down("s");
    await p.locator('[data-do="cruise"][aria-pressed=false]').waitFor();
    await p.keyboard.up("s");

    await p.locator("header [data-do=world]").click();
    for (const [id, choice] of Object.entries({
      destination: "dunes", skyMode: "night", seasonMode: "winter", weatherMode: "snow", warMode: "war"
    })) await p.locator("#" + id).selectOption(choice);
    await p.locator("#resume").click();
    await read("#place", "Amber Dunes");
    await read("#status", /Winter.*Snow.*Wartime/);
    await key("p"); await read("#status", "Saved");
    await p.reload();
    await p.locator("header [data-do=album]").click();
    const photo = p.locator("#album a[download] img");
    assert.match(await photo.getAttribute("alt"), /Amber Dunes.*Winter/);
    assert.equal(await photo.evaluate(async img => { await img.decode(); return img.naturalWidth; }), 1050);
    await p.close();

    const phone = await open({ viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true });
    assert(await phone.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    for (const [width, height] of [[667,375], [740,521], [1024,600], [1366,768]]) {
      await phone.setViewportSize({width,height});
      assert(await phone.evaluate(() => {
        const pedals = document.querySelector("#touch").getBoundingClientRect();
        const controls = document.querySelector("nav").getBoundingClientRect();
        return pedals.height > 0 && pedals.bottom <= innerHeight && controls.bottom <= innerHeight &&
          document.documentElement.scrollHeight <= innerHeight + 1;
      }), "Driving controls fit the touch viewport at " + width + "x" + height);
    }
    await phone.setViewportSize({width:375,height:812});
    await phone.evaluate(() => Object.defineProperty(document.querySelector("#sim"), "requestFullscreen", { value: undefined }));
    await phone.locator("header [data-do=screen]").tap();
    await phone.locator("#leave-screen").tap();
    await phone.locator("#shift").tap();
    await phone.locator('#gate [data-gear="2"]').tap();
    await phone.locator("#trip").filter({ hasText: "M2" }).waitFor();
    await phone.locator("[data-hold=gas]").tap();
    await phone.locator("#key[aria-pressed=true]").waitFor();
    await phone.setViewportSize({width:844,height:390});
    await phone.locator("header [data-do=pause]").tap();
    await phone.locator("#pause-cruise").tap();
    await phone.locator('[data-do="cruise"][aria-pressed=true]').waitFor({state:"attached"});
    await phone.locator("header [data-do=screen]").tap();
    await phone.locator("#in-car-menu").tap();
    await phone.locator('[data-do="resumePhoto"]').tap();
    await phone.locator("#in-car-menu").tap();
    await phone.locator('#pause [data-do=album]').tap();
    await phone.locator("#album a[download] img").waitFor();
    assert.deepEqual(errors, []);
    console.log("Drive browser passed: manual drag, keys, cruise, pause, world, album and touch.");
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
