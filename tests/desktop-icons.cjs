/* The shortcut rail can reorder without launching a page. When minimized the
   same icons have a separate, persistent layout across the desktop. */
const assert = require("node:assert/strict");
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || "playwright");
const base = process.env.PREVIEW_URL || "http://127.0.0.1:4100/";

async function move(page, icon, point) {
  const start = await icon.boundingBox();
  await page.mouse.move(start.x + start.width / 2, start.y + 17);
  await page.mouse.down();
  await page.mouse.move(point.x + start.width / 2, point.y + 17, { steps: 8 });
  await page.mouse.up();
}

(async () => {
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" });
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    await page.goto(base);
    const items = page.locator(".classic-desktop__icon");
    const home = items.first(), gallery = items.nth(2);
    const minimize = page.locator("[data-window-minimize]");
    const first = await home.boundingBox(), third = await gallery.boundingBox();
    await move(page, gallery, first);
    assert.equal(page.url(), base);
    assert.equal((await gallery.boundingBox()).y, first.y);
    assert.equal((await home.boundingBox()).y, third.y);
    await gallery.focus();
    await page.keyboard.press("ArrowDown");
    assert(await items.nth(1).evaluate(icon => document.activeElement === icon),
      "Arrow navigation follows the reordered shortcut strip");
    await minimize.click();
    const area = page.locator(".classic-desktop.is-icon-desktop");
    await area.waitFor();
    const destination = { x: 1200, y: 705 };
    await move(page, gallery, destination);
    const moved = await gallery.boundingBox();
    assert(Math.abs(moved.x - destination.x) <= 1 && Math.abs(moved.y - destination.y) <= 1);
    assert.equal(page.url(), base);
    assert.equal(await gallery.getAttribute("aria-selected"), "true");
    await page.mouse.down();
    await page.mouse.move(710, 430, { steps: 6 });
    await page.keyboard.press("Escape");
    await page.mouse.up();
    assert.deepEqual(await gallery.boundingBox(), moved, "Escape cancels the drag");
    assert.equal(page.url(), base);
    await page.reload();
    assert.equal((await gallery.boundingBox()).y, first.y);
    await minimize.click();
    await area.waitFor();
    assert.deepEqual(await gallery.boundingBox(), moved, "The complete desktop position persists");
    await page.evaluate(() => SiteDesktopIcons.align());
    assert.notDeepEqual(await gallery.boundingBox(), moved);
    const aligned = await gallery.boundingBox();
    await page.evaluate(() => SiteDesktopIcons.align());
    assert.deepEqual(await gallery.boundingBox(), aligned, "Alignment is idempotent");
    await page.setViewportSize({ width: 1024, height: 425 });
    // Resizing the viewport returns before the browser delivers its resize event.
    await page.waitForFunction(() => Array.from(document.querySelectorAll(".classic-desktop__icon")).every(icon =>
      icon.getBoundingClientRect().right <= innerWidth), null, { timeout: 3000 });
    const tray = await page.locator(".classic-taskbar").boundingBox();
    const bounds = await items.evaluateAll(list => list.map(item => item.getBoundingClientRect().toJSON()));
    for (const box of bounds) {
      assert(box.left >= 0 && box.right <= 1024 && box.top >= 0 && box.bottom <= tray.y + 1);
      assert(!bounds.some(other => box !== other && box.left < other.right && box.right > other.left &&
        box.top < other.bottom && box.bottom > other.top), "Icons never overlap");
    }
    await page.evaluate(() => SiteDesktopIcons.arrange());
    assert.equal(await page.evaluate(() => SiteDesktopIcons.hasLayout()), false);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.locator("[data-window-task]").click();
    assert.deepEqual(await home.boundingBox(), first, "Reset restores the original shortcut order");
    await gallery.click();
    assert.equal(page.url(), base, "Single-click selects");
    await gallery.dblclick();
    await page.waitForURL(new URL("gallery/", base).href);
    await page.setViewportSize({ width: 390, height: 844 });
    assert(await page.locator(".classic-desktop").isHidden());
    assert.deepEqual(errors, []);
    console.log("PASS desktop icons: reorder, drag, persistence, alignment, short screens, reset, launch");
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
