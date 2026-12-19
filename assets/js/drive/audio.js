import { NightTape } from "./tape.js";

// One direct, listener-initiated connection to a station. Nothing is proxied or cached.
// Public players: stream.gensokyoradio.net, github.com/LISTEN-moe/documentation,
// and the HD playlist at www.animeradio.de/streams/hd.m3u.
const stations = [
  { name: "Gensokyo Radio", url: "https://stream.gensokyoradio.net/1", site: "https://gensokyoradio.net/" },
  { name: "LISTEN.moe", url: "https://listen.moe/fallback", site: "https://listen.moe/" },
  { name: "AnimeRadio.de", url: "https://stream.animeradio.de/animeradio.mp3", site: "https://www.animeradio.de/en/" },
].map((station, i, list) => ({ ...station, frequency: (76 + 32 * (i + .5) / list.length).toFixed(1) }));

const unit = n => Math.max(0, Math.min(1, n));

// A steady engine and stationary controls need no fresh automation events.
const targets = new WeakMap();
function smooth(param, value, now, seconds) {
  const old = targets.get(param);
  if (seconds && (old === value || (value && Math.abs(old - value) < Math.abs(value) * 0.0005))) return;
  targets.set(param, value);
  if (!seconds) {
    // While suspended, apply menu settings before the first resumed sample.
    param.cancelScheduledValues(now);
    param.setValueAtTime(value, now);
    return;
  }
  param.setTargetAtTime(value, now, seconds);
}

function gain(bus, level = 0) {
  const node = bus.context.createGain();
  node.gain.value = level;
  node.connect(bus);
  return node;
}

