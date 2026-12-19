// One direct, listener-initiated connection to a station. Nothing is proxied or cached.
// Public players: stream.gensokyoradio.net, github.com/LISTEN-moe/documentation,
// and the HD playlist at www.animeradio.de/streams/hd.m3u.
const stations = [
  { name: "Night Tape", url: "", site: "" },
  { name: "Gensokyo Radio", url: "https://stream.gensokyoradio.net/1", site: "https://gensokyoradio.net/" },
  { name: "LISTEN.moe", url: "https://listen.moe/fallback", site: "https://listen.moe/" },
  { name: "AnimeRadio.de", url: "https://stream.animeradio.de/animeradio.mp3", site: "https://www.animeradio.de/en/" },
];

const unit = n => Math.max(0, Math.min(1, n));
const pitch = midi => 440 * 2 ** ((midi - 69) / 12);

function gain(bus, level = 0) {
  const node = bus.context.createGain();
  node.gain.value = level;
  node.connect(bus);
  return node;
}

function filter(bus, type, frequency) {
  const node = bus.context.createBiquadFilter();
  node.type = type;
  node.frequency.value = frequency;
  node.connect(bus);
  return node;
}

function oscillator(bus, type, frequency) {
  const node = bus.context.createOscillator();
  if (typeof type === "string") node.type = type;
  else node.setPeriodicWave(type);
  node.frequency.value = frequency;
  node.connect(bus);
  return node;
}

function noise(bus, buffer, type, frequency) {
  const node = bus.context.createBufferSource();
  node.buffer = buffer;
  node.loop = true;
  node.connect(filter(bus, type, frequency));
  return node;
}

// Short percussive envelope shared by instruments, switches and road effects.
function envelope(bus, time, duration, level) {
  const g = gain(bus);
  g.gain.setValueAtTime(0, time);
  g.gain.linearRampToValueAtTime(level, time + 0.005);
  g.gain.exponentialRampToValueAtTime(0.0001, time + duration);
  return g;
}

function tone(bus, at, type, hz, duration, level, slide = hz) {
  const n = oscillator(envelope(bus, at, duration, level), type, hz);
  n.frequency.setValueAtTime(hz, at);
  if (slide !== hz) n.frequency.exponentialRampToValueAtTime(slide, at + duration * 0.7);
  n.start(at);
  n.stop(at + duration);
}

function hiss(bus, buffer, at, hz, duration, level) {
  const n = noise(envelope(bus, at, duration, level), buffer, "bandpass", hz);
  n.start(at, Math.random() * buffer.duration);
  n.stop(at + duration);
}

// Night Tape: an original, procedurally played cassette. The bass note, four
// keyboard voices and a syncopated lead phrase are written in MIDI pitches.
const verse = [
  [41, 57, 60, 64, 67], [43, 55, 59, 62, 64],
  [40, 55, 59, 62, 66], [45, 55, 59, 60, 64],
  [38, 53, 57, 60, 64], [43, 53, 57, 59, 62],
  [36, 52, 55, 59, 62], [36, 52, 55, 58, 62],
];
const bridge = [
  [34, 53, 57, 60, 62], [33, 52, 55, 58, 61],
  [38, 53, 57, 60, 64], [43, 53, 57, 59, 62],
  [40, 55, 59, 62, 66], [45, 55, 59, 60, 64],
  [38, 53, 57, 60, 64], [43, 53, 57, 59, 62],
];
const phrases = [
  [76, 79, 81, 76, 72], [71, 74, 76, 71, 67],
  [71, 74, 78, 79, 83], [81, 76, 72, 71, 69],
  [69, 72, 76, 81, 79], [77, 74, 71, 69, 67],
  [64, 67, 71, 74, 76], [79, 82, 79, 76, 72],
];

