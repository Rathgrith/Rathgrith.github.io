/* A brief entrance covers font and portrait swaps; it never holds the page for long. */
(function () {
  "use strict";
  var overlay = document.getElementById("home-loading-screen");
  if (!overlay) return;
  var main = document.getElementById("main");
  var loader = overlay.querySelector("[data-loading-min-ms]");
  var minimumMs = Number(loader.dataset.loadingMinMs);
  var hidden = false;
  var minimumElapsed = false;
  var assetsReady = false;
  var minimumTimer;
  var deadline;
  var finishing = false;
  if (main) main.setAttribute("aria-busy", "true");
  overlay.classList.add("is-visible");
  if (window.PrayerLoader) window.PrayerLoader.start(loader);
  // Time spent parsing before the first paint does not count as visible time.
  var firstFrame = requestAnimationFrame(function () {
    minimumTimer = setTimeout(function () {
      minimumElapsed = true;
      if (assetsReady) complete();
    }, minimumMs);
    deadline = setTimeout(complete, 900);
  });

  // Fill the rest of the bar, then dismiss. Input still dismisses at once.
  function complete() {
    if (hidden || finishing) return;
    finishing = true;
    clearTimeout(minimumTimer);
    clearTimeout(deadline);
    if (window.PrayerLoader) window.PrayerLoader.finish(loader).then(hide);
    else hide();
  }
  function hide() {
    if (hidden) return;
    hidden = true;
    if (window.PrayerLoader) window.PrayerLoader.stop(loader);
    cancelAnimationFrame(firstFrame);
    clearTimeout(minimumTimer);
    clearTimeout(deadline);
    overlay.classList.add("is-hidden");
    document.body.classList.remove("home-loading");
    if (main) main.setAttribute("aria-busy", "false");
    document.removeEventListener("pointerdown", hide, true);
    document.removeEventListener("keydown", hide, true);
    setTimeout(function () {
      overlay.remove();
    }, matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 160);
  }
  function ready() {
    if (hidden) return;
    var portrait = document.querySelector(
      '.author__avatar-link[data-avatar-character="' +
        document.documentElement.dataset.live2dCharacter +
        '"] img'
    );
    var assets = [];
    if (portrait && portrait.decode) assets.push(portrait.decode());
    // Only the preloaded UI font; the 0.9MB Japanese pixel font loads behind the page.
    if (document.fonts) assets.push(document.fonts.load('16px "W95FA"'));
    Promise.allSettled(assets).then(function () {
      assetsReady = true;
      if (minimumElapsed) complete();
    });
  }
  document.addEventListener("pointerdown", hide, true);
  document.addEventListener("keydown", hide, true);
  document.addEventListener("site:before-content-replace", hide, { once: true });
  window.addEventListener("pageshow", function (event) {
    if (event.persisted) hide();
  });
  if (document.readyState === "loading")
    document.addEventListener("DOMContentLoaded", ready, { once: true });
  else ready();
})();
