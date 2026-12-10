/* The radio on every page: the station strip stays in the page (the pinned
   rail from 1000px, after the document on phones), with two buttons that open
   the arcade and weather windows. One dock outlives soft navigation,
   so a playing station keeps playing from page to page. */
(function () {
  if (!window.RadioReceiver) return;
  var dock = document.createElement("section");
  dock.className = "classic-radio-dock classic-groupbox";
  dock.id = "site-radio";
  dock.lang = "ja";
  dock.setAttribute("aria-labelledby", "site-radio-title");
  dock.innerHTML = '<h2 class="classic-groupbox__legend" id="site-radio-title">幻想郷ラジオ</h2>';
  var radio = window.RadioReceiver.mount(dock);
  // The arcade and the weather share the key row as two pixel-icon buttons
  // that open their windows (site/float-window.js).
  var links = document.createElement("div");
  links.className = "classic-radio-dock__links";
  links.setAttribute("role", "group");
  links.setAttribute("aria-label", "アプリ");
  [["arcade", "弾幕遊戯"], ["weather", "天気観測"]].forEach(function (app) {
    var button = document.createElement("button");
    button.type = "button";
    button.dataset.floatOpen = app[0];
    button.title = app[1];
    button.setAttribute("aria-label", app[1]);
    button.innerHTML = '<img src="' + window.SiteAssets.url("/assets/images/icons/16/" + app[0] + ".svg") + '" alt="" width="16" height="16">';
    links.appendChild(button);
  });
  dock.querySelector("[data-radio-keys]").appendChild(links);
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
