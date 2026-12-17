/* The static portrait remains the active link while its layered avatar loads. */
const assert = require("node:assert/strict");
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || "playwright");
const base = process.env.PREVIEW_URL || "http://127.0.0.1:4100/";

// Compare the neck, eye whites and temple shadow with the portrait crop.
// Sample away from moving edges and allow for resampling.
async function checkPortraitColors(canvas, character) {
  const samples = {
    alice: [[365, 645], [355, 405], [558, 350]],
    marisa: [[362, 604], [336, 415], [520, 314]],
    patchouli: [[410, 622], [320, 386], [559, 347], [237, 298]],
  };
  const colors = await canvas.evaluate(async (canvas, points) => {
    const image = canvas.closest(".author__avatar-media").querySelector("img.author__avatar-image");
    await image.decode();
    SiteAvatarL2D.setGaze(0, 0);
    const reference = document.createElement("canvas").getContext("2d");
    reference.canvas.width = reference.canvas.height = canvas.width;
    reference.drawImage(image, 0, 0, canvas.width, canvas.height);
    function sample(ctx, zoom, [x, y]) {
      const pos = n => Math.round(canvas.width * (0.5 + (n / 800 - 0.5) * zoom)) - 2;
      const pixels = ctx.getImageData(pos(x), pos(y), 5, 5).data;
      const rgb = [0, 0, 0];
      for (let i = 0; i < pixels.length; i += 4) {
        for (let c = 0; c < 3; c++) rgb[c] += pixels[i + c] / 25;
      }
      return rgb.map(Math.round);
    }
    return points.map(point => ({
      original: sample(reference, 1, point),
      animated: sample(canvas.getContext("2d"), 1.045, point),
    }));
  }, samples[character]);
  colors.forEach(({ original, animated }, i) => {
    const region = ["neck shadow", "left sclera", "right sclera", "left temple"][i];
    assert(animated.every((v, c) => Math.abs(v - original[c]) < 25),
      `${character} ${region} changed from ${original} to ${animated}`);
  });
}

// A translucent foreground over black should stay the same shade through
// every moving strip. A gap is darker and an overlap is brighter.
async function checkHairSeams(browser) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  // The synthetic rectangle has no individual strands to split or trim.
  await page.route("**/avatar-l2d/alice/rig.json*", async route => {
    const rig = await (await route.fetch()).json();
    delete rig.faceMasks;
    await route.fulfill({ json: rig });
  });
  await page.route("**/avatar-l2d/alice/*.webp*", route => {
    const image = new URL(route.request().url()).pathname.split("/").pop();
    const fill = image === "bg.webp" ? "black" : image === "hair-front.webp" ? "#ffffff80" : "none";
    return route.fulfill({
      contentType: "image/svg+xml",
      body: `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="640"><rect width="640" height="640" fill="${fill}"/></svg>`,
    });
  });
  await page.goto(base + "gallery/");
  await page.waitForFunction(() => window.SiteAvatarL2D?.getState()?.ready);
  const samples = await page.locator("canvas.author__avatar-l2d").evaluate(async canvas => {
    SiteAvatarL2D.toggleFX();
    const ctx = canvas.getContext("2d");
    const results = [];
    for (const x of [-1, 0, 1]) {
      SiteAvatarL2D.setGaze(x, 0.5);
      await new Promise(requestAnimationFrame);
      const margin = Math.round(canvas.width * 0.32);
      const size = Math.round(canvas.width * 0.25);
      const pixels = ctx.getImageData(margin, margin, size, size).data;
      let min = 255, max = 0;
      for (let i = 0; i < pixels.length; i += 4) {
        min = Math.min(min, pixels[i]);
        max = Math.max(max, pixels[i]);
      }
      results.push({ x, min, max });
    }
    SiteAvatarL2D.toggleFX();
    return results;
  });
  for (const s of samples) assert(s.min >= 127 && s.max <= 129, JSON.stringify(s));
  await page.close();
}

