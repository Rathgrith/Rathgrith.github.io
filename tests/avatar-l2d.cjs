/* The static portrait remains the active link while its layered avatar loads. */
const assert = require("node:assert/strict");
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || "playwright");
const base = process.env.PREVIEW_URL || "http://127.0.0.1:4100/";

// The animated eyes use the original layered colors. Compare the remaining
// shadows to the static portrait and allow for resampling.
async function checkPortraitColors(canvas, character) {
  // Only the eye whites use fixed RGB values from the neutral animation.
  const samples = {
    alice: [
      ["neck shadow", 365, 645], ["left sclera", 355, 405, [208, 197, 196]],
      ["right sclera", 558, 350, [180, 178, 186]], ["right fringe shadow", 527, 192],
      ["right fringe", 554, 158], ["curl shadow", 353, 565], ["collar", 341, 659],
    ],
    marisa: [
      ["neck shadow", 362, 604], ["left sclera", 336, 415, [235, 216, 199]],
      ["right sclera", 520, 314, [240, 221, 201]], ["hat brim", 521, 105],
      ["left eyelid", 336, 361],
    ],
    patchouli: [
      ["neck shadow", 410, 622], ["left sclera", 320, 386, [251, 231, 222]],
      ["right sclera", 565, 334, [250, 231, 222]], ["left temple", 237, 298],
      ["cap lace", 495, 130], ["right lock", 615, 352], ["hair gap", 544, 646],
    ],
  }[character];
  const colors = await canvas.evaluate(async (canvas, points) => {
    const image = canvas.closest(".author__avatar-media").querySelector("img.author__avatar-image");
    await image.decode();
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
    // A drifting snow crystal can otherwise land on the sampled pixels.
    const enabled = SiteAvatarL2D.getState().fxEnabled;
    if (enabled) SiteAvatarL2D.toggleFX();
    try {
      SiteAvatarL2D.setGaze(0, 0);
      return points.map(point => ({
        original: sample(reference, 1, point),
        animated: sample(canvas.getContext("2d"), 1.045, point),
      }));
    } finally {
      if (enabled) SiteAvatarL2D.toggleFX();
    }
  }, samples.map(([, x, y]) => [x, y]));
  colors.forEach(({ original, animated }, i) => {
    const [region, , , eye] = samples[i];
    const expected = eye || original;
    assert(animated.every((v, c) => Math.abs(v - expected[c]) < (eye ? 12 : 25)),
      `${character} ${region} changed from ${expected} to ${animated}`);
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

// Freeze the head and drive individual springs separately. Check the pixels
// on the finished canvas, since a static patch can hide a working mesh.
async function checkLayerMotion(browser) {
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
      left: [[165, 310, 224, 365], [220, 465, 268, 490], [278, 457, 341, 484], [265, 530, 369, 572]],
      right: [[588, 353, 641, 437]], fixed: [[427, 462, 459, 489]], fringe: [[320, 260, 374, 372]],
    },
    marisa: { fixed: [[349, 220, 394, 265]], fringe: [[366, 338, 455, 402]] },
    patchouli: {
      left: [[210, 218, 228, 268]], right: [[585, 170, 625, 257]],
      fringe: [[283, 238, 369, 326]], fixed: [[441, 645, 477, 680]],
    },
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
      function frame(front, left, right) {
        avatar.hairFrontSway.v = front;
        avatar.hairLeftSway.v = left;
        avatar.hairRightSway.v = right;
        avatar.render();
        return avatar.ctx.getImageData(0, 0, size, size).data;
      }
      const together = frame(22, 22, 22);
      const fringe = frame(-22, 22, 22);
      const left = frame(22, -22, 22);
      const right = frame(22, 22, -22);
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
        kind, rect, front: difference(rect, fringe), left: difference(rect, left), right: difference(rect, right),
      })));
    }, areas);
    for (const { kind, rect, front, left, right } of motion) {
      const label = `${id} ${kind} at ${rect}, fringe delta ${front}, left delta ${left}, right delta ${right}`;
      assert(kind === "fringe" ? front > 5 : front < 1, label);
      assert(kind === "left" ? left > 1 : left < 1, label);
      assert(kind === "right" ? right > 1 : right < 1, label);
    }
    if (id === "alice") await checkAliceHairEdges(page);
    await checkEyeMotion(page, id);
    await checkPortraitGestures(page, id);
    await checkAtmosphere(page, id);
  }
  await page.close();
}

