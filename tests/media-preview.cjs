/* Same-page portraits/PDFs in a free Win98 window: lazy loading, dragging,
   dismissal, an unmoved page and soft navigation. */
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || "playwright");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const base = process.env.PREVIEW_URL || "http://127.0.0.1:4100/";
const out = process.env.QA_OUTPUT || "/tmp/media-preview-qa";
fs.mkdirSync(out, { recursive: true });

(async () => {
  const browser = await chromium.launch({ channel: "chrome", headless: true });
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
    const requests = [], errors = [];
    page.on("request", (request) => requests.push(request.url()));
    page.on("pageerror", (error) => errors.push(error.message));
    await page.goto(base);
    await page.locator(".author__avatar-link:visible img").waitFor();
    await page.locator("#home-loading-screen").waitFor({ state: "hidden" });
    const dialog = page.locator("#media-preview");
    const close = dialog.locator("[data-preview-close]");
    const pdfs = () => requests.filter((url) => /\.pdf(?:[?#]|$)/.test(url));
    assert.equal(pdfs().length, 0, "PDFs stay unloaded before a click");
    assert(!requests.some((url) => /avatars\/.+-portrait\.png/.test(url)), "Full portraits stay unloaded");

    for (const character of ["alice", "marisa", "patchouli"]) {
      await page.locator(`[data-classic-character="${character}"]`).click();
      const portrait = page.locator(`.author__avatar-link[data-avatar-character="${character}"]`);
      const avatarBefore = await portrait.boundingBox();
      await portrait.focus();
      await page.keyboard.press("Enter");
      await dialog.waitFor({ state: "visible" });
      assert.deepEqual(await portrait.boundingBox(), avatarBefore, "Opening the window leaves the portrait in place");
      assert.notEqual(await page.evaluate(() => getComputedStyle(document.documentElement).overflowY), "hidden", "The page keeps scrolling");
      await dialog.locator("img").evaluate((image) => image.decode());
      assert.equal(page.url(), base);
      assert.equal(page.context().pages().length, 1);
      assert.equal(await dialog.locator("img").getAttribute("src"), new URL(`images/avatars/${character}-portrait.png`, base).href);
      assert.equal(await dialog.locator("img").evaluate((image) => getComputedStyle(image).objectFit), "contain");
      // A free window: its title bar drags it across the desktop (once its zoom-in ends).
      await dialog.evaluate((el) => Promise.all(el.getAnimations({ subtree: true }).map((a) => a.finished)));
      const start = await dialog.boundingBox();
      const bar = await dialog.locator("[data-preview-titlebar]").boundingBox();
      // The character switch's view transition must end before the bar takes the pointer.
      await page.waitForFunction(([x, y]) => !!document.elementFromPoint(x, y)?.closest("[data-preview-titlebar]"), [bar.x + 60, bar.y + bar.height / 2]);
      await page.mouse.move(bar.x + 60, bar.y + bar.height / 2);
      await page.mouse.down();
      await page.mouse.move(bar.x + 180, bar.y + bar.height / 2 + 50, { steps: 5 });
      await page.mouse.up();
      const moved = await dialog.boundingBox();
      assert(Math.abs(moved.x - start.x - 120) < 2 && Math.abs(moved.y - start.y - 50) < 2, "The title bar drags the window");
      await dialog.screenshot({ path: `${out}/${character}-portrait.png` });
      await close.focus();
      await page.keyboard.press("Escape");
      await dialog.waitFor({ state: "hidden" });
      assert(await portrait.evaluate((link) => link === document.activeElement));
      assert.equal(await dialog.locator("img").count(), 0);
    }

    const cv = page.locator('.classic-tab[data-media-preview="pdf"]');
    const before = page.url();
    const cvResponse = page.waitForResponse((response) => response.url() === new URL("assets/resume.pdf", base).href);
    await cv.click();
    assert.equal((await cvResponse).status(), 200);
    await dialog.locator("iframe").waitFor();
    assert.equal(page.url(), before);
    assert.equal(await dialog.locator("iframe").getAttribute("title"), "CV PDF");
    assert((await dialog.locator("iframe").getAttribute("src")).endsWith("resume.pdf#view=FitH"));
    await page.waitForTimeout(800); // Allow Chrome's native PDF surface to paint.
    await page.screenshot({ path: `${out}/cv-desktop.png` });
    await dialog.locator("iframe").click({ position: { x: 500, y: 250 } });
    // Native PDF viewers consume their own keys; the fixed close button remains
    // reachable after interacting with the embedded document.
    await close.click();
    await dialog.waitFor({ state: "hidden" });
    assert.equal(await dialog.locator("iframe").count(), 0, "Closing releases the PDF frame");
    assert(await cv.evaluate((link) => link === document.activeElement));

    // Preserve direct-file behavior for an explicit new-tab gesture.
    const newTab = page.context().waitForEvent("page");
    await page.locator(".author__avatar-link:visible").click({ button: "middle" });
    const original = await newTab;
    await original.waitForURL(/patchouli-portrait\.png$/);
    await original.close();
    assert.equal(await dialog.getAttribute("open"), null);

    await page.locator('[data-classic-page="gallery"]').click();
    await page.waitForURL(new URL("gallery/", base).href);
    const artwork = page.locator(".classic-gallery-artwork");
    assert.equal(await artwork.textContent(), "I also do some AI-generated artwork just for fun, e.g., this AI-generated weather rhapsody fanbook.");
    assert(await artwork.evaluate((paragraph) => paragraph.previousElementSibling.id === "gallery"), "Artwork follows every photo collection");
    assert(!pdfs().some((url) => url.includes("weather-rhapsody")));
    const fanbook = artwork.locator("a");
    await fanbook.scrollIntoViewIfNeeded();
    const scroll = await page.evaluate(() => scrollY);
    const fanbookResponse = page.waitForResponse((response) => response.url().includes("weather-rhapsody-fanbook.pdf"));
    await fanbook.click();
    const response = await fanbookResponse;
    assert.equal(response.status(), 200);
    assert(response.headers()["content-type"].includes("application/pdf"));
    assert.equal(await dialog.locator("iframe").getAttribute("title"), "Weather rhapsody fanbook PDF");
    await page.waitForTimeout(1200);
    await page.screenshot({ path: `${out}/fanbook-desktop.png` });
    // Clicking the page beside a free window leaves it open; its Close closes it.
    await page.mouse.click(1, 1);
    assert(await dialog.isVisible(), "The window stays open beside the page");
    await close.click();
    await dialog.waitFor({ state: "hidden" });
    assert(Math.abs(await page.evaluate(() => scrollY) - scroll) < 2, "Closing preserves the reading position");
    assert(await fanbook.evaluate((link) => link === document.activeElement));

    for (const width of [375, 768]) {
      await page.setViewportSize({ width, height: 844 });
      await fanbook.click();
      const box = await dialog.boundingBox();
      assert(box.x >= 0 && box.y >= 0 && box.x + box.width <= width + 1 && box.y + box.height <= 845);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
      await page.waitForTimeout(600);
      await page.screenshot({ path: `${out}/fanbook-${width}.png` });
      await close.click();
    }

    await fanbook.click();
    await page.goBack();
    await page.waitForURL(base);
    await dialog.waitFor({ state: "hidden" });
    assert.equal(await page.evaluate(() => document.documentElement.classList.contains("media-preview-open")), false);
    assert.equal(await page.locator("#media-preview").count(), 1);
    await page.locator(".author__avatar-link:visible").click();
    await dialog.locator("img").evaluate((image) => image.decode());
    await close.click();

    await page.route("**/images/avatars/*-portrait.png", (route) => route.abort());
    await page.locator(".author__avatar-link:visible").click();
    await page.waitForFunction(() => document.querySelector("[data-preview-status]").textContent.includes("Preview unavailable"));
    assert(await dialog.locator("[data-preview-original]").getAttribute("href"));
    await close.click();
    assert.deepEqual(errors, []);
    console.log("Media previews passed: portraits, CV, fanbook, lazy loading, free window dragging, unmoved page, dismissal, responsive bounds and soft navigation.");
  } finally {
    await browser.close();
  }
})().catch((error) => { console.error(error); process.exit(1); });
