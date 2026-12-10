/* The 幻想郷ラジオ receiver strip (radio/dock.js places it in every page).
   Opt-in local recordings through native audio (radio/audio.js), FM tuning
   noise and a live 32-band spectrum (radio/signal.js), the synced lyric line
   (radio/lyrics.js), seek, previous / play / next and mute. Nothing plays
   until its Play or Unmute; a hidden tab or an open arcade run rests it.
   Battle music is separate (danmaku/audio.js). */
(function () {
  "use strict";
  var instance;
  function icon(path) {
    return (
      '<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" focusable="false" shape-rendering="crispEdges"><path fill="currentColor" d="' +
      path +
      '"/></svg>'
    );
  }
  var icons = {
    play: icon("M4 2h2v2h2v2h2v1h2v2h-2v1H8v2H6v2H4z"),
    pause: icon("M3 3h3v10H3zM10 3h3v10h-3z"),
    muted: icon("M1 6h3V4h2V2h2v12H6v-2H4v-2H1zM10 5h2v2h2V5h2v2h-2v2h2v2h-2V9h-2v2h-2V9h2V7h-2z"),
    sound: icon("M1 6h3V4h2V2h2v12H6v-2H4v-2H1zM10 5h2v6h-2zM12 2h2v3h2v6h-2v3h-2v-3h2V5h-2z"),
    retry: icon("M4 2h8v2h2v3h2v2h-6V3H4v2H2v6h2v2h8v2H4v-2H2v-2H0V5h2V3h2z"),
  };
  var VOLUME_KEY = "site-companion-bgm-volume";

  function mount(root) {
    if (instance) return instance;
    var playlist = window.RadioTracks;
    var strip = document.createElement("section");
    strip.className = "vn-bgm";
    strip.setAttribute("aria-label", "幻想郷ラジオ");
    strip.innerHTML =
      '<div class="vn-bgm-deck">' +
      '<span class="vn-bgm-track"><span class="vn-bgm-label">BGM：</span><span data-bgm-title></span><span class="vn-bgm-type" aria-hidden="true">FM</span></span>' +
      '<span class="vn-bgm-lyrics"><span class="vn-bgm-lyrics-label">歌詞</span><span data-bgm-lyric>歌詞は未登録</span></span>' +
      '<div class="vn-radio-spectrum"><span aria-hidden="true">SIGNAL</span><canvas data-radio-spectrum width="288" height="12" role="img" aria-label="受信音声の周波数スペクトラム"></canvas><span data-radio-band aria-hidden="true">FM</span></div>' +
      "</div>" +
      '<div class="vn-bgm-transport"><time data-bgm-time aria-hidden="true">0:00</time><input type="range" data-bgm-seek aria-label="再生位置" min="0" max="1000" value="0" disabled></div>' +
      '<div class="vn-bgm-main">' +
      '<button type="button" class="vn-bgm-button" data-bgm-prev aria-label="前の曲">' + icon("M2 3h2v10H2zM12 3h2v10h-2v-2h-2V9H8V7h2V5h2z") + "</button>" +
      '<button type="button" class="vn-bgm-button" data-bgm-play aria-label="ラジオを再生">' + icons.play + "</button>" +
      '<button type="button" class="vn-bgm-button" data-bgm-next aria-label="次の曲">' + icon("M12 3h2v10h-2zM2 3h2v2h2v2h2v2H6v2H4v2H2z") + "</button>" +
      '<button type="button" class="vn-bgm-button" data-bgm-mute aria-label="消音" aria-pressed="true">' + icons.muted + "</button>" +
      "</div>" +
      '<p class="visually-hidden" data-bgm-status role="status" aria-live="polite"></p>' +
      '<div data-radio-player hidden></div>';
    root.appendChild(strip);

    var lyrics = window.RadioLyrics.mount(strip.querySelector("[data-bgm-lyric]"));
    var play = strip.querySelector("[data-bgm-play]"),
      mute = strip.querySelector("[data-bgm-mute]"),
      seek = strip.querySelector("[data-bgm-seek]"),
      title = strip.querySelector("[data-bgm-title]"),
      status = strip.querySelector("[data-bgm-status]"),
      spectrum = strip.querySelector("[data-radio-spectrum]"),
      spectrumContext = spectrum.getContext("2d");
    var signal = window.RadioSignal.create();
    var player = null,
      ready = false,
      connecting = false,
      loading = false,
      failed = false,
      needsLoad = true,
      selected = Math.floor(Math.random() * playlist.length);
    var requested = false,
      visible = true,
      game = false,
      programmaticPause = false;
    var volume = 0.28,
      muted = false;
    var tuneBeforePlay = false,
      tuning = false,
      lockTimer = 0,
      connectionTimer = 0,
      trackTimer = 0,
      epoch = 0;
    var bag = [],
      history = [];
    var spectrumData = new Uint8Array(512),
      peaks = new Float32Array(32),
      spectrumFrame = 0,
      spectrumTime = 0;
    var reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
    try {
      var stored = localStorage.getItem(VOLUME_KEY);
      if (stored !== null && Number.isFinite(Number(stored)))
        volume = Math.max(0, Math.min(1, Number(stored)));
    } catch (_) {}

    function available(index) {
      return !!playlist[index == null ? selected : index].src;
    }
    function nextAvailable(direction) {
      if (direction < 0) {
        while (history.length) {
          var previous = history.pop();
          if (available(previous)) return previous;
        }
        return selected;
      }
      bag = bag.filter(function (index) {
        return index !== selected && available(index);
      });
      if (!bag.length) {
        playlist.forEach(function (_, index) {
          if (index !== selected && available(index)) bag.push(index);
        });
        for (var i = bag.length - 1; i > 0; i--) {
          var j = Math.floor(Math.random() * (i + 1)),
            swap = bag[i];
          bag[i] = bag[j];
          bag[j] = swap;
        }
      }
      return bag.length ? bag.pop() : selected;
    }
    // A new track starts at an energetic catalog cue or a random interior point.
    function cueFor(track) {
      var duration = track.duration || 240;
      var low = Math.min(25, duration * 0.16);
      var high = Math.max(low, duration - Math.max(24, duration * 0.15));
      var candidates = (track.cueStarts || []).filter(function (time) {
        return Number.isFinite(time) && time >= low && time <= high;
      });
      return candidates.length && Math.random() < 0.65
        ? candidates[Math.floor(Math.random() * candidates.length)]
        : low + Math.random() * (high - low);
    }
    function allowed() {
      return requested && available() && visible && !game && !document.hidden;
    }
    function applyAudioSettings() {
      signal.setVolume(muted ? 0 : volume);
      if (!ready) return;
      player.setVolume(Math.round(volume * 100));
      if (muted) player.mute();
      else player.unMute();
    }

    // FM noise covers loading and the opening seek, then fades into the song.
    function stopTuning() {
      clearTimeout(lockTimer);
      lockTimer = 0;
      tuning = false;
      signal.stop();
    }
    function playTuning() {
      if (!allowed() || (tuning && !lockTimer)) return;
      clearTimeout(lockTimer);
      lockTimer = 0;
      tuning = true;
      signal.tune(muted ? 0 : volume);
    }
    function lockStation() {
      clearTimeout(trackTimer);
      trackTimer = 0;
      tuneBeforePlay = false;
      if (!tuning) return;
      signal.lock();
      clearTimeout(lockTimer);
      lockTimer = setTimeout(function () {
        lockTimer = 0;
        tuning = false;
        update();
      }, 1500);
    }
    function watchLoading() {
      if (trackTimer) return;
      trackTimer = setTimeout(function () {
        trackTimer = 0;
        if (allowed() && loading) fail();
      }, 20000);
    }

    function drawSpectrum(time) {
      spectrumFrame = 0;
      var active = allowed() && !muted && volume > 0 &&
        (tuning || (ready && player.getPlayerState() === 1));
      var live = active && signal.frequencies(spectrumData);
      spectrum.dataset.state = live ? (tuning ? "tuning" : "live") : active ? "unavailable" : "idle";
      strip.querySelector("[data-radio-band]").textContent = tuning ? "SCAN" : "FM";
      if (time - spectrumTime >= (reducedMotion.matches ? 125 : 33) || !active) {
        spectrumTime = time;
        var ctx = spectrumContext,
          h = spectrum.height;
        ctx.clearRect(0, 0, spectrum.width, h);
        for (var i = 0; i < 32; i++) {
          var from = Math.max(1, Math.floor((80 * Math.pow(150, i / 32)) / (signal.sampleRate() / 1024)));
          var to = Math.max(from + 1, Math.floor((80 * Math.pow(150, (i + 1) / 32)) / (signal.sampleRate() / 1024)));
          var energy = 0;
          if (live) for (var j = from; j < Math.min(to, 512); j++) energy += spectrumData[j] / 255;
          energy /= Math.max(1, Math.min(to, 512) - from);
          var rows = Math.min(6, Math.round(energy * 6));
          peaks[i] = active ? Math.max(rows, peaks[i] - 0.24) : 0;
          for (var row = 0; row < 6; row++) {
            ctx.fillStyle = row < rows ? (row > 3 ? "#e8c282" : "#abc49a") : "#313b35";
            ctx.fillRect(i * 9, h - (row + 1) * 2, 6, 1);
          }
          if (peaks[i] > 0) {
            ctx.fillStyle = "#ddd6ae";
            ctx.fillRect(i * 9, h - Math.ceil(peaks[i]) * 2, 6, 1);
          }
        }
      }
      if (active) spectrumFrame = requestAnimationFrame(drawSpectrum);
    }
    function pausePlayer() {
      if (!ready) return;
      programmaticPause = true;
      player.pauseVideo();
    }
    function clock(seconds) {
      seconds = Math.max(0, Math.floor(seconds || 0));
      return Math.floor(seconds / 60) + ":" + String(seconds % 60).padStart(2, "0");
    }
    function metadata() {
      var track = playlist[selected];
      strip.querySelector(".vn-bgm-type").textContent =
        !track.src ? "—" : track.kind === "SONG" ? "MP3" : track.kind === "XFD" ? "XFD" : "試聴";
      title.textContent = track.title;
      title.title = track.title + " · " + track.artist;
      lyrics.setTrack(track.id, track.lyrics);
      strip.dataset.radioTrack = track.id;
    }
    function update() {
      var playing = ready && player.getPlayerState() === 1 && allowed();
      var supported = available();
      var silent = muted || !volume || !requested;
      strip.dataset.bgmState = !supported
        ? "unavailable"
        : failed
          ? "error"
          : loading && requested
            ? "loading"
            : playing
              ? "playing"
              : "paused";
      strip.dataset.bgmTuning = String(tuning);
      if (!spectrumFrame) drawSpectrum(performance.now());
      play.innerHTML = failed ? icons.retry : requested ? icons.pause : icons.play;
      play.setAttribute("aria-label", failed ? "ラジオを再試行" : requested ? "ラジオを一時停止" : "ラジオを再生");
      mute.innerHTML = silent ? icons.muted : icons.sound;
      mute.setAttribute("aria-pressed", String(silent));
      mute.setAttribute("aria-label", silent ? "音声をオンにする" : "消音");
      play.disabled = mute.disabled = !supported;
      var duration = ready && !needsLoad ? player.getDuration() || 0 : 0;
      var current = ready && !needsLoad ? player.getCurrentTime() || 0 : 0;
      lyrics.setTime(current);
      seek.disabled = !duration || failed || tuneBeforePlay;
      seek.value = duration ? Math.round((current / duration) * 1000) : 0;
      seek.setAttribute("aria-valuetext", clock(current) + " / " + clock(duration));
      strip.querySelector("[data-bgm-time]").textContent = clock(current);
    }
    function announce(text) {
      if (status.textContent !== text) status.textContent = text;
    }
    function fail() {
      clearTimeout(connectionTimer);
      clearTimeout(trackTimer);
      trackTimer = 0;
      stopTuning();
      loading = connecting = requested = false;
      failed = true;
      pausePlayer();
      announce("受信できませんでした。別の曲を選んでください。");
      update();
    }
    function startTrack() {
      if (!ready || !allowed()) return;
      if (needsLoad) {
        loading = true;
        needsLoad = false;
        watchLoading();
        player.loadVideoById({ videoId: playlist[selected].id, startSeconds: cueFor(playlist[selected]) });
      } else player.playVideo();
      update();
    }
    function connect() {
      if (connecting || player) return;
      connecting = loading = true;
      var token = ++epoch;
      update();
      player = new window.RadioAudio.Player(strip.querySelector("[data-radio-player]"), {
        events: {
          onReady: function (event) {
            if (token !== epoch) return;
            player = event.target;
            clearTimeout(connectionTimer);
            connecting = loading = false;
            ready = true;
            player.setSignal(signal);
            applyAudioSettings();
            sync();
          },
          onStateChange: function (event) {
            if (!ready || token !== epoch) return;
            if (event.data === 0 && allowed()) {
              choose(nextAvailable(1));
              return;
            }
            if (event.data === 1) {
              loading = false;
              // Playback callbacks acknowledge a request; they never undo a Pause.
              if (allowed()) {
                programmaticPause = false;
                lockStation();
              } else pausePlayer();
            }
            if (event.data === 2) {
              loading = false;
              if (!programmaticPause && allowed() && !needsLoad) {
                requested = false;
                clearTimeout(trackTimer);
                trackTimer = 0;
                stopTuning();
              }
              programmaticPause = false;
            }
            if (event.data === 3 && allowed()) {
              loading = true;
              playTuning();
              watchLoading();
            }
            update();
          },
          onError: function () {
            if (token === epoch) fail();
          },
          onAutoplayBlocked: function () {
            if (token !== epoch) return;
            requested = loading = false;
            clearTimeout(trackTimer);
            trackTimer = 0;
            stopTuning();
            announce("再生ボタンを押すと、放送が始まります。");
            update();
          },
        },
      });
      connectionTimer = setTimeout(function () {
        if (!ready && token === epoch) fail();
      }, 15000);
    }
    function sync() {
      if (!allowed()) {
        stopTuning();
        clearTimeout(trackTimer);
        trackTimer = 0;
        pausePlayer();
        update();
        return;
      }
      if (needsLoad || tuneBeforePlay || loading) playTuning();
      if (!ready) {
        connect();
        update();
        return;
      }
      startTrack();
    }
    function destroyPlayer() {
      ++epoch;
      clearTimeout(connectionTimer);
      clearTimeout(trackTimer);
      trackTimer = 0;
      stopTuning();
      if (player) player.destroy();
      player = null;
      ready = connecting = loading = programmaticPause = false;
      needsLoad = true;
    }
    function choose(index, remember) {
      if (failed && !ready) destroyPlayer();
      stopTuning();
      clearTimeout(trackTimer);
      trackTimer = 0;
      if (remember !== false && selected !== index) history.push(selected);
      selected = (index + playlist.length) % playlist.length;
      needsLoad = true;
      failed = false;
      tuneBeforePlay = requested;
      loading = false;
      if (ready) pausePlayer();
      if (!available()) requested = false;
      announce(playlist[selected].intro || playlist[selected].title);
      metadata();
      sync();
    }
    function start() {
      if (!available()) return;
      requested = true;
      signal.unlock();
      if (failed) {
        destroyPlayer();
        failed = false;
      }
      tuneBeforePlay = needsLoad;
      announce(playlist[selected].intro || playlist[selected].title);
      sync();
    }

    play.addEventListener("click", function () {
      if (requested) {
        requested = false;
        sync();
      } else start();
    });
    strip.querySelector("[data-bgm-prev]").addEventListener("click", function () {
      choose(nextAvailable(-1), false);
    });
    strip.querySelector("[data-bgm-next]").addEventListener("click", function () {
      choose(nextAvailable(1));
    });
    mute.addEventListener("click", function () {
      if (!requested || !volume) {
        muted = false;
        if (!volume) {
          volume = 0.28;
          try {
            localStorage.setItem(VOLUME_KEY, String(volume));
          } catch (_) {}
        }
        applyAudioSettings();
        if (!requested) {
          start();
          return;
        }
      } else {
        muted = !muted;
        applyAudioSettings();
      }
      update();
    });
    seek.addEventListener("input", function () {
      if (ready && !seek.disabled)
        player.seekTo((Number(seek.value) / 1000) * player.getDuration(), true);
      update();
    });
    document.addEventListener("visibilitychange", sync);
    window.addEventListener("pagehide", function () {
      requested = false;
      sync();
    });
    setInterval(function () {
      if (ready && !document.hidden) update();
    }, 200);

    instance = {
      setCharacter: function (id) {
        strip.dataset.bgmCharacter = id;
      },
      setVisible: function (value) {
        if (visible !== value) {
          visible = value;
          sync();
        }
      },
      // The arcade rests the station while a run is open (danmaku/window.js).
      setGameActive: function (value) {
        if (game !== value) {
          game = value;
          sync();
        }
      },
    };
    metadata();
    update();
    return instance;
  }
  window.RadioReceiver = { mount: mount };
})();