// The square portrait cuts through solid hair. Render without the background
// to catch gaps at the crop, including the thin seam above the headband.
async function checkAliceHairEdges(page) {
  const edges = await page.evaluate(() => {
    const a = Object.create(avatarForTest());
    const { images } = a.loaded;
    const layers = { ...images.layers, bg: { img: document.createElement("canvas") } };
    a.loaded = { ...a.loaded, images: { ...images, layers } };
    a.canvas = document.createElement("canvas");
    a.ctx = a.canvas.getContext("2d");
    const result = [];
    for (const size of [200, 640]) {
      a.canvas.width = a.canvas.height = size;
      for (const dir of [1, -1]) {
        a._resetPose();
        a.time = dir > 0 ? 1.67 : 6.25;
        a.setGaze(dir, -dir);
        a.hairLeftSway.v = dir * 22;
        if (dir > 0) a.exprWeights.happy = 1;
        else a.patBounce.v = 2;
        a.ctx.clearRect(0, 0, size, size);
        a.render();
        // Stop before the natural openings between the curled tips.
        for (const [w, h] of [[0.04, 0.75], [0.55, 0.05]]) {
          const pixels = a.ctx.getImageData(0, 0, size * w, size * h).data;
          let minAlpha = 255;
          for (let i = 3; i < pixels.length; i += 4) minAlpha = Math.min(minAlpha, pixels[i]);
          result.push({ size, dir, w, h, minAlpha });
        }
      }
    }
    return result;
  });
  for (const edge of edges) assert(edge.minAlpha >= 245, `Alice hair gap: ${JSON.stringify(edge)}`);
}

async function checkEyeMotion(page, id) {
  const samples = await page.evaluate(id => {
    const a = avatarForTest();
    a._resetPose();
    a.time = 0;
    a.fxEnabled = false;
    a.canvas.width = a.canvas.height = 800;
    const transform = a._getHeadTransform;
    const pose = transform.call(a);
    a._getHeadTransform = () => ({ ...pose, headTx: 0, headTy: 0, headRot: 0, scaleX: 1, scaleY: 1 });
    function frame(blink, surprise, gaze) {
      a.blinkVal = blink;
      a.exprWeights.surprised = surprise;
      a.setGaze(gaze, 0);
      a.render();
    }
    function pixels(x, y, width, height) {
      const pos = n => Math.round(400 + (n - 400) * 1.045);
      return a.ctx.getImageData(pos(x), pos(y), width, height).data;
    }
    function light(data) {
      let total = 0;
      for (let i = 0; i < data.length; i += 4) total += data[i] + data[i + 1] + data[i + 2];
      return total * 4 / (3 * data.length);
    }
    // Track the center of the visible violet pixels, including during surprise.
    function irisX(x, y, w, h) {
      const data = pixels(x, y, w, h);
      let sum = 0, count = 0;
      for (let i = 0; i < data.length; i += 4) {
        const red = data[i], green = data[i + 1], blue = data[i + 2];
        if (red > 65 && blue - red > 6 && blue - green > 27) {
          sum += (i / 4) % w;
          count++;
        }
      }
      return sum / count;
    }
    try {
      if (id === "alice") {
        function glint(x, y, w, h) {
          const data = pixels(x, y, w, h);
          let peak = 0, best = 0;
          for (let i = 0; i < data.length; i += 4) {
            const sum = data[i] + data[i + 1] + data[i + 2];
            if (sum > peak) { peak = sum; best = i; }
          }
          return { x: (best / 4) % w, red: data[best], blue: data[best + 2] };
        }
        function warmth(data) {
          let sum = 0;
          for (let i = 0; i < data.length; i += 4) sum += data[i] - data[i + 1];
          return sum * 4 / data.length;
        }
        const eyes = [-1, 0, 1].map(x => {
          frame(0, 0, x);
          return [glint(317, 394, 40, 22), glint(541, 330, 26, 23)];
        });
        // Both the white and its mask must reach the edge under the lashes.
        // The iris can hide missing pixels when the gaze is centered.
        const coverage = ["eye_sclera_left", "eye_mask_left"].flatMap(key => {
          const layer = a.loaded.images.layers[key];
          const ctx = document.createElement("canvas").getContext("2d");
          ctx.canvas.width = ctx.canvas.height = 800;
          ctx.drawImage(layer.img, layer.x, layer.y, layer.w, layer.h);
          return [[277, 411], [282, 407], [360, 387]].map(([x, y]) => {
            const rgba = ctx.getImageData(x, y, 4, 4).data;
            return rgba.filter((_, i) => i % 4 === 3).reduce((sum, v) => sum + v, 0) / 16;
          });
        });
        frame(0, 0, 0);
        return { eyes, coverage, cheek: warmth(pixels(341, 475, 8, 20)), lid: warmth(pixels(271, 439, 17, 12)) };
      }
      if (id === "marisa") {
        const lash = [0, 0.95, 1].map(v => {
          frame(0, v, 0);
          return light(pixels(290, 458, 7, 7));
        });
        const cheek = [0, 0.5, 1].map(v => {
          frame(v, 0, 0);
          return light(pixels(452, 233, 91, 130));
        });
        return { lash, cheek };
      }
      const gaze = [0, 1].map(weight => [-1, 0, 1].map(x => {
        frame(0, weight, x);
        return [irisX(229, 369, 119, 40), irisX(484, 320, 96, 49)];
      }));
      // Both closed expressions should reveal the light skin under the right eyebrow.
      const lid = ["blink", "happy"].map(expr => [0, 0.5, 1].map(weight => {
        a.exprWeights.happy = expr === "happy" ? weight : 0;
        frame(expr === "blink" ? weight : 0, 0, 0);
        return light(pixels(525, 291, 17, 15));
      }));
      return { gaze, lid };
    } finally {
      a._getHeadTransform = transform;
    }
  }, id);
  if (id === "alice") {
    assert(samples.coverage.every(value => value > 245), `Alice's left sclera has gaps: ${samples.coverage}`);
    // The original has warm reflections, a coral cheek rim and a softer pink lid.
    for (const eye of [0, 1]) {
      const glints = samples.eyes.map(pair => pair[eye]);
      assert(glints.every(({ red, blue }) => red > 210 && red - blue > 6 && red - blue < 32),
        `Alice's glint lost its warm tint: ${JSON.stringify(glints)}`);
      assert(glints[0].x < glints[1].x && glints[1].x < glints[2].x, "Glints should follow both eyes");
    }
    assert(Math.abs(samples.cheek - 59) < 8 && Math.abs(samples.lid - 43) < 8,
      `Alice's reflected light changed: cheek ${samples.cheek}, lid ${samples.lid}`);
  } else if (id === "marisa") {
    const { lash, cheek: [open, half, closed] } = samples;
    assert(Math.max(...lash) < 140 && Math.max(...lash) - Math.min(...lash) < 15,
      `Lower lashes changed during surprise: ${lash}`);
    assert(closed - open > 20 && Math.abs(half - (open + closed) / 2) < 5,
      `Uneven right eyelid fade: ${open}, ${half}, ${closed}`);
  } else {
    // Original iris centers within each sample rectangle, looking left, ahead and right.
    const [neutral, surprised] = samples.gaze;
    const centers = [[34, 39], [45, 46], [57, 54]];
    const wide = [[29, 33], [47, 46], [70, 64]];
    for (const eye of [0, 1]) {
      assert(neutral.every((pair, i) => Math.abs(pair[eye] - centers[i][eye]) < 2),
        `Patchouli gaze range changed: ${neutral}`);
      assert(surprised.every((pair, i) => Math.abs(pair[eye] - wide[i][eye]) < 2),
        `Patchouli's surprised eyes should follow the pointer: ${surprised}`);
    }
    for (const [open, half, closed] of samples.lid) {
      assert(Math.abs(open - 150) < 6 && Math.abs(closed - 216) < 6 &&
        Math.abs(half - (open + closed) / 2) < 5,
        `Patchouli's right eyelid shadow should fade out smoothly: ${open}, ${half}, ${closed}`);
    }
  }
}

