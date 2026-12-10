/* Receiver session contracts (radio/receiver.js) with real native media and Web
 * Audio. A deterministic local tone replaces the songs; held network responses
 * exercise actual media gates. The fixture loads current production JS from
 * assets/js/radio directly, independent of a build. */
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || "playwright");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const base = process.env.PREVIEW_URL || "http://127.0.0.1:4100/";
const root = path.resolve(__dirname, "..");
const duration = 90;
const VOLUME_KEY = "site-companion-bgm-volume";
const catalog = ["one", "two", "three"].map((slug, i) => ({
  id: "radio-session-" + slug,
  slug: "session-" + slug,
  title: "Session " + slug,
  artist: "Local test tone",
  kind: "SONG",
  src: new URL("assets/music/radio/session-" + slug + ".mp3", base).href,
  lyrics: new URL("assets/music/radio/session-" + slug + ".lrc", base).href,
  duration,
  cueStarts: [10 + i, 30 + i, 50 + i],
  cueMethod: "energy-transition-v1",
  intro: "受信テスト " + slug + "。",
}));
// One invented label every five seconds, so the line follows the media clock.
const lrc = Array.from({ length: duration / 5 }, (_, i) => {
  const t = i * 5;
  return `[${String(Math.floor(t / 60)).padStart(2, "0")}:${String(t % 60).padStart(2, "0")}.00]テスト ${t}`;
}).join("\n");
function tone() {
  const rate = 11025,
    length = rate * duration,
    bytes = Buffer.alloc(44 + length * 2);
  bytes.write("RIFF", 0);
  bytes.writeUInt32LE(bytes.length - 8, 4);
  bytes.write("WAVEfmt ", 8);
  bytes.writeUInt32LE(16, 16);
  bytes.writeUInt16LE(1, 20);
  bytes.writeUInt16LE(1, 22);
  bytes.writeUInt32LE(rate, 24);
  bytes.writeUInt32LE(rate * 2, 28);
  bytes.writeUInt16LE(2, 32);
  bytes.writeUInt16LE(16, 34);
  bytes.write("data", 36);
  bytes.writeUInt32LE(length * 2, 40);
  for (let i = 0; i < length; i++) {
    const t = i / rate;
    bytes.writeInt16LE(
      Math.round(
        7000 * Math.sin(2 * Math.PI * 440 * t) * (0.7 + 0.2 * Math.sin(t))
      ),
      44 + i * 2
    );
  }
  return bytes;
}
const media = tone();
const scripts = ["lyrics", "audio", "signal", "receiver"];

