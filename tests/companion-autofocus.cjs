// Step the real dialogue camera and render a frozen Cubism pose on its normal shader.
const assert = require("node:assert/strict");
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || "playwright");
const captureRenderer = require("./helpers/companion-renderer.cjs");
const base = process.env.PREVIEW_URL || "http://127.0.0.1:4100/";

const measureLens = require("./helpers/lens-pass.cjs");

function freezeRig() {
  const app = cameraTestApp, rig = app.stage.children[0];
  app.stop();
  rig.autoUpdate = false;
  rig.deltaTime = 0;
  const framing = () => [rig.x, rig.y, rig.scale.x, rig.scale.y, rig.rotation];
  const step = frames => {
    for (let i = 0; i < frames; i++) app.ticker.update(app.ticker.lastTime + 50);
    return framing();
  };
  window.afRig = { step, framing };
  return framing();
}

(async () => {
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    await captureRenderer(page);
    await page.route("**/companion-camera.js*", async route => {
      const response = await route.fetch();
      await route.fulfill({ response, body: await response.text() + `
        const originalCamera = CompanionCamera.create;
        CompanionCamera.create = (...args) => (window.afCamera = originalCamera(...args));` });
    });
    await page.goto(new URL("playground/", base).href, { waitUntil: "domcontentloaded" });
    const widget = page.locator("#live2d-widget");
    const focus = widget.locator("[data-vn-focus-dial]");
    await widget.locator(".companion-stage[data-camera-active]").waitFor();
    await page.waitForFunction(() => window.cameraTestApp?.stage.filters?.[0]?.uniforms.uLensRadius > 0);
    assert.equal(await widget.getAttribute("data-lens-f-number"), "2");
    assert.equal(await focus.inputValue(), "0");
    await page.waitForFunction(() => {
      const widget = document.querySelector("#live2d-widget");
      return widget.dataset.dialogueState === "ready" && widget.dataset.live2dResting === "true";
    });
    await widget.locator('[data-camera-shot="neutral"]').waitFor();
    const baseline = await page.evaluate(freezeRig);
    for (const line of [{ effect: "question" }, { effect: "idea" }, { expressionMotionId: "02" },
      { expressionMotionId: "06" }, { expressionMotionId: "08" }, {}]) {
      const pose = await page.evaluate(line => {
        afCamera.line(line);
        return afRig.step(6);
      }, line);
      assert.deepEqual(pose, baseline, "Ordinary expressions keep the same shot");
    }

    for (const [effect, peak] of [["blush", 1.04], ["surprise", .97]]) {
      const shots = await page.evaluate(effect => {
        afCamera.line({ effect });
        const start = afRig.framing();
        const early = afRig.step(5);
        // A quick advance during the accent must not restart or cut it off.
        afCamera.line({ effect: "question" });
        return [start, early, afRig.step(14)];
      }, effect);
      const [start, early, middle] = shots;
      assert.deepEqual(start, baseline);
      assert.equal(middle[0], baseline[0]);
      assert.equal(middle[4], baseline[4]);
      assert(Math.abs(middle[2] / baseline[2] - peak) < .001, JSON.stringify(shots));
      assert((early[2] - start[2]) / (middle[2] - start[2]) > 0 &&
        (early[2] - start[2]) / (middle[2] - start[2]) < .25, "The movement eases in");
      const pixels = await page.evaluate(measureLens);
      assert(pixels.faceDistance < 1.15 && pixels.largestFocusChange <= 1 && pixels.changedBody > 0,
        "The face stays sharp at f/2 while the costume softens: " + JSON.stringify(pixels));
      await page.evaluate(() => cameraTestApp.stop());
      assert.deepEqual(await page.evaluate(() => afRig.step(21)), baseline, "The accent returns to the original frame");
    }

    await widget.locator("[data-vn-lens-toggle]").click();
    await focus.press("ArrowRight");
    assert.equal(await widget.getAttribute("data-lens-focus-mode"), "manual");
    assert.deepEqual(await page.evaluate(() => afRig.framing()), baseline);
    await focus.press("Home");
    assert.deepEqual(await page.evaluate(() => afRig.framing()), baseline);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await widget.locator(".companion-stage:not([data-camera-active])").waitFor();
    const reduced = await page.evaluate(() => {
      afCamera.line({ effect: "surprise" });
      return afRig.step(19);
    });
    assert.deepEqual(reduced, baseline, "Reduced motion skips expression zoom");
    console.log("PASS stable ordinary dialogue, sharp face, two bounded zooms, manual focus and reduced motion");
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
