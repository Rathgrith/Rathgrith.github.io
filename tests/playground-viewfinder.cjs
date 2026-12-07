// Exercise the scene dials against the actual painting and WebGL rig.
const assert = require("node:assert/strict");
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || "playwright");
const captureRenderer = require("./helpers/companion-renderer.cjs");
const checkFocusPixels = require("./helpers/companion-focus-planes.cjs");
const base = process.env.PREVIEW_URL || "http://127.0.0.1:4100/";

async function checkLocation(widget) {
  // Read the real painted features after both the camera and layout have settled.
  const placement = await widget.evaluate(async w => {
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const tag = w.querySelector("[data-vn-location]"), frame = w.querySelector(".vn-scene-frame");
    const box = tag.getBoundingClientRect(), scene = frame.getBoundingClientRect();
    const id = w.dataset.live2dCharacter;
    function overlaps(other) {
      return Math.min(box.right, other.right) > Math.max(box.left, other.left) + 1 &&
        Math.min(box.bottom, other.bottom) > Math.max(box.top, other.top) + 1;
    }
    const controls = w.querySelectorAll("[data-vn-lens-toggle], [data-lens-dial], [data-vn-choices] button");
    return {
      id, title: tag.textContent, expected: CompanionStories.characters[id].location,
      stamp: getComputedStyle(tag, "::before").maskImage,
      visible: tag.checkVisibility({ opacityProperty: true, visibilityProperty: true }),
      top: box.top - scene.top, bottom: box.bottom - scene.top,
      faceOverlap: cameraTestFace().some(overlaps),
      controlOverlap: [...controls].some(el => overlaps(el.getBoundingClientRect())),
    };
  });
  const details = JSON.stringify(placement);
  assert.equal(placement.title, placement.expected, details);
  assert(placement.stamp.includes("/" + placement.id + ".svg"), details);
  assert(placement.visible && placement.top <= 24 && placement.bottom >= -8,
    "The location stays visible at the top edge of the scene: " + details);
  assert(!placement.faceOverlap && !placement.controlOverlap, "Clear face and controls: " + details);
}

async function checkPhoneReplyRows(widget, count) {
  const replies = widget.locator("[data-vn-choices] button");
  assert.equal(await replies.count(), count);
  const space = await widget.evaluate(async w => {
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const scene = w.querySelector(".vn-scene-frame");
    await Promise.all(scene.getAnimations().filter(a => a instanceof CSSTransition)
      .map(a => a.finished.catch(() => {})));
    const frame = scene.getBoundingClientRect();
    const glass = w.querySelector(".companion-stage").getBoundingClientRect();
    const menu = w.querySelector("[data-vn-choices]");
    const last = menu.querySelector("button:last-child");
    return {
      menuHeight: menu.getBoundingClientRect().height,
      unused: frame.bottom - (last ? last.getBoundingClientRect().bottom : glass.bottom),
    };
  });
  assert(space.unused >= -1 && space.unused <= 12,
    "The actor or last reply reaches the frame edge without an empty row: " + JSON.stringify(space));
  if (!count) assert.equal(space.menuHeight, 0, "An empty menu takes no height");
}

