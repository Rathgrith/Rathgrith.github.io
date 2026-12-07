// The dock and standalone workspace keep their controls reachable as the radio opens and closes.
const assert = require("node:assert/strict");
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || "playwright");
const base = process.env.PREVIEW_URL || "http://127.0.0.1:4100/";

async function checkDock(page, touch) {
  const widget = page.locator("#live2d-widget");
  const radio = widget.locator(".vn-bgm");
  const drawer = widget.locator("[data-vn-home-radio]");
  const activate = locator => touch ? locator.tap() : locator.click();
  const ready = () => page.waitForFunction(() => {
    const widget = document.querySelector("#live2d-widget");
    return widget?.dataset.live2dCharacter && !widget.classList.contains("is-loading") &&
      widget.dataset.dialogueState === "ready";
  }, null, { timeout: 60000 });
  async function compactHeight() {
    await widget.scrollIntoViewIfNeeded();
    const fit = await widget.evaluate(widget => {
      const main = widget.querySelector(".vn-main-view");
      const body = widget.querySelector(".vn-dialogue-body");
      const text = document.createRange();
      text.selectNodeContents(widget.querySelector("[data-live2d-dialogue-text]"));
      const line = text.getBoundingClientRect();
      const inside = (child, parent) => child.top >= parent.top - 1 && child.bottom <= parent.bottom + 1;
      const controls = Array.from(main.querySelectorAll(
        ".companion-footer button, [data-vn-home-radio], [data-danmaku-open], [data-vn-open=weather]"));
      return {
        height: widget.getBoundingClientRect().height,
        viewport: innerHeight,
        client: main.clientHeight,
        content: main.scrollHeight,
        scroll: main.scrollTop,
        dialogueOverflow: body.scrollHeight - body.clientHeight,
        lineFits: line.height > 0 && inside(line, body.getBoundingClientRect()),
        clipped: controls.filter(control => !inside(control.getBoundingClientRect(), main.getBoundingClientRect()))
          .map(control => control.textContent.trim()),
      };
    });
    const info = JSON.stringify(fit);
    assert(fit.height <= fit.viewport + 1, "The whole folded dock fits on screen: " + info);
    assert(fit.content <= fit.client + 1 && fit.scroll === 0,
      "Ordinary home content fits without scrolling the dock: " + info);
    assert(fit.lineFits, "The complete greeting is readable: " + info);
    assert(fit.dialogueOverflow <= 1, "An ordinary greeting needs no inner scrollbar: " + info);
    assert.deepEqual(fit.clipped, [], "Footer controls fit inside the real panel: " + info);
    return fit.height;
  }
  async function useRadio() {
    assert.equal(await radio.count(), 1, "The mounted radio is unique");
    await activate(radio.locator("[data-radio-open]"));
    const picker = page.locator("[data-radio-station]");
    assert(await picker.isVisible());
    const options = picker.locator("option");
    assert(await options.count() >= 2);
    const alternate = (await picker.inputValue()) === "0" ? "1" : "0";
    await picker.selectOption(alternate);
    assert.equal(await picker.inputValue(), alternate);
    await activate(page.locator("[data-radio-close]"));
    assert(await picker.isHidden());
  }
  await page.goto(base, { waitUntil: "domcontentloaded" });
  await ready();
  await page.evaluate(() => document.fonts.ready);
  const initial = await compactHeight();
  assert.equal(await drawer.getAttribute("aria-expanded"), "false");
  assert(await radio.isHidden());
  const lens = widget.locator("[data-vn-lens-toggle]");
  await activate(lens);
  for (const control of ["focus", "aperture"]) {
    const input = widget.locator("[data-vn-" + control + "-dial]");
    const before = await input.inputValue();
    await activate(widget.locator('[data-lens-dial="' + control + '"]'));
    assert.notEqual(await input.inputValue(), before, control + " turns directly from the dock");
  }
  await activate(lens);
  await activate(widget.locator('button[data-vn-character="marisa"]'));
  await page.waitForFunction(() => document.querySelector("#live2d-widget").dataset.live2dCharacter === "marisa");
  await ready();
  await compactHeight();
  await activate(widget.locator('[data-vn-open="weather"]'));
  await activate(widget.locator('[data-vn-panel="weather"] [data-vn-close]'));
  await activate(widget.locator("[data-danmaku-open]"));
  await activate(widget.locator("[data-danmaku-exit]"));

  await activate(drawer);
  assert.equal(await drawer.getAttribute("aria-expanded"), "true");
  await useRadio();
  const station = await radio.getAttribute("data-radio-track");
  await activate(drawer);
  assert.equal(await drawer.getAttribute("aria-expanded"), "false");
  assert(await radio.isHidden());
  assert.equal(await radio.getAttribute("data-radio-track"), station, "Folding retains the selected station");
  assert(Math.abs((await compactHeight()) - initial) <= 1, "Folding restores the original dock height");

  await activate(widget.locator("[data-playground-open]"));
  await page.waitForURL(new URL("playground/", base).href);
  const standalone = widget.locator(".pg-radio");
  if (!(await standalone.evaluate(details => details.open))) await activate(standalone.locator("summary"));
  await useRadio();
  await page.setViewportSize(touch ? { width: 320, height: 568 } : { width: 1280, height: 720 });
  await activate(widget.locator("[data-playground-home]"));
  await page.waitForURL(base);
  await ready();
  await compactHeight();
  await activate(drawer);
  await useRadio();
  await page.close();
}

