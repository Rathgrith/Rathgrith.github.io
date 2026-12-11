/* The 天気観測 window (site/float-window.js): the page's weather terminal
   (weather/widget.js, the hidden [data-weather-source] instrument) moves into
   it, so the visitor map's atlas keeps mirroring the same observation. */
(function () {
  if (!window.SiteFloatWindow) return;
  window.SiteFloatWindow.register("weather", {
    title: "天気観測",
    icon: window.SiteAssets.url("/assets/images/icons/16/weather.svg"),
    // Landscape: the reading beside a large map; the height fits the content.
    size: function (width, height) {
      return { width: Math.min(780, width - 16), height: Math.min(600, height - 24) };
    },
    fit: true,
    mount: function (body) {
      var host = document.createElement("div");
      host.id = "site-weather";
      host.className = "classic-app";
      var widget = document.querySelector("[data-weather-widget]");
      if (widget) host.appendChild(widget);
      else host.textContent = "天気を取得できません";
      body.appendChild(host);
    },
  });
})();