async function checkPortraitGestures(page, id) {
  const result = await page.evaluate(() => {
    const a = Object.create(avatarForTest());
    a._resetPose();
    a.canvas = document.createElement("canvas");
    a.canvas.width = a.canvas.height = 800;
    a.ctx = a.canvas.getContext("2d");
    const pose = { ...a._getHeadTransform(), headTx: 0, headTy: 0, headRot: 0, scaleX: 1, scaleY: 1 };
    a._getHeadTransform = () => pose;
    const { eyes, zones } = a.loaded.rig;
    const rect = a.media.getBoundingClientRect();
    const pos = n => 0.5 + (n / 800 - 0.5) * 1.045;
    function move(x, y) {
      a.lastLocalT = performance.now() - 16;
      a._handlePointer(rect.left + rect.width * pos(x), rect.top + rect.height * pos(y));
    }
    function face() {
      a.render();
      function pixels(x, y, w, h) {
        return a.ctx.getImageData(Math.round(800 * pos(x)), Math.round(800 * pos(y)), w, h).data;
      }
      const { x, y, w, h } = zones.mouth;
      return [eyes.left, eyes.right].map(({ center: [cx, cy] }) => pixels(cx - 25, cy - 16, 50, 32))
        .concat([pixels(x, y, w, h)]);
    }
    function delta(frame, other) {
      return frame.map((part, i) => part.reduce((sum, v, j) => sum + Math.abs(v - other[i][j]), 0) / part.length);
    }
    a.fxEnabled = false;
    // A single quick sweep winks only once we know it's not a pat.
    const ornament = zones.headband || zones.hat || zones.moon;
    const ox = ornament.x + ornament.w / 2;
    move(ox - 50, 100);
    move(ox, 100);
    const flick = [a.tempExpr];
    a.step(0.016, performance.now() + 180);
    flick.push(a.tempExpr);
    a._resetPose();
    a.blinkVal = 1;
    const blink = face();
    a.blinkVal = 0;
    for (const x of [240, 540, 240, 540]) move(x, 120);
    const gesture = a.tempExpr;
    a.exprWeights.happy = 1;
    const pat = face();
    a.setExpression("happy", true);
    const smile = face();

    a._resetPose();
    a.fxEnabled = true;
    a.fx.clear();
    function shine(dt) {
      a.fx.update(dt, 0, 0, 0, null);
      a.ctx.clearRect(0, 0, 800, 800);
      a.fx.drawGestures(a.ctx, pose);
      return a.ctx.getImageData(164, 491, 54, 54).data.some(v => v > 0);
    }
    move(90, 520);
    move(190, 520);
    const sway = [a.hairLeftSway.vel, a.hairRightSway.vel];
    const glint = [shine(0.1), shine(0.5)];
    move(90, 520);
    move(190, 520);
    a.toggleFX();
    glint.push(shine(0.1));
    return { gesture, flick, blink: delta(pat, blink), smile: delta(pat, smile), sway, glint };
  });
  assert.equal(result.gesture, "happy", id);
  assert.deepEqual(result.flick, [null, "wink"], `${id} ornamental flick should wait for the stroke to finish`);
  for (const eye of [0, 1]) {
    const { blink, smile } = result;
    assert(id === "marisa" ? smile[eye] < 1 && blink[eye] > 4 : blink[eye] < 1 && smile[eye] > 4,
      `${id} pat eyelids: blink difference ${blink}, smile difference ${smile}`);
  }
  assert(result.smile[2] < 1, `${id} changed the smile during a pat`);
  assert(result.sway[0] > 0 && result.sway[1] === 0, `${id} brushed the wrong lock`);
  assert.deepEqual(result.glint, [true, false, false], `${id} hair glints should expire and respect toggleFX`);
}

