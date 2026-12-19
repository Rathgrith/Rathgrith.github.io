// Use the homepage's recordings, in catalog order. Keep one media element
// across songs so mobile browsers can reuse the original playback gesture.
export class NightTape {
  constructor(levels, unavailable) {
    this.tracks = window.RadioTracks || [];
    this.levels = levels;
    this.unavailable = unavailable;
    this.index = 0;
    this.position = 0;
    this.request = 0;
  }

  get track() { return this.tracks[this.index]; }
  get time() {
    return this.active && this.player.readyState ? this.player.currentTime : this.position;
  }

  restore(index, seconds = 0) {
    if (!Number.isInteger(index) || !this.tracks[index]) return false;
    this.stop(true);
    this.index = index;
    this.position = Number.isFinite(seconds) && seconds >= 0 && seconds < this.track.duration ? seconds : 0;
    return true;
  }

  seek(seconds) {
    if (!this.track || !Number.isFinite(seconds)) return;
    this.position = Math.max(0, Math.min(this.track.duration - .05, seconds));
    if ((this.active || this.retained) && this.player.readyState)
      this.player.currentTime = this.position;
  }

  // Read the same decoded music for the dashboard and the full tuner.
  // Group frequencies on a logarithmic scale instead of sampling the engine.
  spectrum(full = false) {
    if (!this.active || !this.analyser || this.player.paused || this.player.muted) return null;
    this.analyser.getByteFrequencyData(this.bins);
    let from = 1;
    for (let i = 0; i < this.edges.length; i++) {
      const end = this.edges[i];
      let peak = 0;
      for (let j = from; j < end; j++) peak = Math.max(peak, this.bins[j]);
      this.detail[i] = peak / 255;
      if (i % 3 === 2) this.bars[(i-2)/3] = Math.max(this.detail[i-2], this.detail[i-1], this.detail[i]);
      from = end;
    }
    return full ? this.detail : this.bars;
  }

  setLevel() {
    if (!this.player) return;
    const { master, music, muted } = this.levels;
    // Same-origin recordings use the game's mixer. Native volume is a
    // fallback for browsers without Web Audio or an external media base.
    this.player.muted = muted || !master || !music;
    this.player.volume = this.source ? 1 : master * music * 0.72;
  }

  start(bus) {
    if (!this.track) return this.unavailable("No local recordings");
    if (!this.player) {
      const player = this.player = new Audio();
      player.preload = "none";
      if (bus && new URL(this.track.src, location.href).origin === location.origin) {
        this.source = bus.context.createMediaElementSource(player);
        const trim = bus.context.createGain();
        trim.gain.value = 0.72;
        this.source.connect(trim).connect(bus);
        const analyser = this.analyser = bus.context.createAnalyser();
        analyser.fftSize = 2048;
        analyser.smoothingTimeConstant = .76;
        this.bins = new Uint8Array(analyser.frequencyBinCount);
        this.bars = new Float32Array(12);
        this.detail = new Float32Array(36);
        this.edges = Array.from(this.detail, (_, i) =>
          Math.min(this.bins.length, Math.max(i+2, Math.ceil(50 * 1.18 ** i * analyser.fftSize / bus.context.sampleRate))));
        trim.connect(analyser);
      }
    }
    this.setLevel();
    this.load(this.tracks.length);
  }

  load(remaining) {
    const player = this.player;
    const token = ++this.request;
    this.active = true;
    const ready = () => {
      clearTimeout(this.timer);
      this.timer = null;
    };
    // Skip a missing or stalled file. A completely unavailable library must
    // stop after one pass, and a late rejection cannot change the new song.
    const advance = (failed, error) => {
      if (token !== this.request) return;
      this.stop(true);
      if (error?.name === "NotAllowedError") return this.unavailable("Tap radio to play");
      if (failed && remaining === 1) return this.unavailable("Local recordings unavailable");
      this.index = (this.index + 1) % this.tracks.length;
      this.position = 0;
      this.load(failed ? remaining - 1 : this.tracks.length);
    };
    const waiting = () => {
      if (!this.timer) this.timer = setTimeout(() => advance(true), 15000);
    };
    player.onloadedmetadata = () => {
      if (token !== this.request || !this.position) return;
      player.currentTime = this.position < player.duration ? this.position : 0;
    };
    player.onwaiting = waiting;
    player.onplaying = ready;
    player.onerror = () => advance(true);
    player.onended = () => advance(false);
    if (!this.retained) player.src = this.track.src;
    this.retained = false;
    waiting();
    player.play().catch(error => advance(true, error));
  }

  stop(release = false) {
    if (!this.active && !(release && this.retained)) return;
    this.position = this.time;
    this.active = false;
    this.request++;
    clearTimeout(this.timer);
    this.timer = null;
    const player = this.player;
    player.onended = player.onerror = player.onwaiting = player.onplaying = player.onloadedmetadata = null;
    player.pause();
    // An idle, buffered file can resume without a second download or a
    // range request. Cancel any transfer still in progress on pause.
    this.retained = !release && player.networkState === player.NETWORK_IDLE &&
      player.readyState === player.HAVE_ENOUGH_DATA && !player.ended;
    if (this.retained) return;
    player.removeAttribute("src");
    player.load();
  }
}