function tapeStep(bus, buffer, step, at) {
  const bar = Math.floor(step / 16) % 32;
  const i = step % 16;
  const chord = (bar >= 16 && bar < 24 ? bridge : verse)[bar % 8];
  if (i === 0 || i === 8 || i === 11 || (i === 14 && bar % 2)) {
    tone(bus, at, "sine", 132, 0.27, 0.34, 34);
  }
  if (i === 4 || i === 12) {
    hiss(bus, buffer, at, 2200, 0.22, 0.19);
    tone(bus, at, "triangle", 202, 0.14, 0.1, 151);
  }
  if (!(i % 2) || (i === 13 && bar % 4 === 3)) {
    hiss(bus, buffer, at, 7200, i === 14 ? 0.2 : 0.064, i % 4 ? 0.07 : 0.04);
  }
  if ([0, 3, 6, 8, 10, 14].includes(i)) {
    const bass = chord[0] + (i === 6 || i === 10 ? 12 : i === 14 ? 7 : 0);
    tone(bus, at, "triangle", pitch(bass), i === 0 ? 0.52 : 0.29, 0.22);
  }
  if (i === 0 || i === 6 || i === 10) {
    for (let v = 1; v <= 4; v++) {
      tone(bus, at + v * 0.008, "sine", pitch(chord[v]), i === 0 ? 1.48 : 0.74, 0.073);
    }
  }
  const k = (bar % 2 ? [0, 2, 5, 9, 12] : [2, 5, 8, 10, 14]).indexOf(i);
  if (k < 0 || (bar % 8 === 7 && k > 2)) return;
  const note = (bar & 8) ? chord[[3, 4, 2, 3, 1][k]] + 12 :
    bar < 16 ? phrases[bar % 8][k] : chord[[1, 3, 2, 4, 3][k]] + 12;
  const freq = pitch(note);
  tone(bus, at, "triangle", freq, k === 4 ? 0.82 : 0.56, 0.12);
  tone(bus, at, "sine", freq * 2, 0.14, 0.031);
  tone(bus, at + 0.39, "triangle", freq, 0.44, 0.032);
}

export class DriveAudio {
  constructor(notice = () => {}) {
    this.notice = notice;
    this.stations = stations;
    this.on = this.paused = this.destroyed = this.fallback = false;
    this.volume = 0.45;
    this.index = this.step = 0;
  }

  get station() {
    return stations[this.fallback ? 0 : this.index].name;
  }

  unlock() {
    if (this.destroyed || this.paused) return;
    const Context = window.AudioContext || window.webkitAudioContext;
    if (!Context) return;
    if (!this.ctx) {
      try { this.ctx = new Context(); }
      catch { return; }
      const c = this.ctx;
      this.master = gain(c.destination, 0.68);
      this.buffer = c.createBuffer(1, c.sampleRate * 3, c.sampleRate);
      const samples = this.buffer.getChannelData(0);
      for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;

      this.engine = gain(this.master);
      this.intake = filter(this.engine, "lowpass", 310);
      // Crankshaft fundamental, with the strongest harmonic at twice crank speed.
      const wave = c.createPeriodicWave(new Float32Array(11),
        new Float32Array([0, 0.24, 1, 0.2, 0.72, 0.22, 0.5, 0.09, 0.36, 0.04, 0.17]));
      this.crank = oscillator(this.intake, wave, 14);
      this.crank.start();
      noise(gain(this.intake, 0.34), this.buffer, "lowpass", 540).start();
      this.wind = gain(this.master);
      this.rain = gain(this.master);
      // The driver's open window adds a second, right-biased path for the
      // weather. Closing it restores the original, centered cabin mix.
      const windowPan = c.createStereoPanner?.();
      if (windowPan) {
        windowPan.pan.value = 0.72;
        windowPan.connect(this.master);
      }
      this.draft = gain(windowPan || this.master);
      this.wind.connect(this.draft);
      this.rain.connect(this.draft);
      this.blower = gain(this.master);
      noise(this.blower, this.buffer, "lowpass", 980).start(0, 0.67);
      this.fanMotor = oscillator(gain(this.blower, 0.12), "sine", 83);
      this.fanMotor.start();
      this.gravel = gain(this.master);
      noise(this.wind, this.buffer, "lowpass", 820).start(0, 1);
      noise(this.rain, this.buffer, "bandpass", 2600).start(0, 2);
      noise(this.gravel, this.buffer, "bandpass", 180).start();
      this.horn = gain(this.master);
      for (const hz of [410, 510]) oscillator(this.horn, "triangle", hz).start();
      // A short, muffled reflection off the tunnel walls. Leave the radio dry.
      this.reflection = gain(this.master);
      const delay = c.createDelay();
      delay.delayTime.value = 0.094;
      delay.connect(filter(this.reflection, "lowpass", 1300));
      for (const bus of [this.engine, this.wind, this.horn]) bus.connect(delay);
      this.pan = c.createStereoPanner?.();
      this.pan?.connect(this.master);
      this.traffic = gain(this.pan || this.master);
      noise(this.traffic, this.buffer, "bandpass", 470).start(0, 1.5);
      this.passBy = oscillator(gain(this.traffic, 0.21), "triangle", 120);
      this.passBy.start();
      this.distant = gain(this.master);
      noise(this.distant, this.buffer, "lowpass", 143).start(0, 2.3);
      this.lastUpdate = -1;
    }
    if (this.ctx.state !== "running") this.ctx.resume().catch(() => {});
  }