async function checkAtmosphere(page, id) {
  const sample = await page.evaluate(() => {
    const a = avatarForTest(), fx = a.fx;
    const ctx = document.createElement("canvas").getContext("2d");
    const mouth = a._getMouthPose();
    // Measure both depths separately. Foreground particles use paths,
    // while each breath wisp uses two soft, offset images.
    let images = 0, paths = 0;
    ctx.drawImage = () => { images++; };
    ctx.fill = () => { paths++; };
    fx.clear();
    fx.drawBack(ctx, 0, 0, 0);
    const back = images;
    images = 0;
    fx.drawFront(ctx, 0);
    const front = paths;
    const mist = [30, 60].map(fps => {
      const layers = [];
      if (fx.spawnBreath) fx.spawnBreath(1);
      for (let i = 1; i <= 3 * fps; i++) {
        fx.update(1 / fps, i / fps, 0, 0, mouth);
        if (i === 0.6 * fps || i === 3 * fps) {
          images = 0;
          fx.drawFront(ctx, i / fps);
          layers.push(images);
        }
      }
      return layers;
    });
    return { back, front, mist };
  });
  assert.deepEqual([sample.back, sample.front], [22, 16], `${id} ambient particle counts`);
  for (const layers of sample.mist) {
    assert.deepEqual(layers, id === "alice" ? [14, 0] : [0, 0], `${id} breath should form and dissipate`);
  }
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
    // Both sides use the same distance scale, even near the viewport edge.
    const box = await page.locator(".author__avatar-media:visible").boundingBox();
    const cx = box.x + box.width * (278 + 528) / 1600;
    const span = Math.min(290, Math.max(125, box.width * 0.94));
    for (const x of [8, page.viewportSize().width - 8]) {
      await page.mouse.move(x, box.y + box.height * 0.45);
      const expected = Math.tanh((x - cx) / span);
      await page.waitForFunction(async target => {
        for (let frame = 0; frame < 5; frame++) {
          await new Promise(requestAnimationFrame);
          if (Math.abs(SiteAvatarL2D.getState().gaze.x - target) > 0.035) return false;
        }
        return true;
      }, expected);
    }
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
    await checkLayerMotion(browser);
    console.log("PASS: layered avatars, portrait colors, hair edges, independent locks, sclera coverage, eyelid fades, lower lashes, binocular gaze, pat expressions, brush effects, reduced motion, wink, slow switching, portrait preview and soft navigation");
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exit(1); });
