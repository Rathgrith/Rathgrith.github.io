/* The 弾幕遊戯 window (site/float-window.js). The game's scripts (the
   arcade_scripts list in _data/frontend.yml, written into #arcade-scripts)
   load only when the window first opens. */
(function () {
  if (!window.SiteFloatWindow) return;
  var loading = null;

  function load() {
    if (loading) return loading;
    var manifest = document.getElementById("arcade-scripts");
    var list = manifest ? JSON.parse(manifest.textContent) : [];
    loading = list.reduce(function (chain, entry) {
      return chain.then(function () {
        return new Promise(function (resolve, reject) {
          var script = document.createElement("script");
          script.src = entry.src;
          if (entry.attribute) script.setAttribute(entry.attribute, entry.base);
          script.async = false;
          script.onload = resolve;
          script.onerror = function () {
            loading = null;
            reject(new Error("Arcade script unavailable: " + entry.src));
          };
          document.body.appendChild(script);
        });
      });
    }, Promise.resolve());
    return loading;
  }

  window.SiteFloatWindow.register("arcade", {
    title: "弾幕遊戯",
    icon: window.SiteAssets.url("/assets/images/icons/16/arcade.svg"),
    // The playfield is tall; desktops get room for its instrument rail.
    size: function (width, height) {
      return { width: Math.min(1040, Math.max(360, width * 0.72)), height: Math.min(760, height - 24) };
    },
    mount: function (body, win) {
      var host = document.createElement("div");
      host.id = "site-arcade";
      host.className = "classic-app";
      body.appendChild(host);
      host.textContent = "少女祈祷中…";
      return load().then(function () {
        host.textContent = "";
        window.DanmakuArcade.mount(host, {
          character: function () {
            return window.SiteCharacterTheme ? window.SiteCharacterTheme.selected() : "alice";
          },
          // The page radio rests while a run is open.
          activate: function (on) {
            if (window.SiteRadio) window.SiteRadio.setGameActive(on);
          },
          close: function () {
            window.SiteFloatWindow.close("arcade");
          },
          titlebar: win.querySelector("[data-float-titlebar]"),
        });
      });
    },
    open: function (body, win) {
      window.DanmakuArcade.setVisible(true);
      // Finishing a lazy load behind another window must not steal focus.
      window.DanmakuArcade.open(win.classList.contains("is-front"));
    },
    visibility: function (on) {
      window.DanmakuArcade.setVisible(on);
      if (window.SiteRadio) window.SiteRadio.setGameActive(on);
    },
    close: function () {
      if (window.DanmakuArcade) window.DanmakuArcade.close();
    },
  });
})();