function pan(bus, position) {
  const node = bus.context.createStereoPanner?.();
  if (!node) return bus;
  node.pan.value = position;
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

// Fixed propagation times keep pitch steady while the glass moves. Vary
// the energy entering each path, so the last echo can outlast a tunnel exit.
function bounce(source, destination, seconds, side, cutoff, level) {
  const delay = source.context.createDelay(0.4);
  delay.delayTime.value = seconds;
  const output = gain(pan(destination, side), level);
  source.connect(delay).connect(filter(output, "lowpass", cutoff));
}

function cabinSpace(master, effects, music) {
  const ctx = master.context;
  const exterior = filter(effects, "lowpass", 2400);
  exterior.Q.value = -4;
  // The close right window is beside the driver's ear. The dashboard and
  // opposite door still reflect sound when that window is completely down.
  const glass = gain(master, 1);
  const cabin = ctx.createBiquadFilter();
  cabin.type = "highpass";
  cabin.frequency.value = 180;
  effects.connect(cabin);
  music.connect(cabin);
  bounce(cabin, glass, .0037, .81, 7200, .115);
  bounce(cabin, glass, .0121, .36, 4200, .052);
  bounce(cabin, master, .0086, -.69, 5100, .081);

  // The exterior return runs through the effects fader. Local speakers
  // leak into the tunnel through the window, with a separate, quieter
  // return after the music fader. Native live streams stay off this graph.
  const reflection = ctx.createGain();
  reflection.gain.value = 0;
  const wall = pan(effects, .04);
  const tone = filter(wall, "lowpass", 1650);
  tone.Q.value = -4;
  bounce(reflection, tone, .043, -.65, 4200, .35);
  bounce(reflection, tone, .087, .71, 3300, .29);
  bounce(reflection, tone, .154, -.19, 1900, .16);
  bounce(reflection, tone, .264, .47, 1100, .077);
  const leak = ctx.createGain();
  leak.gain.value = 0;
  music.connect(leak);
  const returnPath = gain(master, 1);
  bounce(leak, returnPath, .056, .66, 3900, .127);
  bounce(leak, returnPath, .113, -.52, 2600, .077);
  bounce(leak, returnPath, .207, .43, 1550, .041);
  return { exterior, glass, reflection, tone, wall, leak, returnPath };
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

// Air moving through trees, surf and distant street noise share two bands
// of filtered white noise. Different loop rates keep the stereo field alive
// on long stops, without generating samples or new nodes on each update.
function landscape(bus, buffer) {
  const scene = gain(bus, 0.74);
  function layer(side, hz, offset, rate) {
    const level = gain(pan(scene, side));
    const color = filter(level, "lowpass", hz);
    color.Q.value = -3;
    const source = bus.context.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    source.playbackRate.value = rate;
    source.connect(color);
    source.start(0, offset);
    return { level: level.gain, cutoff: color.frequency };
  }
  return { scene, low: layer(-0.55, 640, 0.94, 0.83), air: layer(0.43, 2100, 2.12, 1.07) };
}

function updateLandscape(bed, s, now, speed, open, tunnel, cabin) {
  const kind = s.area?.kind;
  const city = kind === "city";
  const coast = kind === "water" || kind === "tropical" || kind === "bridge";
  const forest = kind === "forest" || kind === "fields";
  const fog = unit(s.fog || 0), snow = unit(s.snow || 0), dust = unit(s.dust || 0);
  const wet = unit(s.rain || 0), storm = unit(s.storm || 0);
  const swell = Math.sin(now * 0.89) * 0.22 + Math.cos(now * 0.36) * 0.16;
  const rustle = Math.sin(now * 1.51) * 0.14 + Math.sin(now * 0.68) * 0.22;
  const hush = 1 - 0.24 * unit(s.night || 0) - 0.21 * fog - 0.19 * snow;
  const low = city ? 0.113 : coast ? 0.091 * (1 + swell) : 0.064;
  const air = forest ? 0.054 * (1 + rustle) : coast ? 0.045 * (1 + swell) : 0.032;
  smooth(bed.scene.gain, cabin * (1 + 0.91 * open) * (1 - 0.42 * speed) *
    (1 - 0.955 * tunnel), now, 0.15);
  smooth(bed.low.cutoff, (city ? 335 : coast ? 620 : 490) * (1 - 0.28 * fog), now, 0.68);
  smooth(bed.air.cutoff, (forest ? 2550 : city ? 1290 : 1950) + wet * 1240 +
    dust * 490 - snow * 560 - fog * 420, now, 0.52);
  smooth(bed.low.level, low * hush + 0.056 * storm + 0.034 * fog, now, 0.53);
  smooth(bed.air.level, air * hush + 0.038 * wet + 0.026 * snow + 0.048 * dust, now, 0.43);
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

// A lane in each direction can be audible at once, even when overtaking.
function trafficVoice(bus, buffer, offset) {
  const side = pan(bus, 0);
  const level = gain(side);
  noise(level, buffer, "bandpass", 510).start(0, offset);
  const motor = oscillator(gain(level, 0.19), "triangle", 120);
  motor.start();
  return { side, level, motor };
}

function passBy(voice, car, s, exposure, now) {
  const { side, level, motor } = voice;
  if (!car) return smooth(level.gain, 0, now, 0.12);
  const x = car.x - s.x, z = car.d - s.distance;
  const range = Math.hypot(x, z, 2);
  const closing = s.v - car.v;
  const radial = closing * z / range;
  const pitch = car.type === "van" ? 117 : 162;
  smooth(motor.frequency, pitch / (1 - radial / 343), now, 0.036);
  if (side.pan) smooth(side.pan, x / range, now, 0.04);
  const approach = (0.054 + 0.38 * unit(Math.abs(closing) / 38)) / (1 + range * range / 78);
  smooth(level.gain, approach * exposure, now, 0.045);
}

export class DriveAudio {
  constructor(notice = () => {}) {
    this.notice = notice;
    this.stations = stations;
    this.on = this.paused = this.destroyed = this.fallback = false;
    this.levels = { master: 0.8, effects: 0.8, music: 0.5, muted: false };
    this.band = "tape";
    this.preset = -1;
    this.monitoring = false;
    this.tape = new NightTape(this.levels, message => {
      this.on = false;
      this.notice(message);
    });
  }

  get mix() { return { ...this.levels }; }
  get volume() { return this.levels.music; }
  get trackInfo() { return this.tape.track; }
  get track() { return this.trackInfo?.title || ""; }
  get trackIndex() { return this.tape.index; }
  get trackTime() { return this.tape.time; }

  setMix(options = {}) {
    for (const key of ["master", "music", "effects"]) {
      if (Number.isFinite(options?.[key])) this.levels[key] = unit(options[key]);
    }
    if (typeof options?.muted === "boolean") this.levels.muted = options.muted;
    if (this.ctx && !this.destroyed) {
      const now = this.ctx.currentTime;
      const fade = this.paused ? 0 : 0.012;
      smooth(this.master.gain, this.levels.muted ? 0 : this.levels.master, now, fade);
      smooth(this.effects.gain, this.monitoring ? 0 : this.levels.effects, now, fade);
      smooth(this.music.gain, this.levels.music, now, fade);
    }
    this.tape.setLevel();
    if (this.live) this.setLiveLevel();
  }

  get station() {
    return this.band === "fm" ? stations[this.preset].name : "Night Tape";
  }

  // A virtual dial, using the same 76–108 scale as the homepage.
  get frequency() {
    return stations[Math.max(0, this.preset)].frequency;
  }

  // Driving is paused while the tuner is open. Keep the transport and
  // cabin acoustics live, without leaving a frozen engine or horn droning.
  monitor(enabled) {
    this.monitoring = enabled;
    if (enabled && this.horn) smooth(this.horn.gain, 0, this.ctx.currentTime, 0.005);
    this.setMix();
  }

  unlock() {
    if (this.destroyed || this.paused) return;
    const Context = window.AudioContext || window.webkitAudioContext;
    if (!Context) return;
    if (!this.ctx) {
      try { this.ctx = new Context(); }
      catch { return; }
      const c = this.ctx;
      this.master = gain(c.destination, this.levels.muted ? 0 : this.levels.master);
      this.effects = gain(this.master, this.monitoring ? 0 : this.levels.effects);
      this.speaker = filter(this.master, "highshelf", 3100);
      this.music = gain(this.speaker, this.levels.music);
      this.room = cabinSpace(this.master, this.effects, this.music);
      this.reflection = this.room.reflection;
      const exterior = this.room.exterior;
      this.buffer = c.createBuffer(1, c.sampleRate * 3, c.sampleRate);
      const samples = this.buffer.getChannelData(0);
      for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
      this.ambient = landscape(exterior, this.buffer);

      this.engine = gain(exterior);
      this.intake = filter(filter(this.engine, "highpass", 33), "lowpass", 310);
      // Crankshaft fundamental, with the strongest harmonic at twice crank speed.
      const wave = c.createPeriodicWave(new Float32Array(11),
        new Float32Array([0, 0.24, 1, 0.2, 0.72, 0.22, 0.5, 0.09, 0.36, 0.04, 0.17]));
      this.crank = oscillator(this.intake, wave, 14);
      this.crank.start();
      noise(gain(this.intake, 0.42), this.buffer, "lowpass", 540).start();
      this.reverse = gain(exterior);
      this.gearWhine = oscillator(this.reverse, "triangle", 100);
      this.gearWhine.start();
      this.wind = gain(exterior);
      this.rain = gain(exterior);
      this.roof = [pan(this.rain, -0.65), pan(this.rain, 0.65)];
      this.nextDrop = 0;
      // The driver's open window adds a second, right-biased path for the
      // weather. Closing it restores the original, centered cabin mix.
      const windowPan = pan(this.effects, 0.72);
      this.draft = gain(windowPan);
      noise(this.draft, this.buffer, "bandpass", 1420).start(0, 1.3);
      this.glass = gain(windowPan);
      this.windowMotor = oscillator(gain(this.glass, 0.27), "triangle", 155);
      this.windowMotor.start();
      noise(this.glass, this.buffer, "bandpass", 570).start(0, 2.7);
      this.wiperPan = pan(this.effects, 0);
      this.wiper = gain(this.wiperPan);
      noise(this.wiper, this.buffer, "bandpass", 735).start(0, 1.8);
      this.blower = gain(this.effects);
      noise(this.blower, this.buffer, "lowpass", 980).start(0, 0.67);
      this.fanMotor = oscillator(gain(this.blower, 0.12), "sine", 83);
      this.fanMotor.start();
      this.gravel = gain(exterior);
      noise(this.wind, this.buffer, "lowpass", 820).start(0, 1);
      noise(this.rain, this.buffer, "bandpass", 2600).start(0, 2);
      noise(this.gravel, this.buffer, "bandpass", 180).start();
      this.spray = gain(exterior);
      noise(this.spray, this.buffer, "bandpass", 1200).start(0, 0.4);
      this.horn = gain(exterior);
      for (const hz of [410, 510]) oscillator(this.horn, "triangle", hz).start();
      this.traffic = gain(exterior, 1);
      this.oncoming = trafficVoice(this.traffic, this.buffer, 1.5);
      this.overtake = trafficVoice(this.traffic, this.buffer, 0.3);
      for (const bus of [this.engine, this.wind, this.horn, this.traffic, this.spray]) bus.connect(this.reflection);
      this.distant = gain(exterior);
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
    // Lift off during the shift instead of tracking the free-revving clutch.
    const changing = s.shift > 0 && s.gear !== 0;
    const load = changing ? 0 : unit(s.throttle);
    if (!changing || !this.lastRpm) this.lastRpm = Math.max(650, s.rpm);
    const rpm = this.lastRpm * (changing ? 0.91 : 1);
    const cabin = this.on ? 1 - 0.54 * unit(this.volume * 2) : 1;
    const jitter = Math.sin(31 * now) * 0.075 + Math.sin(13 * now) * 0.12;
    smooth(this.crank.frequency, rpm / 60 + jitter, now, 0.045);
    smooth(this.intake.frequency, 190 + 490 * load + rpm * 0.052, now, 0.075);
    const motor = (changing ? 0.052 : 0.104 + load * 0.072) * cabin;
    smooth(this.engine.gain, s.running ? motor : 0, now, 0.06);
    smooth(this.gearWhine.frequency, 128 + speed * 1500, now, 0.045);
    smooth(this.reverse.gain, s.gear === -1 ? 0.032 * unit(speed * 8) * cabin : 0, now, 0.06);

    const open = unit(s.windowOpen || 0);
    const tunnel = unit(s.shadeTunnel ?? Number(!!s.inside));
    updateLandscape(this.ambient, s, now, speed, open, tunnel, cabin);
    const { exterior, glass, tone: wallTone, wall, leak } = this.room;
    smooth(exterior.frequency, 2400 * 4 ** open, now, 0.064);
    smooth(glass.gain, 1 - .94 * open, now, 0.055);
    smooth(this.speaker.gain, .45 - 1.85 * open, now, 0.082);
    smooth(this.reflection.gain, tunnel * (.62 + .46 * open), now, 0.076);
    smooth(wallTone.frequency, 1650 + 4200 * open, now, 0.082);
    if (wall.pan) smooth(wall.pan, .04 + .32 * open, now, 0.078);
    smooth(leak.gain, tunnel * (.025 + .975 * open * open), now, 0.083);
    const rain = (1 - tunnel) * unit(s.rain);
    const dust = (1 - tunnel) * unit(s.dust || 0);
    const snow = (1 - tunnel) * unit(s.snow || 0);
    const gust = 0.86 + 0.12 * Math.sin(2.2 * now) + 0.06 * Math.cos(3.6 * now);
    const weather = speed * (1 - snow * 0.32) + dust * 0.48 + snow * 0.21;
    smooth(this.wind.gain, 0.22 * weather * cabin * (0.8 + 0.2 * gust), now, 0.24);
    smooth(this.draft.gain, open * (0.19 * weather * gust + 0.076 * rain) * cabin, now, 0.1);
    smooth(this.rain.gain, (0.105 + 0.034 * unit(s.storm || 0)) * rain * cabin, now, 0.28);
    const runoff = unit((s.wet || 0) - 0.75 * (s.frost || 0) - rain) * (1 - tunnel);
    smooth(this.spray.gain, (0.18 * rain + 0.082 * runoff) * speed * cabin, now, 0.48);
    // Sparse drops tapping the roof stand out most clearly while parked.
    if (rain > 0.12 && now >= this.nextDrop && !this.levels.muted && this.levels.effects) {
      const side = this.roof[Math.random() < 0.5 ? 0 : 1];
      const hz = 485 + Math.random() * 620;
      const level = (0.14 + Math.random() * 0.22) * (1 - 0.58 * speed);
      hiss(side, this.buffer, now, hz * 2.8, 0.082, level * 2);
      tone(side, now, "sine", hz, 0.094, level, hz * 0.68);
      this.nextDrop = now + (0.055 + Math.random() * 0.31) / rain;
    }
    const rolling = Math.abs((s.windowTarget ?? open) - open) > 0.001;
    smooth(this.glass.gain, rolling ? 0.088 : 0, now, 0.034);
    smooth(this.windowMotor.frequency, (s.windowTarget ? 163 : 138) + open * 18, now, 0.06);
    if (this.rolling && !rolling) tone(this.effects, now, "sine", 104, 0.19, 0.09, 53);
    this.rolling = rolling;

    const fan = unit((s.fan || 0) / 3);
    smooth(this.blower.gain, (0.11 * fan + (s.ac ? 0.036 : 0)) * cabin, now, 0.28);
    smooth(this.fanMotor.frequency, 83 + 79 * fan + (s.ac ? 9 : 0), now, 0.24);
    smooth(this.gravel.gain, s.offroad ? 0.88 * speed * gust : 0, now, 0.05);
    smooth(this.horn.gain, s.horn ? 0.112 : 0, now, 0.012);

    let approaching, passing, ahead = 42, beside = 32;
    for (const car of s.traffic || []) {
      const z = Math.abs(car.d - s.distance);
      if (car.v < 0 && z < ahead) {
        ahead = z;
        approaching = car;
      } else if (car.v >= 0 && z < beside) {
        beside = z;
        passing = car;
      }
    }
    const exposure = (1 + open * 0.42 + rain * 0.17) * (0.46 + cabin * 0.54);
    passBy(this.oncoming, approaching, s, exposure, now);
    passBy(this.overtake, passing, s, exposure, now);

    const signaling = !!(s.indicator || s.hazard);
    const blink = signaling && s.time % 1 < 0.55;
    if (signaling && blink !== this.blink) {
      hiss(this.effects, this.buffer, now, blink ? 1620 : 960, 0.055, 0.12);
    }
    this.blink = blink;
    const sweep = Math.sin((s.wipe || 0) * Math.PI * 2);
    smooth(this.wiper.gain, Math.abs(sweep) * (0.072 - rain * 0.026) * cabin, now, 0.05);
    if (this.wiperPan.pan) smooth(this.wiperPan.pan, ((s.wiper || 0) - 0.5) * 0.74, now, 0.05);
    const returning = s.wipe >= 0.5;
    if (returning !== !!this.returning) {
      hiss(this.wiperPan, this.buffer, now, returning ? 830 : 630, 0.21, 0.068 * cabin);
      tone(this.wiperPan, now, "sine", returning ? 160 : 139, 0.13, 0.034 * cabin, 99);
    }
    this.returning = returning;

    // Thunder follows the lightning in view.js, with a second, quieter roll.
    const flash = Math.floor(s.time / 13);
    if (s.storm > 0.3 && !s.inside && s.time % 13 < 0.47 && flash !== this.flash) {
      this.flash = flash;
      hiss(exterior, this.buffer, now + 0.72, 125, 2.8, 0.65 * s.storm * cabin);
      hiss(exterior, this.buffer, now + 1.02, 81, 3.2, 0.42 * s.storm * cabin);
    }

    // Keep the distant rumble behind the music. A single muted rising/falling
    // siren marks entry, with hysteresis so it won't repeat at the boundary.
    const war = unit(s.war || 0);
    const swell = 0.29 + 0.11 * Math.sin(now * 1.08) + 0.09 * Math.cos(now * 0.71);
    smooth(this.distant.gain, war * war * swell * cabin * (1 - .76 * tunnel) * (1 + .28 * open), now, 0.29);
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

  // Roadside events are heard through the window, independently of the
  // dashboard chimes. Their entire envelopes use the audio clock.
  cue(name) {
    if (!this.ctx || this.paused || this.destroyed || this.levels.muted ||
        !this.levels.effects || !this.levels.master) return;
    const at = this.ctx.currentTime;
    if (name === "chime") {
      const bell = pan(this.ambient.scene, -0.38);
      for (const [t, hz, level] of [[0, 987.8, .11], [.16, 1318.5, .083], [.44, 1174.7, .067]]) {
        tone(bell, at+t, "sine", hz, 1.7, level);
        tone(bell, at+t, "sine", hz * 2.71, .56, level * .19);
      }
    } else if (name === "train") {
      const track = pan(this.ambient.scene, .2);
      if (track.pan) {
        track.pan.setValueAtTime(.2, at);
        track.pan.linearRampToValueAtTime(.86, at + 1.78);
      }
      const whistle = gain(track);
      for (const [t, level] of [[0,0],[.13,.077],[.55,.063],[.74,.012],[.81,.058],[1.2,.04],[1.64,0]])
        whistle.gain.linearRampToValueAtTime(level, at+t);
      for (const hz of [247, 370]) {
        const voice = oscillator(whistle, "triangle", hz);
        voice.frequency.setValueAtTime(hz, at);
        voice.frequency.linearRampToValueAtTime(hz*.93, at+1.6);
        voice.start(at);
        voice.stop(at+1.65);
      }
      for (let i=0; i<4; i++) {
        const t = at + .32 + i*.36;
        hiss(track, this.buffer, t, 280, .32, .19);
        hiss(track, this.buffer, t+.094, 630, .2, .11);
      }
    }
  }

  fx(name) {
    if (!this.ctx || this.paused || this.destroyed || this.levels.muted || !this.levels.effects) return;
    const t = this.ctx.currentTime;
    const tap = (delay, hz, dur, amp) => hiss(this.effects, this.buffer, t + delay, hz, dur, amp);
    const ping = (delay, hz, dur, amp, slide) => tone(this.effects, t + delay, "sine", hz, dur, amp, slide);
    switch (name) {
      case "start":
        for (let i = 0; i < 4; i++) {
          tap(i * 0.082, 640, 0.13, 0.24);
          ping(i * 0.082, 65, 0.12, 0.17, 117);
        }
        ping(0.28, 128, 0.75, 0.16, 47);
        break;
      case "stop":
        tap(0, 1980, 0.06, 0.16); ping(0.032, 94, 0.47, 0.13, 32);
        tap(0.17, 240, 0.24, 0.24);
        break;
      case "autoShift":
        tap(0.06, 380, 0.23, 0.15); ping(0.098, 134, 0.18, 0.058, 71);
        break;
      case "shift":
        tap(0, 790, 0.09, 0.26); tap(0.075, 416, 0.18, 0.4);
        ping(0.074, 180, 0.13, 0.136, 84);
        break;
      case "eject":
        ping(0, 344, 0.54, 0.048, 458); tap(0, 1190, 0.62, 0.12);
        tap(0.29, 1900, 0.116, 0.22); ping(0.3, 239, 0.14, 0.075, 149);
        break;
      case "window":
        tap(0, 1190, 0.084, 0.24); ping(0, 370, 0.1, 0.064, 280);
        break;
      case "lock":
        tap(0, 1050, 0.14, 0.28); ping(0.03, 238, 0.15, 0.1, 123);
        tap(0.11, 480, 0.14, 0.37); ping(0.11, 132, 0.18, 0.124, 82);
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
    if (this.destroyed) return;
    this.on = !this.on;
    this.fx("click");
    this.playStation();
  }

  tune(delta) {
    if (this.destroyed || !Number.isFinite(delta) || !delta) return this.station;
    const from = this.preset < 0 && delta < 0 ? 0 : this.preset;
    return this.selectStation((from + Math.sign(delta) + stations.length) % stations.length);
  }

  selectStation(index = Math.max(0, this.preset)) {
    if (this.destroyed || !Number.isInteger(index) || !stations[index]) return this.station;
    if (this.band === "fm" && this.on && index === this.preset) return this.station;
    this.preset = index;
    this.band = "fm";
    this.on = true;
    this.fx("tune");
    this.playStation();
    return this.station;
  }

  restoreTrack(index, time) {
    if (this.destroyed || !this.tape.restore(index, time)) return;
    if (this.band === "tape") this.on = false;
  }

  selectTape() {
    if (this.destroyed || (this.band === "tape" && this.on)) return this.track;
    this.band = "tape";
    this.on = true;
    this.playStation();
    return this.track;
  }

  selectTrack(index) {
    if (this.destroyed || !this.tape.restore(index)) return this.track;
    this.band = "tape";
    this.on = true;
    this.playStation();
    return this.track;
  }

  nextTrack(delta = 1) {
    const count = this.tape.tracks.length;
    if (this.band !== "tape" || !count || !Number.isFinite(delta) || !delta) return this.track;
    return this.selectTrack((this.trackIndex + count + Math.sign(delta)) % count);
  }

  seek(seconds) {
    if (!this.destroyed && this.band === "tape") this.tape.seek(seconds);
  }

  changeVolume(delta) {
    this.setMix({ music: Math.round((this.volume + delta) * 100) / 100 });
  }

  setLiveLevel() {
    // Mobile Safari reserves volume for device controls, but supports mute.
    const volume = this.levels.master * this.volume * 0.72;
    this.live.muted = this.levels.muted || !volume;
    this.live.volume = volume;
  }

  stopStation() {
    clearTimeout(this.timeout);
    this.timeout = null;
    this.tape.stop(this.destroyed);
    if (this.live) {
      const player = this.live;
      this.live = null;
      player.onwaiting = player.onplaying = player.onended = player.onerror = null;
      player.pause();
      player.removeAttribute("src");
      player.load();
    }
  }

  playTape() {
    this.tape.start(this.music);
  }

  playStation() {
    this.stopStation();
    this.fallback = false;
    if (!this.on || this.paused || this.destroyed) return;
    this.unlock();
    if (this.band === "tape") return this.playTape();
    const { name, url } = stations[this.preset];

    // A new element identifies this tuning attempt. A superseded play promise,
    // error or stall cannot restart audio after a channel change or pause.
    const player = this.live = new Audio();
    const fail = () => {
      if (this.live !== player) return;
      this.stopStation();
      this.band = "tape";
      this.fallback = true;
      this.playTape();
      this.notice(name + " offline · Night Tape");
    };
    const wait = () => {
      if (this.live !== player || this.timeout) return;
      this.timeout = setTimeout(fail, 8000);
    };
    player.onended = player.onerror = fail;
    player.onwaiting = wait;
    player.onplaying = () => {
      if (this.live !== player) return;
      clearTimeout(this.timeout);
      this.timeout = null;
    };
    this.setLiveLevel();
    player.src = url;
    wait();
    player.play().catch(fail);
  }

  pause() {
    if (this.paused || this.destroyed) return;
    this.paused = true;
    // Save the local playhead and release any live or file request.
    this.stopStation();
    if (this.ctx) {
      smooth(this.horn.gain, 0, this.ctx.currentTime, 0.001);
      this.ctx.suspend().catch(() => {});
    }
  }

  resume() {
    if (this.destroyed) return;
    const restart = this.paused;
    this.paused = false;
    this.unlock();
    if (restart && this.on) {
      if (this.band === "tape") this.playTape();
      else this.playStation();
    }
  }

  destroy() {
    if (this.destroyed) return;
    this.destroyed = true;
    this.on = false;
    this.stopStation();
    if (this.ctx) this.ctx.close().catch(() => {});
  }
}
