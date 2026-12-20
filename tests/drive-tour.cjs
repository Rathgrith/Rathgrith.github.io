// Exercise the built tour using only the browser's storage, controls and Gamepad API.
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || "playwright");
const assert = require("node:assert/strict");
const url = new URL("drive/", process.env.PREVIEW_URL || "http://127.0.0.1:4100/");

(async () => {
  const browser = await chromium.launch({ channel: "chrome", headless: true });
  try {
    const p = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    p.setDefaultTimeout(10000);
    const errors = [];
    p.on("pageerror", e => errors.push(e.message));
    await p.route(/^https?:/, r => new URL(r.request().url()).origin === url.origin ? r.continue() : r.abort());
    await p.addInitScript(() => {
      if (!localStorage.getItem("afterglow-drive-v1") && !localStorage.getItem("afterglow-journey-v2")) {
        const image = document.createElement("canvas");
        image.width = image.height = 12;
        localStorage.setItem("afterglow-drive-v1", JSON.stringify({
          travelled: 12345.67, charm: 2,
          frames: [{ src: image.toDataURL("image/jpeg"), caption: "Old bay photograph" }]
        }));
      }
      window.padButtons = Array.from({ length: 17 }, () => ({ value: 0, pressed: false }));
      const pad = { index: 0, mapping: "standard", connected: true, axes: [0,0,0,0], buttons: window.padButtons };
      Object.defineProperty(navigator, "getGamepads", { value: () => [pad] });
    });
    const saved = () => p.evaluate(() => JSON.parse(localStorage.getItem("afterglow-journey-v2")));
    const read = (selector, hasText) => p.locator(selector).filter({ hasText }).waitFor();
    const menu = id => p.locator("header [data-do=" + id + "]").click();
    const resume = () => p.locator("#resume").click();
    const button = (index, value) => p.evaluate(async ([i,v]) => {
      window.padButtons[i] = { value: v, pressed: v > .5 };
      // Allow the game to sample both edges, independent of frame rate.
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    }, [index, value]);

    await p.goto(url.href);
    await read("#trip", "D1");
    await menu("album");
    const photos = p.locator("#album a[download] img");
    assert.equal(await photos.getAttribute("alt"), "Old bay photograph");
    const legacy = await saved();
    assert.equal(legacy.version, 2);
    assert.equal(legacy.travelled, 12345.67);
    assert.equal(legacy.tripStart, legacy.travelled);
    assert.equal(legacy.charm, 2);
    // The first v2 autosave happens before any new album has been written.
    await p.reload();
    await read("#trip", "D1");
    await menu("album");
    assert.equal(await photos.getAttribute("alt"), "Old bay photograph");
    await resume();

    await menu("settings");
    await read("#pad-state", "Connected");
    await p.locator("#reducedMotion").check();
    await resume();
    await menu("world");
    await p.locator("#trafficMode").selectOption("empty");
    await p.locator("#drives button").filter({ hasText: "Last light" }).click();
    await read("#place", "Sakura Bay");
    await button(7, 0); // Re-arm after the atlas has released input.
    await button(7, .85);
    await read("#trip", /D\d · [2-9]\d km\/h/);
    await button(9, 1);
    await p.locator("#pause").waitFor();
    const paused = await saved();
    assert(paused.distance > 0 && paused.travelled > legacy.travelled);
    await button(7, 0);
    await button(9, 0);
    assert(await p.locator("#pause").isVisible());
    // The pause view captures the current road at its native width. A print
    // must not move the car, collect a stamp or use up one of the album slots.
    const print=await p.locator("#panorama").evaluate(c=>c.toDataURL());
    assert.match(print,/^data:image\/png;base64,/);
    const [download]=await Promise.all([
      p.waitForEvent("download"),p.locator("#save-panorama").click()
    ]);
    assert.match(download.suggestedFilename(),/^Afterglow-Sakura-Bay-\d+m\.png$/);
    const bytes=require("node:fs").readFileSync(await download.path());
    assert.equal(bytes.readUInt32BE(16),1050);
    assert.equal(bytes.readUInt32BE(20),252);
    assert.deepEqual(bytes,Buffer.from(print.split(",")[1],"base64"));
    assert.deepEqual(await saved(),paused);
    await button(9, 1);
    await p.locator("#panel").waitFor({ state: "hidden" });
    await button(9, 0);
    await button(7, 1);

    // Actually approach the wheel. The visit itself awards a stamp, the
    // subsequent photo upgrades that stamp and keeps the older snapshot.
    await p.locator("#status").filter({ hasText: /Sunset Wheel.*Stamp collected/ }).waitFor({ timeout: 35000 });
    await button(7, 0);
    assert.equal((await saved()).book.ferris.photo, false);
    await button(3, 1);
    await button(3, 0);
    await read("#status", /Saved.*Sunset Wheel/);
    await menu("journal");
    await read("#stamp-count", /1 .*seen.*1 photographed/);
    await p.locator('#stamps [data-place="bay"].stamped .star').waitFor();
    const before = await saved();
    assert.equal(before.book.ferris.photo, true);
    assert(before.distance > paused.distance && before.distance < 335);

    await p.reload();
    await read("#trip", (before.distance / 1000).toFixed(1) + " km · D1 · 0 km/h");
    await p.locator('#key[aria-pressed="false"]').waitFor();
    await menu("world");
    const after = await saved();
    assert.equal(after.distance, before.distance);
    assert.equal(after.travelled, before.travelled);
    assert.equal(after.tripStart, legacy.tripStart);
    assert.equal(after.charm, 2);
    assert.equal(after.scenicIndex, 0);
    await read("#road-length", Math.ceil(640 - before.distance) + " m");
    for (const [key,value] of Object.entries({ skyMode:"dusk", seasonMode:"spring", weatherMode:"clear", warMode:"peace", trafficMode:"empty" })) {
      assert.equal(await p.locator("#" + key).inputValue(), value);
    }
    await resume();
    await menu("settings");
    assert(await p.locator("#reducedMotion").isChecked());
    await resume();
    await menu("album");
    assert.equal(await photos.count(), 2);
    assert.match(await photos.first().getAttribute("alt"), /Sunset Wheel/);
    assert.equal(await photos.last().getAttribute("alt"), "Old bay photograph");
    assert.deepEqual(await photos.evaluateAll(imgs => Promise.all(imgs.map(async img => {
      await img.decode(); return img.naturalWidth;
    }))), [1050, 12]);
    await resume();

    await menu("journal");
    await p.locator('#stamps [data-place="bay"] .star').waitFor();
    await p.locator('#stamps [data-place="pass"]').click();
    await read("#place", "Kiri Pass");
    await p.reload();
    await read("#place", "Kiri Pass");
    await menu("world");
    assert.equal(await p.locator("#destination").inputValue(), "pass");
    assert.equal((await saved()).travelled, before.travelled);
    assert.deepEqual(errors, []);
    console.log("Drive tour passed: legacy album, gamepad, atlas, stamps, photos and parked resume.");
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
