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