  update(s) {
    if (!this.ctx || this.paused || this.destroyed) return;
    const now = this.ctx.currentTime;
    if (now - this.lastUpdate < 0.02) return;
    this.lastUpdate = now;
    const speed = unit(Math.abs(s.speed) / 120);
    const load = unit(s.throttle);
    const rpm = Math.max(650, s.rpm);
    // Ease back the sustained road sounds to let the little speakers through.
    const cabin = this.on ? 1 - 0.54 * unit(this.volume * 2) : 1;
    const jitter = Math.sin(31 * now) * 0.075 + Math.sin(13 * now) * 0.12;
    this.crank.frequency.setTargetAtTime(rpm / 60 + jitter, now, 0.045);
    this.intake.frequency.setTargetAtTime(220 + 470 * load + rpm * 0.06, now, 0.075);
    this.engine.gain.setTargetAtTime(s.running ? (0.105 + load * 0.085) * cabin : 0, now, 0.06);
    this.wind.gain.setTargetAtTime(0.22 * speed * cabin, now, 0.2);
    this.draft.gain.setTargetAtTime(0.55 * unit(s.windowOpen || 0), now, 0.08);
    const fan = unit((s.fan || 0) / 3);
    this.blower.gain.setTargetAtTime((0.11 * fan + (s.ac ? 0.036 : 0)) * cabin, now, 0.28);
    this.fanMotor.frequency.setTargetAtTime(83 + 79 * fan + (s.ac ? 9 : 0), now, 0.24);
    this.gravel.gain.setTargetAtTime(s.offroad ? 1.45 * speed : 0, now, 0.05);
    this.rain.gain.setTargetAtTime(s.inside ? 0 : 0.1 * unit(s.rain) * cabin, now, 0.35);
    this.horn.gain.setTargetAtTime(s.horn ? 0.112 : 0, now, 0.012);
    this.reflection.gain.setTargetAtTime(s.inside ? 0.52 : 0, now, 0.13);

    // The approaching car is higher in pitch than the same car receding.
    let nearest = null, z = 38;
    for (const car of s.traffic || []) {
      if (Math.abs(car.d - s.distance) < Math.abs(z)) {
        z = car.d - s.distance;
        nearest = car;
      }
    }
    let level = 0;
    if (nearest) {
      const closing = s.v - nearest.v;
      const radial = closing * z / Math.hypot(z, 3);
      this.passBy.frequency.setTargetAtTime(145 / (1 - radial / 343), now, 0.045);
      this.pan?.pan.setTargetAtTime((nearest.x - s.x) / Math.hypot(nearest.x - s.x, z, 2), now, 0.04);
      level = 0.42 * unit(Math.abs(closing) / 35) / (1 + z * z / 60);
    }
    this.traffic.gain.setTargetAtTime(level, now, 0.05);
    const signaling = !!(s.indicator || s.hazard);
    const blink = signaling && s.time % 1 < 0.55;
    if (signaling && blink !== this.blink) {
      hiss(this.master, this.buffer, now, blink ? 1620 : 960, 0.055, 0.12);
    }
    this.blink = blink;
    const returning = s.wipe >= 0.5;
    if (returning !== !!this.returning) {
      hiss(this.master, this.buffer, now, returning ? 830 : 630, 0.32, 0.075);
      tone(this.master, now, "sine", 155, 0.12, 0.028, 107);
    }
    this.returning = returning;

    // Keep the distant rumble behind the music. A single muted rising/falling
    // siren marks entry, with hysteresis so it won't repeat at the boundary.
    const war = unit(s.war || 0);
    const swell = 0.29 + 0.11 * Math.sin(now * 1.08) + 0.09 * Math.cos(now * 0.71);
    this.distant.gain.setTargetAtTime(war * war * swell * cabin, now, 0.29);
    if (war < 0.35) this.warned = false;
    if (war > 0.76 && !this.warned) {
      this.warned = true;
      const siren = gain(this.distant);
      siren.gain.setValueAtTime(0, now);
      siren.gain.linearRampToValueAtTime(0.084, now + 1.4);
      siren.gain.linearRampToValueAtTime(0, now + 4.6);
      const voice = oscillator(siren, "triangle", 293);
      voice.frequency.setValueAtTime(293, now);
      voice.frequency.linearRampToValueAtTime(465, now + 1.8);
      voice.frequency.linearRampToValueAtTime(261, now + 4.6);
      voice.start(now);
      voice.stop(now + 4.6);
    }
  }

