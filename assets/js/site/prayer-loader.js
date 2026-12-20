/* 少女祈祷中… progress: blocks fill toward 90% while waiting, then finish()
   fills the rest one block per frame and holds the full bar before resolving,
   so the bar always completes before its surface is dismissed. */
(function () {
  "use strict";
  var STEP_MS = 16;   // one block per frame when finishing
  var HOLD_MS = 120;  // the full bar stays visible this long
  var TAU_MS = 400;   // waiting curve: 63% of the cap after TAU_MS
  var CAP = 0.9;
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
  var state = new WeakMap();

  function total(loader) {
    return Number(getComputedStyle(loader).getPropertyValue("--count")) || 18;
  }
  function get(loader) {
    var s = state.get(loader);
    if (!s) state.set(loader, (s = { filled: 0, frame: 0 }));
    return s;
  }
  function set(loader, s, filled) {
    if (s.filled === filled) return;
    s.filled = filled;
    loader.style.setProperty("--filled", String(filled));
  }
  function stop(loader) {
    if (!loader) return;
    var s = get(loader);
    cancelAnimationFrame(s.frame);
    if (s.resolve) { s.resolve(); s.resolve = null; }
  }
  function start(loader) {
    if (!loader) return;
    stop(loader);
    var s = get(loader), count = total(loader), began = performance.now();
    set(loader, s, 0);
    if (reduce.matches) { set(loader, s, Math.floor(count * CAP)); return; }
    (function tick(now) {
      var target = Math.floor(count * CAP * (1 - Math.exp(-(now - began) / TAU_MS)));
      if (target > s.filled) set(loader, s, target);
      s.frame = requestAnimationFrame(tick);
    })(began);
  }
  function finish(loader) {
    if (!loader) return Promise.resolve();
    stop(loader);
    var s = get(loader), count = total(loader);
    // A reduced-motion or background page completes at once: there is nothing to watch.
    if (reduce.matches || document.hidden) {
      set(loader, s, count);
      return Promise.resolve();
    }
    return new Promise(function (resolve) {
      var last = performance.now(), fullAt = 0;
      s.resolve = resolve;
      (function tick(now) {
        if (s.filled < count) {
          if (now - last >= STEP_MS) { set(loader, s, s.filled + 1); last = now; }
        } else if (!fullAt) fullAt = now;
        if (fullAt && now - fullAt >= HOLD_MS) { s.resolve = null; resolve(); return; }
        s.frame = requestAnimationFrame(tick);
      })(last);
    });
  }
  window.PrayerLoader = { start: start, finish: finish, stop: stop };
})();
