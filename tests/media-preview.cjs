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
    const friend = page.locator('a[href="https://happy-new-bears.github.io/"]');
    assert.equal(await friend.textContent(), "Han Hu");
    const dialog = page.locator("#media-preview");
    const close = dialog.locator("[data-preview-close]");
    const pdfs = () => requests.filter((url) => /\.pdf(?:[?#]|$)/.test(url));
    assert.equal(pdfs().length, 0, "PDFs stay unloaded before a click");
    assert(!requests.some((url) => /avatars\/.+-portrait\.png/.test(url)), "Full portraits stay unloaded");

    for (const character of ["alice", "marisa", "patchouli"]) {
      await page.locator(`[data-classic-character="${character}"]`).click();
      const portrait = page.locator(`.author__avatar-link[data-avatar-character="${character}"]`);
      // The view transition applies the new theme asynchronously. Wait for the
      // selected link to become focusable before activating it by keyboard.
      await portrait.waitFor({ state: "visible" });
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
    const artwork = page.locator("section.classic-gallery-artwork");
    await artwork.locator("h2#fanbooks").waitFor();
    assert(await page.locator('a[href="#fanbooks"]').isVisible());
    assert(await artwork.evaluate((section) => section.previousElementSibling.id === "gallery"), "Fanbooks follow every photo collection");
    const previews = artwork.locator('a[data-media-preview="pdf"]');
    const calendar = artwork.locator('a[data-media-preview][href$="Gensokyo-2027-JA.pdf"]');
    const fanbook = artwork.locator('a[data-media-preview][href$="weather-rhapsody-fanbook.pdf"]');
    assert.equal(await previews.count(), 2);
    for (const file of ["Gensokyo-2027-JA.pdf", "weather-rhapsody-fanbook.pdf"]) {
      const download = artwork.locator(`a[download][href$="${file}"]`);
      assert.equal(await download.evaluate((a) => a.href), new URL(`assets/artwork/${file}`, base).href);
    }
    assert(await artwork.locator("#fanbooks-icons").isChecked());
    await artwork.scrollIntoViewIfNeeded();
    await previews.locator("img").evaluateAll((covers) => Promise.all(covers.map((cover) => cover.decode())));
    assert.equal(await previews.locator("img:visible").count(), 2);
    await artwork.locator('label[for="fanbooks-details"]').click();
    assert(await artwork.locator("#fanbooks-details").isChecked());
    assert.equal(await previews.locator("img:visible").count(), 0);
    assert(!pdfs().some((url) => url.includes("/assets/artwork/")), "Changing views loads no PDFs");
    const calendarResponse = page.waitForResponse((res) => res.url() === new URL("assets/artwork/Gensokyo-2027-JA.pdf", base).href);
    await calendar.click();
    assert.equal((await calendarResponse).status(), 200);
    assert.equal(await dialog.locator("iframe").getAttribute("title"), "Gensokyo 2027 PDF");
    await close.click();
    await dialog.waitFor({ state: "hidden" });
    assert(!pdfs().some((url) => url.includes("weather-rhapsody")), "Only the selected PDF loads");
    await artwork.locator('label[for="fanbooks-icons"]').click();
    assert.equal(await previews.locator("img:visible").count(), 2);
    // The URL changes before the Gallery finishes restoring its scroll position.
    // Let Playwright finish positioning the link before measuring the page.
    await page.waitForFunction(() => !document.documentElement.hasAttribute("data-document-transition"));
    await fanbook.click({ trial: true });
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
    console.log("Media previews passed: portraits, CV, fanbook views and files, lazy loading, free window dragging, unmoved page, dismissal, responsive bounds and soft navigation.");
  } finally {
    await browser.close();
  }
})().catch((error) => { console.error(error); process.exit(1); });