(async () => {
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    for (const [width, height, touch] of [[1366, 768, false], [390, 844, true]]) {
      const home = await browser.newPage({ viewport: { width, height }, hasTouch: touch, isMobile: touch });
      await checkDock(home, touch);
      console.log("PASS default home dock, scene controls, arcade, weather and round-trip radio", width, height);
    }
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    await page.goto(new URL("playground/", base).href, { waitUntil: "domcontentloaded" });
    const receiver = page.locator(".pg-radio");
    const summary = receiver.locator("summary");
    await summary.waitFor();
    await page.evaluate(() => document.fonts.ready);

    for (const [width, height, layout] of [
      [1440, 900, "wide"], [1920, 1080, "wide"], [2560, 1080, "wide"],
      [1280, 720, "wide"], [1024, 600, "wide"], [2560, 1440, "wide"], [3200, 1800, "wide"],
      [1280, 878, "wide"], [1440, 925, "wide"],
      [1024, 1366, "compact"], [375, 1000, "compact"], [390, 844, "compact"],
      [844, 390, "landscape"],
    ]) {
      await page.setViewportSize({ width, height });
      await page.waitForFunction(({ width, height }) => {
        const widget = document.querySelector("#live2d-widget");
        return widget.style.height === height + "px" && widget.style.getPropertyValue("--vn-width") === width + "px";
      }, { width, height });
      assert.equal(await page.locator("#live2d-widget").getAttribute("data-playground-layout"), layout);
      for (const open of [false, true]) {
        if (await receiver.evaluate(e => e.open) !== open) {
          await summary.focus();
          await page.keyboard.press("Enter");
          assert.equal(await receiver.evaluate(e => e.open), open);
          assert(await summary.evaluate(e => e === document.activeElement), "Folding keeps keyboard focus");
        }
        const m = await page.locator(".vn-main-view").evaluate(view => {
          view.scrollTop = 0;
          const rect = selector => view.querySelector(selector).getBoundingClientRect().toJSON();
          const tools = view.querySelector(".pg-tools");
          return {
            view: view.getBoundingClientRect().toJSON(), desk: rect(".pg-dialogue-desk"),
            stage: rect(".companion-stage"), radio: rect(".pg-radio"), apps: rect(".pg-launchers"),
            roster: rect(".pg-roster"), mainOverflowX: view.scrollWidth - view.clientWidth,
            toolsOverflowY: tools.scrollHeight - tools.clientHeight,
          };
        });
        const label = width + "×" + height + ", receiver " + (open ? "open" : "closed");
        assert(m.mainOverflowX <= 1, label + " horizontal overflow");
        if (layout === "wide") {
          if (!open || m.stage.width > m.view.width * .95) {
            assert(m.stage.width / m.stage.height < 2.32, label + " full-width scene preserves the half-body framing");
          }
          assert(m.toolsOverflowY <= 2, label + " clipped tools");
          assert(m.view.bottom - m.desk.bottom < 12, label + " reading desk must finish at the bottom frame");
          if (!open) {
            assert(Math.abs(m.roster.bottom - m.apps.bottom) < 2, label + " inline toolbar");
            assert(m.view.right - m.stage.right < 10 && m.view.right - m.desk.right < 10, label + " empty side rail");
          } else if (m.stage.width > m.view.width * .95) {
            assert(Math.abs(m.radio.bottom - m.desk.bottom) < 2, label + " bottom receiver alignment");
          } else {
            const toolsEnd = m.desk.right > m.apps.left ? m.desk.top : m.view.bottom;
            assert(toolsEnd >= m.apps.bottom && toolsEnd - m.apps.bottom < 80, label + " right column gap");
          }
        } else {
          if (layout === "compact" && !open)
            assert(Math.abs(m.view.bottom - m.apps.bottom) < 10, label + " empty floor below controls");
          await page.locator(".pg-launchers button").last().click({ trial: true });
        }
      }
      console.log("PASS receiver layouts", width, height);
    }
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