async function fixture(
  browser,
  { rejectContext = false, blockPlay = false, volume = "0.32", tracks = catalog } = {}
) {
  const context = await browser.newContext({
    viewport: { width: 1120, height: 900 },
  });
  await context.addInitScript(
    ({ rejectContext, blockPlay, volume, key }) => {
      if (!sessionStorage.getItem("radio-session-seeded")) {
        sessionStorage.setItem("radio-session-seeded", "1");
        localStorage.setItem(key, volume);
      }
      window.__radioAudit = { sources: [], calls: [], contextFailures: 0 };
      const source = AudioContext.prototype.createMediaElementSource;
      AudioContext.prototype.createMediaElementSource = function (audio) {
        const node = source.call(this, audio);
        __radioAudit.sources.push({ audio, node });
        return node;
      };
      if (rejectContext)
        AudioContext.prototype.resume = function () {
          __radioAudit.contextFailures++;
          return Promise.reject(
            new DOMException("Test context blocked", "NotAllowedError")
          );
        };
      // A browser autoplay policy refusal, as native play() reports it.
      window.__blockPlay = blockPlay;
      const nativePlay = HTMLMediaElement.prototype.play;
      HTMLMediaElement.prototype.play = function () {
        if (window.__blockPlay)
          return Promise.reject(
            new DOMException("Test autoplay policy", "NotAllowedError")
          );
        return nativePlay.call(this);
      };
    },
    { rejectContext, blockPlay, volume, key: VOLUME_KEY }
  );
  const control = {
    hold: false,
    fail: false,
    pending: [],
    requests: [],
    lyrics: [],
    errors: [],
  };
  await context.route("**/assets/js/radio/*.js*", (route) => {
    const filename = path.basename(new URL(route.request().url()).pathname);
    return route.fulfill({
      contentType: "application/javascript",
      body: fs.readFileSync(path.join(root, "assets/js/radio", filename)),
    });
  });
  await context.route("**/assets/music/radio/session-*.lrc*", (route) => {
    control.lyrics.push(route.request().url());
    return route.fulfill({ contentType: "text/plain; charset=utf-8", body: lrc });
  });
  await context.route("**/assets/music/radio/session-*.mp3*", async (route) => {
    control.requests.push(route.request().url());
    if (control.hold)
      await new Promise((resolve) => control.pending.push(resolve));
    try {
      if (control.fail)
        return await route.fulfill({
          status: 404,
          body: "Test source unavailable",
        });
      const match = /^bytes=(\d+)-(\d*)$/.exec(
        route.request().headers().range || ""
      );
      const start = match ? Number(match[1]) : 0;
      const end =
        match && match[2]
          ? Math.min(Number(match[2]), media.length - 1)
          : media.length - 1;
      if (start > end) return await route.fulfill({ status: 416, body: "" });
      await route.fulfill({
        status: match ? 206 : 200,
        contentType: "audio/wav",
        headers: {
          "accept-ranges": "bytes",
          "cache-control": "no-store",
          ...(match
            ? { "content-range": `bytes ${start}-${end}/${media.length}` }
            : {}),
        },
        body: media.subarray(start, end + 1),
      });
    } catch (error) {
      // Replacing an audio source legitimately aborts its held request.
      if (
        !/closed|disposed|cancel|handled|invalid interception/i.test(
          error.message
        )
      )
        throw error;
    }
  });
  const url = new URL("radio-session-fixture", base).href;
  await context.route(url, (route) =>
    route.fulfill({
      contentType: "text/html",
      body:
        '<!doctype html><meta charset="utf-8"><style>body{background:#182332;color:#eee;font:14px sans-serif}#radio-root{width:420px;margin:30px}canvas{max-width:100%}</style>' +
        '<main id="radio-root"></main>' +
        `<script>window.RadioTracks=${JSON.stringify(tracks)};</script>` +
        scripts
          .map((name) => `<script src="/assets/js/radio/${name}.js"></script>`)
          .join("") +
        `<script>
      const factory=RadioSignal.create;
      RadioSignal.create=function(){
        const signal=factory.apply(this,arguments);window.__signal=signal;
        for(const name of ['attach','unlock','tune','lock','stop','setVolume','destroy']){
          const method=signal[name];signal[name]=function(){
            __radioAudit.calls.push({name,time:performance.now(),args:[...arguments].filter(v=>typeof v==='number')});
            return method.apply(this,arguments);
          };
        }
        return signal;
      };
      window.radio=RadioReceiver.mount(document.querySelector('#radio-root'));
      radio.setCharacter('alice');
    </script>`,
    })
  );
  const page = await context.newPage();
  page.on("pageerror", (e) => control.errors.push(e.message));
  await page.goto(url);
  await page.locator(".radio-tuner").waitFor();
  return { page, context, control };
}
const current = (page) =>
  page.locator(".radio-tuner").getAttribute("data-radio-track");
const status = (page) => page.locator("[data-bgm-status]").textContent();
const playing = (page) =>
  page.waitForFunction(() => {
    const a = document.querySelector("[data-radio-audio]");
    return (
      a &&
      !a.paused &&
      a.currentTime > 1 &&
      document.querySelector(".radio-tuner").dataset.bgmState === "playing"
    );
  });