(async () => {
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    const oldPreferences = { speed: 0, foldIdleReplies: false };
    for (const [path, width, height, saved] of [
      ["playground/", 1440, 900], ["playground/", 320, 740, oldPreferences],
      ["", 1440, 900, { ...oldPreferences, lensFNumber: 4 }], ["", 390, 844, oldPreferences],
    ]) {
      const touch = width < 500;
      const page = await browser.newPage({ viewport: { width, height }, hasTouch: touch, isMobile: touch, reducedMotion: "reduce" });
      await captureRenderer(page);
      if (saved) {
        await page.addInitScript(settings => {
          if (!localStorage.getItem("site-companion-v1"))
            localStorage.setItem("site-companion-v1", JSON.stringify(settings));
        }, saved);
      }
      await page.goto(new URL(path, base).href, { waitUntil: "domcontentloaded" });
      const widget = page.locator("#live2d-widget");
      const deck = widget.locator(".pg-lens-deck");
      const focusDial = deck.locator("[data-vn-focus-dial]");
      const iris = deck.locator("[data-vn-aperture-dial]");
      const toggle = widget.locator("[data-vn-lens-toggle]");
      const toggleLensControls = () => touch ? toggle.tap() : toggle.press("Space");
      async function checkDisclosure(expanded) {
        assert.equal(await toggle.getAttribute("aria-expanded"), String(expanded));
        assert(await toggle.isVisible(), "The lens control remains reachable");
        assert(await toggle.evaluate(button => {
          const controls = document.getElementById(button.getAttribute("aria-controls"));
          return controls?.querySelectorAll("[data-lens-dial]").length === 2;
        }), "The toggle identifies both controlled dials");
        assert.equal(await deck.getByRole("slider").count(), expanded ? 2 : 0);
        assert.equal(await focusDial.isVisible(), expanded);
        assert.equal(await iris.isVisible(), expanded);
      }
      const waitForLens = async () => {
        await widget.locator(".companion-stage").scrollIntoViewIfNeeded();
        await widget.locator("[data-lens-engaged]").waitFor();
      };
      await waitForLens();
      await checkDisclosure(false);
      await checkLocation(widget);
      await widget.locator('button[data-vn-character="marisa"]').click();
      await waitForLens();
      const model = await page.evaluateHandle(() => cameraTestApp.stage.children[0]);
      const renderer = await page.evaluateHandle(() => cameraTestApp.renderer);
      const measure = () => widget.evaluate(w => {
        const room = w.querySelector(".vn-room"), rig = cameraTestApp.stage.children[0];
        const uniform = cameraTestApp.stage.filters[0].uniforms;
        // The homepage can scroll to keep the controls in view. Measure inside the stage.
        const stage = w.querySelector(".companion-stage").getBoundingClientRect();
        const bounds = r => [r.x - stage.x, r.y - stage.y, r.width, r.height];
        const plate = getComputedStyle(room.querySelector(".vn-room-aperture"));
        return {
          dials: bounds(w.querySelector(".pg-lens-deck").getBoundingClientRect()),
          framing: [rig.scale.x, rig.scale.y, rig.x, rig.y,
            ...bounds(room.getBoundingClientRect()), ...bounds(cameraTestApp.view.getBoundingClientRect())],
          radius: uniform.uLensRadius, focus: uniform.uFocusPlane,
          exposure: plate.display === "none" ? getComputedStyle(room).backgroundImage : plate.backgroundImage,
        };
      });
      const normal = await measure();
      assert.equal(normal.focus, 0, "Auto tracks the face");
      const initialStop = saved?.lensFNumber ?? 2;
      assert(normal.exposure.endsWith('marisa-workshop-f' + initialStop + '.webp")'));
      assert.equal(await iris.getAttribute("aria-valuetext"), "f/" + initialStop);
      if (saved) {
        assert.equal(await widget.locator("[data-vn-speed]").inputValue(), "0");
        assert.equal(await widget.locator("[data-vn-fold-replies]").isChecked(), false);
      }
      assert(await widget.locator(".pg-viewfinder-grid").isVisible());
      await toggleLensControls();
      await checkDisclosure(true);
      assert.deepEqual((await measure()).framing, normal.framing, "Opening the dials preserves composition");
      const placement = await deck.evaluate(deck => {
        const scene = deck.closest("#live2d-widget").querySelector(".vn-scene-frame").getBoundingClientRect();
        return [...deck.querySelectorAll("[data-lens-dial]")].map(dial => {
          const r = dial.getBoundingClientRect();
          return {
            inside: r.top >= scene.top - 1 && r.bottom <= scene.bottom + 1 &&
              r.left >= scene.left - 1 && r.right <= scene.right + 1,
            center: ((r.left + r.right) / 2 - scene.left) / scene.width,
          };
        });
      });
      assert(placement.length === 2 && placement.every(dial => dial.inside) &&
        (placement.every(dial => dial.center <= .3) || placement.every(dial => dial.center >= .7)),
        "Both dials sit inside one edge of the Live2D picture: " + JSON.stringify(placement));
      assert.equal(await deck.getByRole("slider", { name: /.+/ }).count(), 2, "Both dials have accessible names");
      for (const dial of [focusDial, iris]) {
        assert(await dial.isEnabled());
        assert(await dial.getAttribute("aria-valuetext"), "The current stop is announced as a named value");
      }
      assert.deepEqual(await Promise.all([focusDial.inputValue(), iris.inputValue()]),
        ["0", initialStop === 4 ? "2" : "0"]);

      const focusKnob = deck.locator('[data-lens-dial="focus"]');
      const turnFocus = () => touch ? focusKnob.tap() : focusKnob.click();
      await turnFocus();
      assert.equal(await focusDial.inputValue(), "1", "Tapping the dial advances one stop");
      const hit = await focusKnob.boundingBox();
      const x = hit.x + hit.width / 2, y = hit.y + hit.height / 2;
      if (touch) {
        const finger = await page.context().newCDPSession(page);
        await finger.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
        await finger.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: x + 64, y }] });
        await finger.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
        await finger.detach();
      } else {
        await page.mouse.move(x, y);
        await page.mouse.down();
        await page.mouse.move(x + 64, y, { steps: 5 });
        await page.mouse.up();
      }
      assert.equal(await focusDial.inputValue(), "3", "Dragging turns through stops up to the limit");
      await turnFocus();
      assert.equal(await focusDial.inputValue(), "0", "One tap wraps from background to autofocus");

      const planes = [
        ["near", -1, ["1.4", "2", "2.8", "4"]],
        ["subject", 0, ["2", "2.8", "4", "5.6"]],
        ["far", 1, []],
      ];
      for (const [planeName, focus, stops] of planes) {
        await focusDial.press("ArrowRight");
        assert.equal(await widget.getAttribute("data-lens-focus-mode"), "manual");
        assert.equal(await widget.getAttribute("data-lens-focus-plane"), planeName);
        const radii = [];
        for (const [index, fNumber] of ["2", "2.8", "4", "5.6"].entries()) {
          await iris.press(index === 0 ? "Home" : "ArrowRight");
          assert.equal(await widget.getAttribute("data-lens-f-number"), fNumber);
          await waitForLens();
          const shot = await measure();
          assert.equal(shot.focus, focus);
          const filename = stops.length ? "marisa-workshop-f" + stops[index] + ".webp" : "marisa-workshop.png";
          assert(shot.exposure.endsWith(filename + '")'), "Exposure at " + planeName + " f/" + fNumber);
          assert.deepEqual(shot.framing, normal.framing, "Focus and aperture preserve model, background crop and canvas");
          radii.push(shot.radius);
        }
        assert(radii.every((n, i) => n > 0 && (!i || n < radii[i - 1])),
          "Stopping down progressively reduces the optical blur radius");
      }
      if (!saved) {
        // Keep the later dialogue checks deterministic after verifying a true first visit.
        await widget.locator('[data-vn-open="settings"]').click();
        await widget.locator("[data-vn-speed]").selectOption("0");
        await widget.locator("[data-vn-fold-replies]").uncheck();
        await page.keyboard.press("Escape");
      }
      await widget.locator('[data-vn-open="topics"]').click();
      await widget.locator('[data-vn-topic-start^="branch:"]').first().click();
      const reply = widget.locator(".vn-scene-choices button").first();
      await reply.click({ trial: true });
      await checkLocation(widget);
      if (path && touch) await checkPhoneReplyRows(widget, 3);
      const withReplies = await measure();
      assert.deepEqual(withReplies.framing, normal.framing, "Replies preserve the rig, room and canvas");
      const replyDials = withReplies.dials;
      const checkFixedDials = async () => {
        const current = (await measure()).dials;
        assert(current.every((n, i) => Math.abs(n - replyDials[i]) <= 1),
          "Changing reply rows preserves the dials' scene position: " + JSON.stringify([replyDials, current]));
      };
      assert.equal((await measure()).focus, 1, "A reply retains manual background focus");
      const replies = widget.locator(".vn-scene-choices button");
      const choices = await replies.allTextContents();
      const instrument = await deck.boundingBox();
      for (const option of await replies.all()) {
        const b = await option.boundingBox();
        assert(b.x + b.width <= instrument.x + 1 || instrument.x + instrument.width <= b.x + 1 ||
          b.y + b.height <= instrument.y + 1 || instrument.y + instrument.height <= b.y + 1,
          "Every reply is clear of the camera controls");
      }
      await focusDial.press("ArrowLeft");
      assert.equal((await measure()).focus, 0, "The knob works while the story is waiting for a reply");
      await focusDial.press("ArrowRight");
      assert.equal(await widget.getAttribute("data-dialogue-state"), "choice");
      assert.deepEqual(await replies.allTextContents(), choices, "Turning a dial keeps the current reply menu");
      const beforeFold = await measure();
      if (touch) await toggle.tap();
      else {
        await focusDial.press("Escape");
        assert(await toggle.evaluate(button => document.activeElement === button),
          "Escape returns focus to the lens toggle");
      }
      await checkDisclosure(false);
      const folded = await measure();
      assert.deepEqual(folded.framing, beforeFold.framing, "Folding the dials preserves the reply composition");
      assert.equal(folded.focus, 1, "Hidden dials keep the selected focus plane");
      assert.equal(folded.exposure, beforeFold.exposure, "Hidden dials keep the selected optical exposure");
      assert.deepEqual(await replies.allTextContents(), choices, "Folding the dials preserves the reply menu");
      await toggleLensControls();
      await checkDisclosure(true);
      assert.deepEqual(await Promise.all([focusDial.inputValue(), iris.inputValue()]), ["3", "3"]);
      assert(await renderer.evaluate(r => r === cameraTestApp.renderer));
      assert(await model.evaluate(m => m === cameraTestApp.stage.children[0]));
      if (path && touch) {
        await reply.click();
        await checkPhoneReplyRows(widget, 2);
        await checkFixedDials();
        await page.emulateMedia({ reducedMotion: "no-preference" });
        await widget.locator('[data-vn-open="settings"]').click();
        await widget.locator("[data-vn-speed]").selectOption("65");
        await page.keyboard.press("Escape");
        // Exercise a single choice through the story renderer. Current authored
        // branches always offer two or three, so narrow just this test entry.
        await widget.locator('[data-vn-open="topics"]').click();
        const topic = widget.locator('[data-vn-topic-start^="branch:"]').first();
        const node = await topic.evaluateHandle(button => {
          const tree = CompanionBranches.marisa;
          return tree.nodes[tree.topics.find(t => "branch:" + t.id === button.dataset.vnTopicStart).entry];
        });
        const original = await node.getProperty("choices");
        try {
          await node.evaluate(n => n.choices = n.choices.slice(0, 1));
          await topic.click();
          assert.equal(await widget.getAttribute("data-dialogue-state"), "typing");
          await checkPhoneReplyRows(widget, 0);
          await checkFixedDials();
          await widget.locator("#live2d-interact").click();
          await checkPhoneReplyRows(widget, 1);
          await checkFixedDials();
        } finally {
          await node.evaluate((n, choices) => n.choices = choices, original);
          await original.dispose();
          await node.dispose();
        }
        await widget.locator('[data-vn-open="settings"]').click();
        await widget.locator("[data-vn-speed]").selectOption("0");
        await widget.locator("[data-vn-fold-replies]").check();
        await page.keyboard.press("Escape");
        await widget.locator(".companion-stage").scrollIntoViewIfNeeded();
        await page.mouse.move(0, 0);
        await page.locator("#live2d-widget[data-replies-folded]").waitFor();
        await checkPhoneReplyRows(widget, 0);
        await checkFixedDials();
        await page.emulateMedia({ reducedMotion: "reduce" });
      }
      await page.reload({ waitUntil: "domcontentloaded" });
      await waitForLens();
      await checkDisclosure(false);
      await toggleLensControls();
      await checkDisclosure(true);
      assert.deepEqual(await Promise.all([focusDial.inputValue(), iris.inputValue()]), ["3", "3"],
        "Manual background focus and f/5.6 persist");
      await focusDial.press("Home");
      await waitForLens();
      assert.equal(await widget.getAttribute("data-lens-focus-mode"), "auto");
      assert.equal((await measure()).focus, 0, "Auto returns focus to the subject");
      if (path && width === 1440) {
        let resolvedHand = false;
        for (const character of ["alice", "marisa", "patchouli"]) {
          await widget.locator('button[data-vn-character="' + character + '"]').click();
          await page.waitForFunction(id => {
            const w = document.querySelector("#live2d-widget");
            return w.dataset.live2dCharacter === id && w.querySelector("[data-lens-engaged]");
          }, character);
          await checkLocation(widget);
          const evidence = await checkFocusPixels(page, character);
          if (evidence.hand[0] > 0) resolvedHand = true;
        }
        assert(resolvedHand, "At least one actual posed hand is visible and resolves at near focus");
      }
      await page.close();
      console.log("PASS on-scene dials, three focus planes, four stops, fixed framing, replies and saved settings at", path || "home", width, height);
    }
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
