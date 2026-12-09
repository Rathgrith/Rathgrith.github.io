/* The radio on every page: the station strip stays in the page (the pinned
   rail from 1000px, after the document on phones), with two buttons that open
   the arcade and weather windows. One dock outlives soft navigation,
   so a playing station keeps playing from page to page. */
(function () {
  if (!window.CompanionBGM) return;
  var dock = document.createElement("section");
  dock.className = "classic-radio-dock";
  dock.id = "site-radio";
  dock.lang = "ja";
  dock.setAttribute("aria-label", "幻想郷ラジオ");
  var radio = window.CompanionBGM.mount(dock, { inline: true });
  // The arcade and the weather share the control row as two buttons that
  // open their windows (site/float-window.js).
  var links = document.createElement("div");
  links.className = "classic-radio-dock__links";
  links.setAttribute("role", "group");
  links.setAttribute("aria-label", "アプリ");
  links.innerHTML =
    '<button type="button" data-float-open="arcade" title="弾幕遊戯"><span aria-hidden="true">✦</span><span class="visually-hidden">弾幕遊戯</span></button>' +
    '<button type="button" data-float-open="weather" title="天気観測">' +
    '<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true" shape-rendering="crispEdges"><path fill="currentColor" d="M7 0h2v2H7zM7 14h2v2H7zM0 7h2v2H0zM14 7h2v2h-2zM2 2h2v2H2zM12 2h2v2h-2zM2 12h2v2H2zM12 12h2v2h-2zM5 4h6v1h1v6h-1v1H5v-1H4V5h1z"/></svg><span class="visually-hidden">天気観測</span></button>';
  dock.querySelector(".vn-bgm").appendChild(links);
  radio.setCharacter(document.documentElement.getAttribute("data-live2d-character"));
  // The arcade rests the station while a run is open (danmaku/window.js).
  window.SiteRadio = radio;
  document.addEventListener("site:character-change", function (event) {
    radio.setCharacter(event.detail.id);
  });

  var desktop = matchMedia("(min-width: 1000px)");
  function place() {
    var slot = document.querySelector(desktop.matches ? "[data-radio-dock]" : "[data-radio-dock-mobile]");
    dock.hidden = !slot;
    if (!slot) {
      // A page without a slot keeps the station playing out of sight.
      if (dock.parentNode !== document.body) document.body.appendChild(dock);
      return;
    }
    if (dock.parentNode === slot) return;
    var focused = dock.contains(document.activeElement) ? document.activeElement : null;
    slot.appendChild(dock);
    if (focused) focused.focus({ preventScroll: true });
  }
  document.addEventListener("site:before-content-replace", function () {
    dock.hidden = true;
    document.body.appendChild(dock);
  });
  document.addEventListener("site:content-updated", place);
  desktop.addEventListener("change", place);
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", place, { once: true });
  else place();
})();
