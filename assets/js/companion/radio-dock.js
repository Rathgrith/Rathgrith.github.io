/* The radio on pages other than the Playground: the station strip stays in the
   page (the pinned rail from 1000px, after the document on phones), with two
   buttons into the Playground's arcade and weather. One dock outlives soft navigation,
   so a playing station keeps playing from page to page. */
(function () {
  if (document.body.dataset.playgroundStandalone === "true" || !window.CompanionBGM) return;
  var dock = document.createElement("section");
  dock.className = "classic-radio-dock";
  dock.id = "site-radio";
  dock.lang = "ja";
  dock.setAttribute("aria-label", "幻想郷ラジオ");
  var radio = window.CompanionBGM.mount(dock, { inline: true });
  var playground = window.SiteAssets.url("/playground/");
  // The arcade and the weather share the control row as two icon buttons.
  var links = document.createElement("nav");
  links.className = "classic-radio-dock__links";
  links.setAttribute("aria-label", "Playground");
  links.innerHTML =
    '<a href="' + playground + '?open=danmaku" data-full-navigation title="弾幕に挑戦（Playground）"><span aria-hidden="true">✦</span><span class="visually-hidden">弾幕に挑戦</span></a>' +
    '<a href="' + playground + '?open=weather" data-full-navigation title="天気（Playground）">' +
    '<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true" shape-rendering="crispEdges"><path fill="currentColor" d="M7 0h2v2H7zM7 14h2v2H7zM0 7h2v2H0zM14 7h2v2h-2zM2 2h2v2H2zM12 2h2v2h-2zM2 12h2v2H2zM12 12h2v2h-2zM5 4h6v1h1v6h-1v1H5v-1H4V5h1z"/></svg><span class="visually-hidden">天気</span></a>';
  dock.querySelector(".vn-bgm").appendChild(links);
  radio.setCharacter(document.documentElement.getAttribute("data-live2d-character"));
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
