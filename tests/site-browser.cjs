/* Layout and retained functionality across every theme and breakpoint. */
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || "playwright");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const out =
  process.env.QA_OUTPUT || require("node:os").tmpdir() + "/homepage-qa";
const base = process.env.PREVIEW_URL || "http://127.0.0.1:4100/";
fs.mkdirSync(out, { recursive: true });
async function checkPortrait(page, id) {
  const portrait = page.locator(".author__avatar-link:visible");
  assert.equal(await portrait.count(), 1);
  const expected = new URL("images/avatars/" + id + "-portrait.png", base).href;
  await portrait.scrollIntoViewIfNeeded();
  // A soft navigation's cross-fade overlays the page until it settles.
  await portrait.evaluate((link) => new Promise((resolve) => {
    (function probe() {
      const rect = link.getBoundingClientRect();
      const top = document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2);
      if (top && link.contains(top)) resolve();
      else requestAnimationFrame(probe);
    })();
  }));
  const hit = await portrait.evaluate(async (link) => {
    await link.querySelector("img").decode();
    const rect = link.getBoundingClientRect();
    const image = document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2);
    return { href: image.closest("a")?.href, image: image.currentSrc };
  });
  assert.equal(hit.href, expected, id + " portrait hit target");
  assert([160, 320, 640, 960].some((width) =>
    hit.image === expected.replace(".png", "-" + width + ".webp")
  ), id + " portrait displays its responsive preview");
}
async function galleryOrder(page, scripted = true) {
  if (scripted)
    await page.locator('#gallery[data-gallery-bound="true"]').waitFor();
  return page.locator(".classic-showcase-grid").evaluateAll((grids) =>
    grids.map((grid) =>
      [...grid.querySelectorAll("a[data-gallery-filename]")].map(
        (anchor) => anchor.dataset.galleryFilename
      )
    )
  );
}
const galleryMembership = (groups) => groups.map((items) => [...items].sort());
(async () => {
  const browser = await chromium.launch({
    channel: "chrome",
    headless: true,
    args: ["--disable-gpu"],
  });
  try {
    const page = await browser.newPage({
      viewport: { width: 1440, height: 1000 },
    });
    const errors = [],
      bad = [],
      radioRequests = [],
      portraits = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("request", (r) => {
      if (r.url().includes("/images/avatars/")) portraits.push(r.url());
      if (/(^|\.)(youtube\.com|youtube-nocookie\.com|youtu\.be|googlevideo\.com|ytimg\.com)$/.test(new URL(r.url()).hostname))
        radioRequests.push(r.url());
    });
    page.on("response", (r) => {
      if (r.url().startsWith(base) && r.status() >= 400) bad.push(r.url());
    });
    await page.goto(base);
    await page.evaluate(() => document.fonts.ready);
    await page.locator(".radio-tuner").waitFor({ state: "attached" });
    assert.equal(await page.locator("audio, iframe").count(), 0);
    assert.equal(await page.locator("[data-music-player]").count(), 0);
    assert.equal(await page.locator("[data-bgm-mute]").getAttribute("aria-pressed"), "true");
    assert.deepEqual(radioRequests, [], "Default radio must not contact YouTube before opt-in");
    assert.equal(portraits.length, 1, "only the active portrait should be requested");
    assert(portraits[0].includes("/alice-portrait-") && portraits[0].endsWith(".webp"));
    let checks = 0;
    for (const id of ["alice", "marisa", "patchouli"]) {
      await page.locator(`[data-classic-character="${id}"]`).click();
      // The palette opens as a view transition; hit-test once it has finished.
      await page.waitForFunction(
        (id) => document.documentElement.dataset.live2dCharacter === id &&
          !document.documentElement.hasAttribute("data-theme-iris"),
        id
      );
      await checkPortrait(page, id);
      const [original] = await Promise.all([
        page.context().waitForEvent("page"),
        page.locator(".author__avatar-link:visible").click({ button: "middle" }),
      ]);
      await original.waitForURL(new URL("images/avatars/" + id + "-portrait.png", base).href);
      await original.close();
      for (const width of [
        320, 375, 480, 599, 600, 699, 700, 767, 768, 999, 1000, 1279, 1280,
        1440, 1920,
      ]) {
        await page.setViewportSize({ width, height: 900 });
        await page.waitForTimeout(100);
        const geometry = await page.evaluate(() => {
          const frame = document
              .querySelector(".classic-frame")
              .getBoundingClientRect(),
            footer = document
              .querySelector(".site-runtime")
              .getBoundingClientRect();
          const tabs = [...document.querySelectorAll(".classic-tab")].map((e) =>
            e.getBoundingClientRect()
          );
          const portrait = document
            .querySelector(".author__avatar-media")
            .getBoundingClientRect();
          return {
            overflow: document.documentElement.scrollWidth > innerWidth,
            // The runtime sits in the taskbar tray, which spans the screen.
            footerFits:
              footer.left >= 0 && footer.right <= document.documentElement.clientWidth,
            footerHeight: footer.height,
            navOneRow: tabs.every((r) => Math.abs(r.top - tabs[0].top) < 1),
            portraitSquare: Math.abs(portrait.width - portrait.height) < 1,
            publications: [...document.querySelectorAll('.publication-item:not([hidden])')].map((item) => {
              const image = item.querySelector('.publication-thumb-wrap').getBoundingClientRect();
              const text = item.querySelector('.publication-line').getBoundingClientRect();
              return {
                sideBySide: Math.abs(image.top - text.top) < 1,
                imageHeight: image.height,
                textHeight: text.height,
                imageWidth: image.width,
                fit: getComputedStyle(item.querySelector('.publication-thumb')).objectFit,
              };
            }),
            logos: [
              ...document.querySelectorAll(".classic-education .inline-school-icon"),
            ].map((e) => {
              let r = e.getBoundingClientRect();
              return [r.width, r.height, getComputedStyle(e).objectFit];
            }),
          };
        });
        assert(
          !geometry.overflow &&
            geometry.footerFits &&
            geometry.navOneRow &&
            geometry.portraitSquare,
          JSON.stringify({ id, width, ...geometry })
        );
        assert(geometry.footerHeight < 130);
        geometry.logos.forEach((x) => assert.deepEqual(x, [16, 16, "contain"]));
        geometry.publications.forEach((publication) => {
          assert.equal(publication.fit, 'contain');
          assert(publication.imageWidth <= 177, JSON.stringify({ id, width, publication }));
          assert(publication.sideBySide
            ? Math.abs(publication.imageHeight - publication.textHeight) < 2
            : publication.imageHeight <= 93,
          JSON.stringify({ id, width, publication }));
        });
        checks++;
        if ([375, 768, 1440].includes(width))
          await page.screenshot({ path: out + `/home-${id}-${width}.png` });
      }
    }
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.locator('[data-publication-filter="all"]').click();
    assert.equal(await page.locator(".publication-item:visible").count(), 5);
    await page.locator('[data-publication-filter="selected"]').click();
    assert.equal(await page.locator(".publication-item:visible").count(), 3);
    await page.setViewportSize({ width: 375, height: 812 });
    await page.locator(".hover-photo--manga").first().focus();
    const preview = await page
      .locator(".hover-photo--manga .hover-photo__card")
      .first()
      .boundingBox();
    assert(preview.x >= 0 && preview.x + preview.width <= 375);
    assert.equal(
      await page.evaluate(
        () => document.documentElement.scrollWidth > innerWidth
      ),
      false
    );
    await page.locator('[data-classic-page="gallery"]').click();
    await page.waitForURL("**/gallery/");
    assert.equal(await page.locator(".classic-photo").count(), 110);
    const firstOrder = await galleryOrder(page);
    for (const width of [320, 375, 600, 768, 1000, 1280, 1440, 1920]) {
      await page.setViewportSize({ width, height: 900 });
      await page.waitForTimeout(100);
      // A wider viewport can bring fresh cards into view. Check the settled
      // grid after their bounded entry animations, with default motion enabled.
      await page.locator(".classic-photo").evaluateAll(async (cards) => {
        const animations = cards.flatMap((card) => card.getAnimations());
        if (animations.some((animation) =>
          !Number.isFinite(animation.effect.getComputedTiming().endTime)
        )) throw new Error("Gallery card animations must be finite");
        let deadline;
        try {
          await Promise.race([
            Promise.all(animations.map((animation) => animation.finished.catch(() => {}))),
            new Promise((_, reject) => {
              deadline = setTimeout(() => reject(new Error("Gallery cards did not settle")), 1000);
            }),
          ]);
        } finally {
          clearTimeout(deadline);
        }
      });
      assert.equal(
        await page.evaluate(
          () => document.documentElement.scrollWidth > innerWidth
        ),
        false
      );
      const photos = await page
        .locator(".classic-photo img")
        .evaluateAll((es) =>
          es.map((e) => {
            let r = e.getBoundingClientRect();
            return [r.width / r.height, getComputedStyle(e).objectFit];
          })
        );
      photos.forEach(([ratio, fit]) => {
        assert(Math.abs(ratio - 4 / 3) < 0.015);
        assert.equal(fit, "cover");
      });
      if (width >= 1280) {
        const firstRow = await page.locator(".classic-showcase-grid").first()
          .locator(".classic-photo").evaluateAll((cards) =>
            cards.slice(0, 6).map((card) => card.getBoundingClientRect().top)
          );
        assert(firstRow.slice(0, 5).every((top) => Math.abs(top - firstRow[0]) < 1));
        assert(firstRow[5] > firstRow[0], "Desktop Gallery should have five cards per row");
      }
      if ([375, 768, 1440].includes(width))
        await page.screenshot({ path: out + `/gallery-${width}.png` });
    }
    assert.deepEqual(await galleryOrder(page), firstOrder, "Resizing must preserve this visit's order");
    await page.setViewportSize({ width: 375, height: 812 });
    await page
      .locator('.classic-photo a[data-gallery-filename="mayoi.jpg"]')
      .click();
    assert(await page.locator("#gallery-modal").isVisible());
    assert.equal(
      await page
        .locator("#gallery-modal-image")
        .evaluate((e) => getComputedStyle(e).objectFit),
      "contain"
    );
    const first = await page.locator(".gallery-modal__counter").textContent();
    await page.keyboard.press("ArrowRight");
    const flattened = firstOrder.flat();
    const nextFilename = flattened[(flattened.indexOf("mayoi.jpg") + 1) % flattened.length];
    assert(
      (await page.locator("[data-gallery-placeholder]").getAttribute("src")).endsWith("/" + nextFilename),
      "Viewer should follow the displayed randomized order"
    );
    assert.notEqual(
      await page.locator(".gallery-modal__counter").textContent(),
      first
    );
    for (let i = 0; i < 8; i++) await page.keyboard.press("Tab");
    assert(
      await page.evaluate(
        () => !!document.activeElement.closest("#gallery-modal")
      )
    );
    await page.screenshot({ path: out + "/gallery-viewer-mobile.png" });
    await page.keyboard.press("Escape");
    // Escape plays the viewer's short exit before it hides.
    await page.locator("#gallery-modal").waitFor({ state: "hidden", timeout: 2000 });
    await page.locator('[data-classic-page="home"]').click();
    await page.waitForURL(base);
    await checkPortrait(page, "patchouli");
    assert.equal(await page.locator(".author__avatar-link img").count(), 1,
      "soft navigation must not mount the no-script default alongside the saved theme");
    await page.goBack();
    await page.waitForURL("**/gallery/");
    await page.waitForSelector(".classic-photo");
    assert.equal(await page.locator("#live2d-widget").count(), 0, "the gallery carries no companion");
    const revisitOrder = await galleryOrder(page);
    assert.notDeepEqual(revisitOrder, firstOrder, "Revisiting should reshuffle the collections");
    assert.deepEqual(galleryMembership(revisitOrder), galleryMembership(firstOrder));
    await page.reload();
    const reloadedOrder = await galleryOrder(page);
    assert.notDeepEqual(reloadedOrder, revisitOrder, "Reloading should reshuffle the collections");
    assert.deepEqual(galleryMembership(reloadedOrder), galleryMembership(firstOrder));
    assert.deepEqual(errors, []);
    assert.deepEqual(bad, []);
    assert.deepEqual(radioRequests, [], "Theme changes, navigation and reload must not start the radio");
    assert.equal(await page.locator("audio, iframe").count(), 0);
    // The static gallery remains useful when scripting is disabled.
    const plain = await browser.newPage({
      javaScriptEnabled: false,
      viewport: { width: 375, height: 812 },
    });
    await plain.goto(base + "gallery/");
    assert.equal(await plain.locator(".classic-photo a[href]").count(), 110);
    const originalOrder = await galleryOrder(plain, false);
    assert.deepEqual(galleryMembership(firstOrder), galleryMembership(originalOrder),
      "Shuffling must retain every photograph in its original collection");
    assert.equal(
      await plain.evaluate(
        () => document.documentElement.scrollWidth > innerWidth
      ),
      false
    );
    console.log(
      `PASS: ${checks} theme/width combinations, 8 gallery widths, per-visit shuffle, viewer order/keyboard/focus, publications, history navigation, default radio with no media or YouTube requests, and no-JS gallery`
    );
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