  fx(name) {
    if (!this.ctx || this.paused || this.destroyed) return;
    const t = this.ctx.currentTime;
    const tap = (delay, hz, dur, amp) => hiss(this.master, this.buffer, t + delay, hz, dur, amp);
    const ping = (delay, hz, dur, amp, slide) => tone(this.master, t + delay, "sine", hz, dur, amp, slide);
    switch (name) {
      case "start":
        for (let i = 0; i < 4; i++) {
          tap(i * 0.082, 640, 0.13, 0.24);
          ping(i * 0.082, 65, 0.12, 0.17, 117);
        }
        ping(0.28, 128, 0.75, 0.16, 47);
        break;
      case "shift":
        tap(0, 790, 0.09, 0.3); tap(0.075, 416, 0.18, 0.47);
        ping(0.074, 180, 0.13, 0.15, 84);
        break;
      case "lighter":
        tap(0, 1500, 0.08, 0.24); ping(0.04, 420, 0.08, 0.065, 240);
        break;
      case "pop":
        tap(0, 2600, 0.135, 0.31); ping(0, 865, 0.145, 0.105, 510);
        tap(0.057, 520, 0.09, 0.34);
        break;
      case "chime":
        [659, 988, 1175].forEach((hz, i) => ping(i * 0.11, hz, 0.68, 0.12));
        break;
      case "hit":
        ping(0, 130, 0.4, 0.3, 32); tap(0, 440, 0.48, 0.82); tap(0.05, 2100, 0.18, 0.17);
        break;
      case "camera":
        tap(0, 1550, 0.11, 0.39); tap(0.115, 890, 0.14, 0.42);
        break;
      case "tune":
        tap(0, 2800, 0.28, 0.18); tap(0.065, 1190, 0.23, 0.16);
        break;
      default:
        tap(0, 2350, 0.055, 0.19); ping(0.018, 455, 0.065, 0.063, 235);
    }
  }

  toggleRadio() {
    this.on = !this.on;
    this.fx("click");
    this.playStation();
  }

  tune(delta) {
    this.index = (this.index + Math.sign(delta) + stations.length) % stations.length;
    this.on = true;
    this.fx("tune");
    this.playStation();
  }

  changeVolume(delta) {
    this.volume = unit(Math.round((this.volume + delta) * 100) / 100);
    if (this.tape) this.tape.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.03);
    if (this.live) this.setLiveLevel();
  }

  setLiveLevel() {
    // Mobile Safari can reserve volume for device controls but supports mute.
    this.live.muted = this.volume === 0;
    this.live.volume = this.volume * 0.62;
  }

  stopStation() {
    clearTimeout(this.timeout);
    clearInterval(this.timer);
    if (this.tape) {
      this.tape.disconnect();
      this.tape = null;
    }
    if (this.live) {
      const player = this.live;
      this.live = null;
      player.pause();
      player.removeAttribute("src");
      player.load();
    }
  }

  playTape() {
    if (!this.ctx) {
      this.notice("Audio unavailable");
      return;
    }
    const c = this.ctx;
    const tape = this.tape = gain(this.master, this.volume);
    const head = gain(tape, 1.45);
    let next = c.currentTime + 0.03;
    const tick = () => {
      if (this.tape !== tape) return;
      next = Math.max(next, c.currentTime);
      while (next < c.currentTime + 0.14) {
        tapeStep(head, this.buffer, this.step, next);
        next += 60 / 112 / 4 + (this.step % 2 ? -0.009 : 0.009);
        this.step = (this.step + 1) % 512;
      }
    };
    tick();
    this.timer = setInterval(tick, 60);
  }

  playStation() {
    this.stopStation();
    this.fallback = false;
    if (!this.on || this.paused || this.destroyed) return;
    this.unlock();
    const { name, url } = stations[this.index];
    if (!url) return this.playTape();

    // A new element identifies this tuning attempt. A superseded play promise,
    // error or stall cannot restart audio after a channel change or pause.
    const player = this.live = new Audio();
    const fail = () => {
      if (this.live !== player) return;
      this.stopStation();
      this.fallback = true;
      this.playTape();
      this.notice(name + " offline · Night Tape");
    };
    const wait = () => {
      if (this.live !== player) return;
      clearTimeout(this.timeout);
      this.timeout = setTimeout(fail, 8000);
    };
    player.onended = player.onerror = fail;
    player.onwaiting = wait;
    player.onplaying = () => {
      if (this.live === player) clearTimeout(this.timeout);
    };
    this.setLiveLevel();
    player.src = url;
    wait();
    player.play().catch(fail);
  }

  pause() {
    if (this.paused || this.destroyed) return;
    this.paused = true;
    this.stopStation();
    if (this.ctx) this.ctx.suspend().catch(() => {});
  }

  resume() {
    if (this.destroyed) return;
    const restart = this.paused;
    this.paused = false;
    this.unlock();
    if (restart) this.playStation();
  }

  destroy() {
    this.destroyed = true;
    this.on = false;
    this.stopStation();
    if (this.ctx) this.ctx.close().catch(() => {});
  }
}