// Freeze the head and drive the springs separately. A duplicate painted on
// the face can hide a moving tip even when the layer itself deforms correctly.
async function checkHairMotion(browser) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await page.route("**/avatar-l2d.js*", async route => {
    const response = await route.fetch();
    const body = (await response.text()).replace("scope.SiteAvatarL2D = {",
      "scope.avatarForTest = () => activeInstance; scope.SiteAvatarL2D = {");
    await route.fulfill({ response, body });
  });
  await page.goto(base + "gallery/");
  const regions = {
    alice: {
      side: [[165, 310, 224, 365], [220, 465, 268, 490], [278, 457, 341, 484], [265, 530, 369, 572]],
      fixed: [[588, 353, 641, 437]], fringe: [[320, 260, 374, 372]],
    },
    marisa: { fixed: [[349, 220, 394, 265]], fringe: [[366, 338, 455, 402]] },
    patchouli: { side: [[210, 218, 228, 268], [585, 170, 625, 257]], fringe: [[283, 238, 369, 326]] },
  };
  for (const [id, areas] of Object.entries(regions)) {
    if (id !== "alice") await page.locator(`[data-classic-character="${id}"]`).click();
    await page.waitForFunction(id => window.avatarForTest?.()?.loaded?.id === id, id);
    const motion = await page.evaluate(areas => {
      const avatar = avatarForTest();
      avatar._resetPose();
      avatar.time = 0;
      avatar.fxEnabled = false;
      const size = avatar.canvas.width = avatar.canvas.height = 640;
      function frame(front, side) {
        avatar.hairFrontSway.v = front;
        avatar.hairLeftSway.v = avatar.hairRightSway.v = side;
        avatar.render();
        return avatar.ctx.getImageData(0, 0, size, size).data;
      }
      const together = frame(22, 22);
      const fringe = frame(-22, 22);
      const sides = frame(22, -22);
      function difference(rect, other) {
        const [x, y, right, bottom] = rect.map(v => Math.round(size * (0.5 + (v / 800 - 0.5) * 1.045)));
        let total = 0;
        for (let row = y; row < bottom; row++) {
          for (let col = x; col < right; col++) {
            const i = (row * size + col) * 4;
            total += Math.abs(together[i] - other[i]);
          }
        }
        return total / ((right - x) * (bottom - y));
      }
      return Object.entries(areas).flatMap(([kind, rects]) => rects.map(rect => ({
        kind, rect, front: difference(rect, fringe), side: difference(rect, sides),
      })));
    }, areas);
    for (const { kind, rect, front, side } of motion) {
      const label = `${id} ${kind} at ${rect}, fringe delta ${front}, side delta ${side}`;
      assert(kind === "fringe" ? front > 5 : front < 1, label);
      assert(kind === "side" ? side > 1 : side < 1, label);
    }
  }
  await page.close();
}

(async () => {
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" });
    const layers = [], errors = [];
    page.on("pageerror", error => errors.push(error.message));
    page.on("request", request => {
      const path = new URL(request.url()).pathname;
      if (path.includes("/avatar-l2d/")) layers.push(path);
    });
    const canvas = page.locator("canvas.author__avatar-l2d");
    const portrait = page.locator(".author__avatar-link:visible");
    const state = () => page.evaluate(() => SiteAvatarL2D.getState());
    const ready = async character => {
      await page.waitForFunction(id => {
        const avatar = SiteAvatarL2D.getState();
        return avatar?.ready && avatar.character === id;
      }, character);
      assert.equal(await canvas.count(), 1);
      assert(await canvas.isVisible());
      assert.equal(await portrait.getAttribute("data-avatar-character"), character);
      assert.equal((await state()).activeExpression, "neutral");
    };

    await page.goto(base);
    await page.locator("#home-loading-screen").waitFor({ state: "hidden" });
    await portrait.locator("img").evaluate(image => image.decode());
    assert(await canvas.isHidden());
    assert.deepEqual(layers, [], "Reduced motion loads only the static portrait");
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await ready("alice");
    await checkPortraitColors(canvas, "alice");
    await page.evaluate(() => {
      SiteAvatarL2D.setGaze(0.75, -0.4);
      SiteAvatarL2D.setExpression("wink", true);
    });
    await page.waitForFunction(() => {
      const { gaze, eyeOpen } = SiteAvatarL2D.getState();
      return gaze.x > 0.5 && gaze.y < -0.2 && eyeOpen.l < 0.1 && eyeOpen.r > 0.9;
    });

    // Delay the second rig deterministically, without relying on network timing.
    let release;
    const gate = new Promise(resolve => { release = resolve; });
    const marisa = /\/avatar-l2d\/marisa\/rig\.json(?:\?|$)/;
    await page.route(marisa, async route => { await gate; await route.continue(); });
    try {
      const started = page.waitForRequest(marisa);
      await page.locator('[data-classic-character="marisa"]').click();
      await started;
      await portrait.locator("img").evaluate(image => image.decode());
      assert.equal(await portrait.getAttribute("data-avatar-character"), "marisa");
      assert.equal((await state()).ready, false);
      assert(await canvas.isHidden(), "Alice must not cover Marisa's link while the rig loads");
    } finally {
      release();
    }
    await ready("marisa");
    await checkPortraitColors(canvas, "marisa");
    await page.locator('[data-classic-character="patchouli"]').click();
    await ready("patchouli");
    await checkPortraitColors(canvas, "patchouli");
    await portrait.click();
    const preview = page.locator("#media-preview");
    await preview.locator("img").evaluate(image => image.decode());
    assert.equal(await preview.locator("img").getAttribute("src"), new URL("images/avatars/patchouli-portrait.png", base).href);
    await preview.locator("[data-preview-close]").click();

    const documentStart = await page.evaluate(() => performance.timeOrigin);
    await page.locator('[data-classic-page="gallery"]').click();
    await page.locator("#gallery").waitFor();
    await ready("patchouli");
    assert.equal(await page.evaluate(() => performance.timeOrigin), documentStart);
    assert.deepEqual(layers.filter(path => /\/(?:eyelash-overlay|mouth-(?!closed)[^/]+)\.webp$/.test(path)), []);
    assert.deepEqual(errors, []);
    await checkHairSeams(browser);
    await checkHairMotion(browser);
    console.log("PASS: layered avatars, portrait colors, seamless hair, independent locks, reduced motion, gaze and wink, slow switching, portrait preview and soft navigation");
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exit(1); });
