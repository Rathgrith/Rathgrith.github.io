// Shared dock geometry, a stable picture and compatibility with old saved lens choices.
const assert = require("node:assert/strict");
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || "playwright");
const captureRenderer = require("./helpers/companion-renderer.cjs");
const checkSceneChoices = require("./helpers/scene-choices.cjs");
const base = process.env.PREVIEW_URL || "http://127.0.0.1:4100/";

function pose(widget) {
  const app = window.cameraTestApp, rig = app.stage.children[0];
  const room = widget.querySelector(".vn-room");
  return [rig.x, rig.y, rig.scale.x, rig.scale.y, app.screen.width, app.screen.height,
    room.offsetLeft, room.offsetTop, room.offsetWidth, room.offsetHeight];
}

async function checkView(page, path) {
  const docked = path !== "playground/";
  await page.goto(new URL(path, base).href, { waitUntil: "domcontentloaded" });
  const widget = page.locator("#live2d-widget");
  await widget.scrollIntoViewIfNeeded();
  await widget.locator("[data-lens-engaged]").waitFor();
  await page.evaluate(() => document.fonts.ready);
  await page.waitForFunction(() => window.cameraTestApp?.stage.children[0] &&
    document.querySelector("#live2d-widget").dataset.dialogueState === "ready");
  assert.equal(await widget.locator(".pg-lens-deck, [data-vn-lens-toggle], [data-lens-dial]").count(), 0);
  assert.equal(await widget.locator(".pg-viewfinder-grid, .pg-scene-mount").count(), 0, "the stage carries no guide overlay");
  const plate = await widget.locator(".vn-room-aperture").evaluate(el => getComputedStyle(el).backgroundImage);
  assert.match(plate, /-f2\.webp/, "Old manual settings cannot leave the face defocused");
  if (docked) {
    assert(await widget.locator("[data-vn-home-radio]").isVisible());
    assert(await widget.locator(".vn-bgm").isHidden());
  }
  const before = await widget.evaluate(pose);
  assert.equal(before[0], before[4] / 2);
  await widget.locator('[data-vn-open="topics"]').click();
  await widget.locator('[data-vn-topic-start="branch:daily"]').click();
  await widget.locator(".vn-scene-choices button").first().waitFor();
  await checkSceneChoices(widget);
  assert.deepEqual(await widget.evaluate(pose), before, "Replies preserve camera and room framing");
  const metrics = await widget.evaluate(w => {
    const frame = w.querySelector(".vn-scene-frame"), menu = frame.querySelector(".vn-scene-choices");
    const lines = Array.from(menu.querySelectorAll("button"), button => {
      const range = document.createRange();
      range.selectNodeContents(button);
      return Math.round(range.getBoundingClientRect().height / parseFloat(getComputedStyle(button).lineHeight));
    });
    return {
      overflow: w.querySelector(".vn-main-view").scrollHeight - w.querySelector(".vn-main-view").clientHeight,
      size: [w.offsetWidth, frame.offsetWidth, frame.offsetHeight, menu.offsetWidth],
      shade: getComputedStyle(frame, "::before").content,
      shadow: getComputedStyle(menu).boxShadow,
      lines,
    };
  });
  assert.equal(metrics.shade, "none");
  assert.equal(metrics.shadow, "none");
  if (docked) {
    assert(metrics.overflow <= 1, "The folded dock needs no inner scroll");
    assert.deepEqual(metrics.lines, [1, 1, 1]);
    assert.equal(metrics.size[1] - metrics.size[3], 8, "Replies use the full dock minus equal gutters");
  }
  return metrics.size;
}

(async () => {
  const browser = await chromium.launch({ channel: "chrome" });
  require("./helpers/docked-stage.cjs")(browser);
  try {
    for (const [width, height] of [[1440, 900], [1366, 768], [390, 844], [320, 740]]) {
      const touch = width < 500;
      const page = await browser.newPage({ viewport: { width, height }, isMobile: touch, hasTouch: touch, reducedMotion: "reduce" });
      await captureRenderer(page);
      await page.addInitScript(() => localStorage.setItem("site-companion-v1", JSON.stringify({
        speed: 0, foldIdleReplies: false, lensFocusMode: "manual", lensFocusPlane: "far", lensFNumber: 5.6,
      })));
      const home = await checkView(page, "");
      assert.deepEqual(await checkView(page, "gallery/"), home, "Gallery and home share one compact layout");
      await checkView(page, "playground/");
      console.log("PASS shared dock, full replies, fixed f/2 and unshaded scene", width);
      await page.close();
    }
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
