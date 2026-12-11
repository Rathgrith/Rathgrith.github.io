/* Desktop rails fit the window's height. Each pinned rail (rail.css) is
   measured against the space under the window top; while its content is
   taller, the next least important part folds away, in this order:
     count   the Gallery's photo counts
     lyric   the tuner's lyric line
     dial    the tuner's dial scale (the needle stays on the meter)
     tight   tighter rail spacing
     compact the page's navigation in shorter rows (the Gallery's
             collections in two columns); navigation never folds away
     place   the profile's location line
     links   the profile's link toolbar (the desktop icons keep the links)
   Only then, on very short windows or at high zoom, does the portrait shrink
   (to no less than 128px). A fitted rail never shows a scrollbar
   (data-rail-fit="fit"): one appearing for a frame while content changes
   would narrow the whole rail. The name, the page navigation and the radio
   controls never fold. Folds are listed in the rail's data-rail-fold. Without
   script, or if a rail still cannot fit, it scrolls. */
(function () {
  "use strict";
  var LADDER = ["count", "lyric", "dial", "tight", "compact", "place", "links"];
  var desktop = matchMedia("(min-width: 1000px)");
  var RAILS = ".home-page .classic-profile-rail, .classic-gallery-rail, .classic-index-rail, .classic-rail-panel.classic-pinned-rail";
  var pending = 0, fitting = false;

  function overflow(rail) {
    return rail.scrollHeight - rail.clientHeight > 1;
  }
  function fit(rail) {
    rail.removeAttribute("data-rail-fold");
    rail.style.removeProperty("--rail-portrait");
    if (!desktop.matches || getComputedStyle(rail).position !== "sticky") {
      rail.removeAttribute("data-rail-fit");
      return;
    }
    rail.setAttribute("data-rail-fit", "fit");
    var folds = [];
    for (var i = 0; i < LADDER.length && overflow(rail); i += 1) {
      folds.push(LADDER[i]);
      rail.setAttribute("data-rail-fold", folds.join(" "));
    }
    // Last resort, on very short windows (or high zoom): the portrait gives
    // up exactly the height still missing, down to 128px.
    var portrait = rail.querySelector(".profile_box .author__avatar");
    if (overflow(rail) && portrait) {
      folds.push("portrait");
      rail.setAttribute("data-rail-fold", folds.join(" "));
      for (var pass = 0; pass < 3 && overflow(rail); pass += 1) {
        var width = portrait.getBoundingClientRect().width;
        var target = Math.max(128, Math.floor(width - (rail.scrollHeight - rail.clientHeight) - 1));
        if (target >= width) break;
        rail.style.setProperty("--rail-portrait", target + "px");
      }
    }
    if (overflow(rail)) rail.setAttribute("data-rail-fit", "scroll");
  }
  function fitAll() {
    pending = 0;
    fitting = true;
    document.querySelectorAll(RAILS).forEach(fit);
    fitting = false;
  }
  function schedule() {
    if (!pending && !fitting) pending = requestAnimationFrame(fitAll);
  }

  // Content that changes size later (the radio dock, portraits, lyrics,
  // fonts) and the window's own height both trigger a new fit.
  var observer = window.ResizeObserver ? new ResizeObserver(schedule) : null;
  function watch() {
    if (!observer) return;
    observer.disconnect();
    document.querySelectorAll(RAILS).forEach(function (rail) {
      Array.prototype.forEach.call(rail.children, function (child) { observer.observe(child); });
    });
    var panel = document.querySelector(".classic-rail-panel");
    if (panel) Array.prototype.forEach.call(panel.children, function (child) { observer.observe(child); });
    var radio = document.getElementById("site-radio");
    if (radio) observer.observe(radio);
  }
  function refresh() {
    watch();
    schedule();
  }
  window.addEventListener("resize", schedule);
  desktop.addEventListener("change", schedule);
  window.addEventListener("load", refresh);
  document.addEventListener("site:content-updated", function () { requestAnimationFrame(refresh); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(schedule);
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", refresh, { once: true });
  else refresh();
  window.SiteRailFit = { refresh: refresh };
})();
