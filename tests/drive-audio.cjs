// Run with Node and Playwright. Chrome renders the Web Audio graph, while
// station connections are simulated. No preview server or internet needed.
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || "playwright");
const assert = require("node:assert/strict");
const path = require("node:path");
const fs = require("node:fs");

(async () => {
  const browser = await chromium.launch({ channel: "chrome", headless: true });
  try {
    const page = await browser.newPage();
    page.setDefaultTimeout(6000);
    const errors = [], requests = [];
    page.on("pageerror", e => errors.push(e.message));
    await page.route("**/*", route => {
      const url = new URL(route.request().url());
      if (url.href === "http://localhost/") return route.fulfill({
        contentType: "text/html", body: '<meta charset="utf-8"><script src="/catalog.js"></script><button>Start</button>'
      });
      if (url.href === "http://localhost/catalog.js")
        return route.fulfill({ path: path.join(__dirname, "../assets/js/radio/catalog.js"), contentType: "text/javascript" });
      if (url.origin === "http://localhost" && /^\/assets\/music\/radio\/[a-z-]+\.mp3$/.test(url.pathname)) {
        requests.push(url.pathname);
        const data = fs.readFileSync(path.join(__dirname, "..", url.pathname));
        const from = Number(/bytes=(\d+)/.exec(route.request().headers().range)?.[1] || 0);
        return route.fulfill({ status: 206, contentType: "audio/mpeg", body: data.subarray(from),
          headers: { "Accept-Ranges": "bytes", "Content-Range": `bytes ${from}-${data.length-1}/${data.length}` } });
      }
      if (url.origin === "http://localhost" && ["/audio.js", "/tape.js", "/road.js"].includes(url.pathname))
        return route.fulfill({ path: path.join(__dirname, "../assets/js/drive", url.pathname), contentType: "text/javascript" });
      errors.push("Unexpected request " + url.href);
      return route.abort();
    });
    await page.goto("http://localhost/");
    await page.evaluate(async () => {
      const { DriveAudio } = await import("./audio.js");
      const { createDrive } = await import("./road.js");
      window.car = createDrive();
      window.players = [];
      window.Stream = class {
        constructor() { players.push(this); }
        play() { return new Promise((_, reject) => { this.fail = reject; }); }
        pause() { this.paused = true; }
        removeAttribute(name) { this[name] = ""; }
        load() {}
      };
      window.audio = new DriveAudio();
      audio.restoreTrack(RadioTracks.length - 1, 14);
      audio.setMix({ master: 1.5, music: 0.6, effects: 0.7 });
      document.querySelector("button").onclick = () => audio.unlock();
    });
    assert.deepEqual(await page.evaluate(() => [!!audio.ctx, audio.on, players.length]), [false, false, 0]);
    await page.click("button");
    await page.waitForFunction(() => audio.ctx?.currentTime > 0.03);
    await page.evaluate(() => {
      const monitor = bus => {
        const meter = audio.ctx.createAnalyser();
        meter.fftSize = 4096;
        bus.connect(meter);
        const frames = new Float32Array(meter.fftSize);
        return () => {
          meter.getFloatTimeDomainData(frames);
          return Math.sqrt(frames.reduce((sum, x) => sum + x*x, 0) / frames.length);
        };
      };
      window.rms = monitor(audio.master);
      window.glassRms = monitor(audio.room.glass);
      window.echoRms = monitor(audio.room.returnPath);
      window.ambientRms = monitor(audio.ambient.scene);
      audio.update(car);
    });
    // Even with the ignition off there is a quiet stereo bed. The city
    // emphasises low frequencies and the tunnel attenuates the open air.
    await page.waitForFunction(() => {
      audio.update(car);
      return rms() > 0.002 && rms() < 0.022 && audio.ambient.low.cutoff.value > 550;
    });
    await page.evaluate(() => { audio.cue("chime"); car.area.kind = "city"; });
    await page.waitForFunction(() => ambientRms() > 0.018);
    await page.waitForFunction(() => {
      audio.update(car);
      return audio.ambient.low.cutoff.value < 405 && ambientRms() < 0.015;
    });
    await page.evaluate(() => audio.cue("train"));
    await page.waitForFunction(() => ambientRms() > 0.02);
    await page.waitForFunction(() => {
      car.shadeTunnel = 1;
      audio.update(car);
      return audio.ambient.scene.gain.value < 0.055 && ambientRms() < 0.002;
    });
    await page.evaluate(() => {
      Object.assign(car, { running: true, speed: 74, v: 20, rpm: 3450, throttle: 0.4, shadeTunnel: 0 });
      audio.update(car);
    });
    const sound = () => page.waitForFunction(() => rms() > 0.001 && rms() < 0.45, null, { timeout: 3000 });
    const silence = () => page.waitForFunction(() => rms() < 0.00001, null, { timeout: 3000 });
    await sound();
    await page.evaluate(() => {
      Object.assign(car, { rain: 1, storm: 1, inside: true, shadeTunnel: 0.8, wipe: 0.66, horn: true, hazard: true,
        fan: 3, ac: true, windowOpen: 0.7, windowTarget: 1, war: 1,
        traffic: [{ d: 6, x: 1.5, v: -14 }, { d: -3, x: -3.2, v: 12 }] });
      audio.update(car);
      audio.fx("autoShift");
    });
    await page.waitForFunction(() => {
      audio.update(car);
      return audio.oncoming.motor.frequency.value > 162 &&
        audio.overtake.motor.frequency.value < 162 && audio.reflection.gain.value > 0.5 &&
        audio.wiper.gain.value > 0.01 && audio.glass.gain.value > 0.04;
    });
    await page.waitForFunction(() => {
      Object.assign(car, { inside: false, shadeTunnel: 0, windowOpen: 1, horn: false, time: 13.1 });
      audio.update(car);
      return audio.rain.gain.value > 0.05 && audio.draft.gain.value > 0.03 &&
        audio.glass.gain.value < 0.01 && audio.reflection.gain.value < 0.1 && audio.flash === 1;
    });
    await page.evaluate(() => audio.setMix({ effects: -0.5 }));
    await silence();
    assert.deepEqual(requests, []);
    assert.deepEqual(await page.evaluate(() => [audio.trackInfo === RadioTracks.at(-1), audio.trackTime,
      audio.track, audio.trackInfo.artist, audio.trackInfo.id]), [true, 14, "Moriya set 00 ReEdit ～ 封印されし神々",
      "凛 / クロネコラウンジ", "radio-moriya-sealed-gods"]);
    await page.evaluate(() => audio.toggleRadio());
    await page.waitForFunction(() => audio.trackTime > 14.1);
    await sound();
    assert.equal(requests[0], "/assets/music/radio/moriya-sealed-gods.mp3");
    // With the effects fader off, only the local recording can excite the
    // near glass and the more distant tunnel returns. Test a parked car too.
    await page.waitForFunction(() => {
      Object.assign(car, { running: false, speed: 0, windowOpen: 0, windowTarget: 0 });
      audio.update(car);
      return audio.room.exterior.frequency.value < 2600 && audio.room.glass.gain.value > 0.97 &&
        glassRms() > 0.0003 && echoRms() < 0.00001;
    });
    await page.waitForFunction(() => {
      Object.assign(car, { shadeTunnel: 0.5, windowOpen: 0.5, windowTarget: 0.5 });
      audio.update(car);
      return Math.abs(audio.room.exterior.frequency.value - 4800) < 120 &&
        Math.abs(audio.room.glass.gain.value - 0.53) < 0.035 &&
        Math.abs(audio.room.leak.gain.value - 0.134) < 0.02;
    });
    await page.waitForFunction(() => {
      Object.assign(car, { shadeTunnel: 1, windowOpen: 1, windowTarget: 1 });
      audio.update(car);
      return audio.room.exterior.frequency.value > 9300 && audio.room.glass.gain.value < 0.09 &&
        audio.room.wall.pan.value > 0.34 && audio.room.leak.gain.value > 0.95 && echoRms() > 0.0005;
    });
    await page.evaluate(() => audio.setMix({ music: 0 }));
    await page.waitForFunction(() => audio.music.gain.value < 0.002 && echoRms() > 0.0001);
    await silence();
    await page.evaluate(() => audio.setMix({ music: 0.6 }));
    await page.waitForFunction(() => {
      Object.assign(car, { shadeTunnel: 0, windowOpen: 0, windowTarget: 0 });
      audio.update(car);
      return glassRms() > 0.0003 && echoRms() < 0.00001;
    });
    await page.evaluate(() => { audio.setMix({ muted: true }); audio.pause(); });
    await page.waitForFunction(() => audio.ctx.state === "suspended" && !audio.tape.timer);
    const saved = await page.evaluate(() => audio.trackTime);
    await page.evaluate(() => audio.resume());
    await page.waitForFunction(t => audio.trackTime > t + 0.1, saved);
    await silence();
    await page.evaluate(() => audio.setMix({ muted: false }));
    await sound();
    // End a real recording, then cycle the whole library while paused.
    await page.evaluate(() => { audio.tape.player.currentTime = audio.tape.player.duration - 0.12; });
    await page.waitForFunction(() => audio.trackIndex === 0 && audio.trackTime > 0.05);
    assert.deepEqual(await page.evaluate(() => {
      audio.pause();
      const titles = RadioTracks.map(() => audio.nextTrack());
      return [audio.track, audio.trackIndex, titles.every((t, i) => t === RadioTracks[(i+1)%titles.length].title),
        audio.nextTrack(-1) === RadioTracks.at(-1).title, audio.selectTrack(0), audio.tape.active];
    }), ["斑にマーガレット", 0, true, true, "斑にマーガレット", false]);
    await page.evaluate(() => {
      audio.restoreTrack(RadioTracks.length - 1, 16);
      audio.selectTape();
      audio.resume();
      window.Audio = Stream;
    });
    await page.waitForFunction(() => audio.trackTime > 16.1);
    // Simulate stale play promises, a stream interruption and a failed station.
    await page.evaluate(() => {
      audio.tune(1);
      audio.tune(1);
      players[0].fail();
      players[1].onplaying();
      audio.changeVolume(-0.1);
    });
    assert.deepEqual(await page.evaluate(() => [audio.station, players[0].paused, players[0].src,
      audio.live.volume, audio.mix]), ["LISTEN.moe", true, "", 0.36,
      { master: 1, music: 0.5, effects: 0, muted: false }]);
    assert.equal(await page.evaluate(() => { audio.setMix({ muted: true }); return audio.live.muted; }), true);
    await page.evaluate(() => { audio.live.onwaiting(); audio.pause(); players[1].fail(); });
    assert.deepEqual(await page.evaluate(() => [audio.live, audio.timeout, !!audio.tape.timer]), [null, null, false]);
    await page.evaluate(() => { audio.resume(); audio.tune(1); audio.live.onerror(); });
    assert.deepEqual(await page.evaluate(() => [audio.station, audio.live, audio.fallback]), ["Night Tape", null, true]);
    await page.waitForFunction(() => audio.trackTime > 16.2);
    await page.evaluate(() => { audio.pause(); audio.resume(); });
    await page.waitForFunction(() => audio.ctx.state === "running");
    // Repeated waiting events must not extend a station's deadline forever.
    assert.deepEqual(await page.evaluate(() => {
      const setTimer = window.setTimeout;
      const timeouts = [];
      window.setTimeout = (fn, ms) => timeouts.push({ fn, ms });
      audio.tune(-1);
      audio.live.onwaiting();
      window.setTimeout = setTimer;
      timeouts[0].fn();
      return [timeouts.filter(t => t.ms === 8000).length, timeouts[0].ms, audio.station, audio.fallback];
    }), [1, 8000, "Night Tape", true]);
    // Stale callbacks cannot change a new song. One full round of failed
    // recordings stops playback instead of retrying indefinitely.
    assert.deepEqual(await page.evaluate(() => {
      const stale = audio.tape.player.onerror;
      audio.selectTrack(3);
      stale();
      const before = audio.trackIndex;
      audio.tape.player.onerror();
      const after = audio.trackIndex;
      for (let i = 1; i < RadioTracks.length; i++) audio.tape.player.onerror();
      return [before, after, audio.on, audio.tape.active];
    }), [3, 4, false, false]);
    await page.evaluate(() => { audio.destroy(); audio.resume(); });
    await page.waitForFunction(() => audio.ctx.state === "closed");
    assert.deepEqual(await page.evaluate(() => [players.length, audio.on, !!audio.tape.timer]), [5, false, false]);
    assert.deepEqual(errors, []);
    console.log("Drive audio passed · mixer, ambience, local deck, stream lifecycle");
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