async function waitHeld(control) {
  for (let i = 0; i < 100 && !control.pending.length; i++)
    await new Promise((resolve) => setTimeout(resolve, 25));
  assert(
    control.pending.length,
    "Selection starts the media request while tuning is still active"
  );
}
function release(control) {
  control.hold = false;
  control.pending.splice(0).forEach((resolve) => resolve());
}
async function stopped(page, message) {
  await page.waitForFunction(() => {
    const a = document.querySelector("[data-radio-audio]");
    return (
      (!a || a.paused) &&
      document.querySelector(".radio-tuner").dataset.bgmTuning !== "true"
    );
  });
  assert.equal(
    await page.locator("[data-bgm-play]").getAttribute("aria-label"),
    "ラジオを再生",
    message
  );
}
async function resumesNear(page, action, message) {
  const audio = page.locator("[data-radio-audio]");
  const at = await audio.evaluate((a) => a.currentTime);
  await action();
  await playing(page);
  assert(
    await audio.evaluate((a, t) => a.currentTime >= t && a.currentTime < t + 3, at),
    message
  );
}

(async () => {
  const browser = await chromium.launch({
    channel: "chrome",
    headless: true,
    args: ["--mute-audio"],
  });
  try {
    const { page, context, control } = await fixture(browser);
    const strip = page.locator(".radio-tuner");
    const play = page.locator("[data-bgm-play]");
    const next = page.locator("[data-bgm-next]");
    const mute = page.locator("[data-bgm-mute]");
    const lyric = page.locator("[data-bgm-lyric]");
    const audio = page.locator("[data-radio-audio]");
    const first = await current(page);
    assert(catalog.some((t) => t.id === first));
    assert.equal(
      await page.locator("[data-bgm-title]").textContent(),
      catalog.find((t) => t.id === first).title
    );
    await page.evaluate(() => {
      radio.setCharacter("patchouli");
      radio.setCharacter("marisa");
    });
    assert.equal(
      await current(page),
      first,
      "Characters never assign a station, even before first playback"
    );
    assert.equal(await strip.getAttribute("data-bgm-character"), "marisa");
    assert.equal(await audio.count(), 0, "The radio remains opt-in");
    assert.equal(await strip.getAttribute("data-bgm-state"), "paused");
    assert.equal(await mute.getAttribute("aria-pressed"), "true", "Idle radio reads as silent");
    assert(await page.locator("[data-bgm-seek]").isDisabled());
    assert.equal(
      control.requests.length,
      0,
      "Idle radio makes no media request"
    );
    assert.equal(await page.evaluate(() => __radioAudit.sources.length), 0);
    assert.equal(
      await page.evaluate(() => __radioAudit.calls.filter((c) => c.name === "unlock").length),
      0,
      "Idle radio creates no AudioContext"
    );
    await page.waitForFunction(
      () => document.querySelector("[data-bgm-lyric]").dataset.lyricsState === "ready"
    );
    assert.equal(await lyric.textContent(), "テスト 0", "Bundled lyrics load without starting music");

    control.hold = true;
    await play.click();
    await waitHeld(control);
    assert.equal(
      await status(page),
      catalog.find((t) => t.id === first).intro,
      "Play announces the station intro"
    );
    assert.equal(await audio.getAttribute("preload"), "none");
    await page.waitForTimeout(1300);
    assert.equal(
      await strip.getAttribute("data-bgm-tuning"),
      "true",
      "Tuning survives a load longer than the old fixed 1.06 seconds"
    );
    assert.equal(await strip.getAttribute("data-bgm-state"), "loading");
    assert.equal(await page.locator("[data-radio-band]").textContent(), "SCAN");
    assert.equal(
      await page.evaluate(
        () => __radioAudit.calls.filter((c) => c.name === "lock").length
      ),
      0,
      "Loading cannot lock onto an unready source"
    );
    release(control);
    await playing(page);
    const entry = await audio.evaluate((a) => ({
      time: a.currentTime,
      duration: a.duration,
      volume: a.volume,
      muted: a.muted,
    }));
    assert(
      entry.time > 5 && entry.time < duration - 10,
      "New tracks enter at a cue or random interior position with a playable tail"
    );
    assert(Math.abs(entry.duration - duration) < 0.2);
    assert.equal(
      entry.volume,
      0.32,
      "Stored volume applies; crossfade gain never changes the media volume"
    );
    assert.equal(entry.muted, false);
    assert.equal(await mute.getAttribute("aria-pressed"), "false");
    await page.waitForFunction(
      () => document.querySelector(".radio-tuner").dataset.bgmTuning !== "true"
    );
    assert.equal(await page.locator("[data-radio-band]").textContent(), "FM");
    await page.waitForFunction(() => {
      const bins = new Uint8Array(32);
      __signal.frequencies(bins);
      return bins.some((value) => value > 0);
    });
    await page.waitForFunction(
      () => document.querySelector("[data-radio-spectrum]").dataset.state === "live"
    );
    assert.equal(
      await page.evaluate(() => __radioAudit.sources.length),
      1,
      "One media element has exactly one Web Audio source"
    );
    await page.waitForFunction(() => {
      const a = document.querySelector("[data-radio-audio]");
      return (
        document.querySelector("[data-bgm-lyric]").textContent ===
        "テスト " + Math.floor(a.currentTime / 5) * 5
      );
    });

    // Mute silences the element (and the spectrum) without pausing or losing volume.
    await mute.click();
    assert(await audio.evaluate((a) => a.muted && !a.paused));
    assert.equal(await mute.getAttribute("aria-pressed"), "true");
    assert.equal(await mute.getAttribute("aria-label"), "音声をオンにする");
    await page.waitForFunction(
      () => document.querySelector("[data-radio-spectrum]").dataset.state === "idle"
    );
    await play.click();
    await stopped(page, "Pause while muted");
    await play.click();
    await playing(page);
    assert(await audio.evaluate((a) => a.muted), "Mute persists across pause/resume");
    await mute.click();
    assert(await audio.evaluate((a) => !a.muted && a.volume === 0.32));
    assert.equal(await mute.getAttribute("aria-label"), "消音");
    await page.waitForFunction(
      () => document.querySelector("[data-radio-spectrum]").dataset.state === "live"
    );

    const beforeTheme = await audio.evaluate((a) => a.currentTime);
    await page.evaluate(() => {
      radio.setCharacter("alice");
      radio.setCharacter("patchouli");
    });
    assert.equal(await current(page), first);
    assert(
      await audio.evaluate(
        (a, t) => a.currentTime >= t && !a.paused,
        beforeTheme
      ),
      "Theme changes leave playback untouched"
    );
    await play.click();
    await stopped(page, "One Pause cancels both audio and tuning");
    await resumesNear(page, () => play.click(), "Resume does not pick a second cue");
    await page.locator("[data-bgm-seek]").fill("450");
    await page.waitForFunction(() => {
      const a = document.querySelector("[data-radio-audio]");
      return a.currentTime > 40 && a.currentTime < 44;
    });
    await page.waitForFunction(() =>
      /^0:4\d \/ 1:30$/.test(document.querySelector("[data-bgm-seek]").getAttribute("aria-valuetext"))
    );
    await page.waitForFunction(() => {
      const a = document.querySelector("[data-radio-audio]");
      return (
        document.querySelector("[data-bgm-lyric]").textContent ===
        "テスト " + Math.floor(a.currentTime / 5) * 5
      );
    });

    // The arcade, a hidden receiver and a hidden tab all rest the station.
    await page.evaluate(() => radio.setGameActive(true));
    await page.waitForFunction(
      () => document.querySelector("[data-radio-audio]").paused
    );
    assert.equal(await play.getAttribute("aria-label"), "ラジオを一時停止", "A rest keeps the listener's intent");
    await resumesNear(
      page,
      () => page.evaluate(() => radio.setGameActive(false)),
      "Battle handoff preserves radio position and intent"
    );
    await page.evaluate(() => radio.setVisible(false));
    await page.waitForFunction(() => document.querySelector("[data-radio-audio]").paused);
    await resumesNear(
      page,
      () => page.evaluate(() => radio.setVisible(true)),
      "setVisible(false) rests, setVisible(true) resumes in place"
    );
    await page.evaluate(() => {
      Object.defineProperty(document, "hidden", { configurable: true, value: true });
      document.dispatchEvent(new Event("visibilitychange"));
    });
    await page.waitForFunction(() => document.querySelector("[data-radio-audio]").paused);
    await resumesNear(
      page,
      () =>
        page.evaluate(() => {
          delete document.hidden;
          document.dispatchEvent(new Event("visibilitychange"));
        }),
      "A hidden tab rests the station and resumes in place"
    );

    const history = [await current(page)];
    for (let i = 0; i < 2; i++) {
      await next.click();
      await page.waitForFunction(
        (id) => document.querySelector(".radio-tuner").dataset.radioTrack !== id,
        history.at(-1)
      );
      const id = await current(page);
      assert.equal(await status(page), catalog.find((t) => t.id === id).intro);
      await playing(page);
      history.push(id);
    }
    assert.equal(
      new Set(history).size,
      3,
      "Shuffle traverses the available bag before repeating"
    );
    await page.locator("[data-bgm-prev]").click();
    await playing(page);
    assert.equal(
      await current(page),
      history[1],
      "Previous follows listening history rather than catalog order"
    );
    assert.equal(
      await page.evaluate(() => __radioAudit.sources.length),
      1,
      "Track changes reuse the native media graph"
    );

    // A native ended event advances to another playable station.
    const beforeEnd = await current(page);
    await audio.evaluate((a) => {
      a.currentTime = a.duration - 0.05;
    });
    await page.waitForFunction(
      (id) => document.querySelector(".radio-tuner").dataset.radioTrack !== id,
      beforeEnd
    );
    await playing(page);
    const afterEnd = await current(page);
    assert.notEqual(afterEnd, beforeEnd, "Ended advances to another station");
    assert.equal(
      await audio.getAttribute("src"),
      catalog.find((t) => t.id === afterEnd).src,
      "Ended loads the advanced station's recording"
    );

    control.hold = true;
    await next.click();
    await waitHeld(control);
    assert.equal(await strip.getAttribute("data-bgm-tuning"), "true");
    await play.click();
    await stopped(
      page,
      "Pause also works while the selected source is loading"
    );
    release(control);
    await page.waitForTimeout(400);
    assert(
      await audio.evaluate((a) => a.paused),
      "A late response must not override Pause"
    );
    await audio.evaluate((a) => a.dispatchEvent(new Event("playing")));
    await stopped(page, "A stale playing event is not fresh user intent");
    await play.click();
    await playing(page);

    control.hold = true;
    await next.click();
    await waitHeld(control);
    await page.evaluate(() => {
      document.querySelector("[data-bgm-next]").click();
      document.querySelector("[data-bgm-next]").click();
    });
    const last = await current(page);
    release(control);
    await playing(page);
    assert.equal(
      await audio.getAttribute("src"),
      catalog.find((t) => t.id === last).src,
      "Only the latest rapid selection becomes audible"
    );

    control.fail = true;
    await next.click();
    await page.waitForFunction(
      () => document.querySelector(".radio-tuner").dataset.bgmState === "error"
    );
    assert.equal(
      await strip.getAttribute("data-bgm-tuning"),
      "false",
      "Failure cannot leave infinite tuning noise"
    );
    assert(await audio.evaluate((a) => a.paused));
    assert.match(await status(page), /受信できませんでした/);
    assert.equal(await play.getAttribute("aria-label"), "ラジオを再試行");
    assert(await page.locator("[data-bgm-seek]").isDisabled());
    control.fail = false;
    await play.click();
    await playing(page);
    await play.click();
    await stopped(page, "Retry retains one-click pause");
    await page.waitForTimeout(250);
    assert.equal(
      await page.locator("[data-radio-spectrum]").getAttribute("data-state"),
      "idle"
    );
    assert.deepEqual(control.errors, []);

    await page.reload();
    await strip.waitFor();
    await page.waitForTimeout(300);
    assert.equal(
      await page.locator("[data-radio-audio]").count(),
      0,
      "A full reload never resumes music automatically"
    );
    assert.equal(await strip.getAttribute("data-bgm-state"), "paused");
    assert.deepEqual(control.errors, []);
    await context.close();

    // Unusable Web Audio: native media still plays; Unmute is an opt-in start and
    // a stored zero volume is restored to the default rather than staying silent.
    const blocked = await fixture(browser, { rejectContext: true, volume: "0" });
    assert.equal(await blocked.page.locator("[data-radio-audio]").count(), 0);
    await blocked.page.locator("[data-bgm-mute]").click();
    await playing(blocked.page);
    assert.equal(
      await blocked.page.locator("[data-radio-audio]").evaluate((a) => a.volume),
      0.28
    );
    assert.equal(
      await blocked.page.evaluate((key) => localStorage.getItem(key), VOLUME_KEY),
      "0.28"
    );
    assert.equal(
      await blocked.page.evaluate(() => __radioAudit.sources.length),
      0,
      "An unusable Web Audio graph must not capture and silence native media"
    );
    await blocked.page.waitForFunction(
      () => document.querySelector("[data-radio-spectrum]").dataset.state === "unavailable"
    );
    assert.deepEqual(blocked.control.errors, []);
    await blocked.context.close();

    // A browser autoplay refusal returns the receiver to an honest paused state.
    const refused = await fixture(browser, { blockPlay: true });
    await refused.page.locator("[data-bgm-play]").click();
    await refused.page.waitForFunction(
      () =>
        document.querySelector("[data-bgm-status]").textContent ===
        "再生ボタンを押すと、放送が始まります。"
    );
    await stopped(refused.page, "Autoplay refusal clears the request and tuning");
    assert.equal(await refused.page.locator(".radio-tuner").getAttribute("data-bgm-state"), "paused");
    assert(await refused.page.locator("[data-radio-audio]").evaluate((a) => a.paused));
    await refused.page.evaluate(() => {
      window.__blockPlay = false;
    });
    await refused.page.locator("[data-bgm-play]").click();
    await playing(refused.page);
    assert.deepEqual(refused.control.errors, []);
    await refused.context.close();

    // A catalog entry without a local recording disables playback controls.
    const gap = await fixture(browser, {
      tracks: [{ ...catalog[0], id: "radio-session-gap", src: "", lyrics: "" }],
    });
    assert.equal(await gap.page.locator(".radio-tuner").getAttribute("data-bgm-state"), "unavailable");
    for (const selector of ["[data-bgm-play]", "[data-bgm-mute]", "[data-bgm-seek]"])
      assert(await gap.page.locator(selector).isDisabled(), `${selector} is disabled`);
    assert.equal(await gap.page.locator(".radio-tuner__type").textContent(), "—");
    assert.equal(await gap.page.locator("[data-bgm-lyric]").textContent(), "歌詞は未登録");
    await gap.page.waitForTimeout(250);
    assert.equal(await gap.page.locator("[data-radio-audio]").count(), 0);
    assert.deepEqual(gap.control.requests, []);
    assert.deepEqual(gap.control.errors, []);
    await gap.context.close();
    console.log(
      "PASS: opt-in random radio, stored volume and mute, intro/status, character-independent history, load-spanning tuning, cue/fade/media volume, real spectrum, lyric clock, seek, game/visibility/hidden-tab rests, ended auto-advance, pause races, latest selection, failure/retry, reload silence, blocked-WebAudio fallback, autoplay refusal and unavailable sources."
    );
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
