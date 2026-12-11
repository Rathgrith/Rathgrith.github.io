/* Free Win98 windows for the site's apps: the arcade (弾幕遊戯) and the weather
   terminal (天気観測). Each opens over the page, above the taskbar, from any
   [data-float-open="<id>"] control or a ?open=<id> link. A window drags by its
   title bar, resizes from its corner, maximizes over the desktop and closes;
   the last one touched stays in front. Phones show a window full screen.
   Windows live outside #main, so they outlive soft navigation. Apps register
   with SiteFloatWindow.register(id, app) before or after this script runs.
   An app with fit: true gets a window as tall as its content (up to the
   space above the taskbar), refitted whenever that content changes height. */
(function () {
  var apps = {};
  var windows = {};
  var pending = [];
  var compact = matchMedia("(max-width: 599px), (max-height: 499px)");

  function taskbarHeight() {
    var bar = document.querySelector(".classic-taskbar");
    return bar && getComputedStyle(bar).position === "fixed" ? bar.offsetHeight : 0;
  }
  function floor() {
    return innerHeight - taskbarHeight();
  }
  function caption(path) {
    return '<svg viewBox="0 0 10 9" width="10" height="9" aria-hidden="true" shape-rendering="crispEdges"><path d="' + path + '"/></svg>';
  }
  var glyphs = {
    maximize: caption("M0 0h10v9H0zM1 2v6h8V2z"),
    restore: caption("M2 0h8v6H8v3H0V3h2zM3 1v2h5v2h1V1zM1 4v4h6V4z"),
    close: caption("M1 1h2v1h-2zM7 1h2v1h-2zM2 2h2v1h-2zM6 2h2v1h-2zM3 3h4v1h-4zM4 4h2v1h-2zM3 5h4v1h-4zM2 6h2v1h-2zM6 6h2v1h-2zM1 7h2v1h-2zM7 7h2v1h-2z"),
  };

  function front(win) {
    // The page keeps the taskbar's height for a maximized or phone window.
    document.documentElement.style.setProperty("--float-taskbar", taskbarHeight() + "px");
    Object.keys(windows).forEach(function (id) {
      windows[id].classList.toggle("is-front", windows[id] === win);
    });
  }
  function place(win, left, top) {
    if (win.classList.contains("is-maximized") || compact.matches) {
      win.style.left = win.style.top = "";
      return;
    }
    var width = win.offsetWidth;
    left = Math.min(Math.max(left, 64 - width), innerWidth - 64);
    top = Math.min(Math.max(top, 0), floor() - 32);
    win.style.left = Math.round(left) + "px";
    win.style.top = Math.round(top) + "px";
  }
  function placeCentred(win, app) {
    var size = app.size ? app.size(innerWidth, floor()) : { width: 640, height: 480 };
    var width = Math.min(size.width, innerWidth - 16);
    var height = Math.min(size.height, floor() - 16);
    win.style.width = width + "px";
    win.style.height = height + "px";
    place(win, (innerWidth - width) / 2, Math.max(8, (floor() - height) / 2));
  }
  // Height to the content: the window's own chrome plus the app's height.
  function fit(win, centre) {
    var app = apps[win.dataset.floatWindow];
    if (!app || !app.fit || win.hidden || win.classList.contains("is-maximized") || compact.matches) return;
    var body = win.querySelector("[data-float-body]");
    var content = body.firstElementChild;
    if (!content) return;
    var height = Math.min(win.offsetHeight - body.clientHeight + content.offsetHeight, floor() - 16);
    if (Math.abs(height - win.offsetHeight) >= 1) win.style.height = Math.ceil(height) + "px";
    var top = centre ? (floor() - height) / 2 : Math.min(win.offsetTop, floor() - height - 8);
    place(win, win.offsetLeft, Math.max(8, top));
  }
  function setMaximized(win, value) {
    win.classList.toggle("is-maximized", value);
    var button = win.querySelector("[data-float-maximize]");
    button.innerHTML = value ? glyphs.restore : glyphs.maximize;
    button.title = value ? "元のサイズに戻す" : "最大化";
    button.setAttribute("aria-label", button.title);
    button.setAttribute("aria-pressed", String(value));
    if (!value) {
      place(win, win.offsetLeft, win.offsetTop);
      fit(win, false);
    }
    win.dispatchEvent(new Event("float-resize"));
  }

  function build(id, app) {
    var win = document.createElement("section");
    win.className = "classic-float";
    win.id = "float-" + id;
    win.dataset.floatWindow = id;
    win.setAttribute("role", "dialog");
    win.setAttribute("aria-labelledby", "float-" + id + "-title");
    win.lang = app.lang || "ja";
    win.hidden = true;
    win.innerHTML =
      '<header class="classic-float__titlebar" data-float-titlebar>' +
      (app.icon ? '<img src="' + app.icon + '" alt="" width="16" height="16">' : "") +
      '<h2 id="float-' + id + '-title"></h2>' +
      '<div class="classic-float__controls">' +
      '<button type="button" class="classic-caption-button" data-float-maximize></button>' +
      '<button type="button" class="classic-caption-button" data-float-close title="閉じる" aria-label="閉じる">' + glyphs.close + "</button>" +
      "</div></header>" +
      '<div class="classic-float__body" data-float-body></div>';
    win.querySelector("h2").textContent = app.title;
    setMaximized(win, false);
    document.body.appendChild(win);

    var bar = win.querySelector("[data-float-titlebar]");
    var drag = null;
    bar.addEventListener("pointerdown", function (event) {
      if (event.button !== 0 || event.target.closest("button") || compact.matches ||
          win.classList.contains("is-maximized")) return;
      drag = { x: event.clientX - win.offsetLeft, y: event.clientY - win.offsetTop };
      bar.setPointerCapture(event.pointerId);
      win.classList.add("is-dragging");
      event.preventDefault();
    });
    bar.addEventListener("pointermove", function (event) {
      if (drag) place(win, event.clientX - drag.x, event.clientY - drag.y);
    });
    function endDrag() {
      drag = null;
      win.classList.remove("is-dragging");
    }
    bar.addEventListener("pointerup", endDrag);
    bar.addEventListener("pointercancel", endDrag);
    // Win98: double-clicking the caption toggles maximize.
    bar.addEventListener("dblclick", function (event) {
      if (event.target.closest("button") || compact.matches) return;
      setMaximized(win, !win.classList.contains("is-maximized"));
    });
    win.addEventListener("pointerdown", function () { front(win); }, true);
    win.addEventListener("focusin", function () { front(win); });
    win.querySelector("[data-float-maximize]").addEventListener("click", function () {
      setMaximized(win, !win.classList.contains("is-maximized"));
    });
    win.querySelector("[data-float-close]").addEventListener("click", function () {
      close(id);
    });
    if (window.ResizeObserver) {
      new ResizeObserver(function () {
        win.dispatchEvent(new Event("float-resize"));
      }).observe(win);
    }
    return win;
  }

  function open(id, opener) {
    var app = apps[id];
    if (!app) {
      // An app script may still be loading; open it once it registers.
      if (pending.indexOf(id) === -1) pending.push(id);
      return;
    }
    var win = windows[id] || (windows[id] = build(id, app));
    var first = !win.dataset.mounted;
    win.opener = opener || document.activeElement;
    if (win.hidden) {
      win.hidden = false;
      if (!win.dataset.placed) {
        win.dataset.placed = "true";
        placeCentred(win, app);
      } else place(win, win.offsetLeft, win.offsetTop);
      if (window.SitePanelMotion) window.SitePanelMotion.enter(win);
    }
    front(win);
    var body = win.querySelector("[data-float-body]");
    var ready = first ? Promise.resolve(app.mount(body, win)) : Promise.resolve();
    win.dataset.mounted = "true";
    return ready.then(function () {
      if (win.hidden) return;
      if (app.fit) {
        if (first && window.ResizeObserver && body.firstElementChild)
          new ResizeObserver(function () { fit(win, false); }).observe(body.firstElementChild);
        fit(win, first);
      }
      if (app.open) app.open(body, win);
      if (!win.contains(document.activeElement))
        win.querySelector("[data-float-close]").focus({ preventScroll: true });
    }, function () {
      body.textContent = "読み込めませんでした。";
    });
  }
  function close(id) {
    var win = windows[id];
    if (!win || win.hidden) return;
    var app = apps[id];
    // Decide before the app hides its own view, which drops focus to <body>.
    var hadFocus = win.contains(document.activeElement);
    if (app.close) app.close(win.querySelector("[data-float-body]"), win);
    function finish() {
      win.hidden = true;
      var opener = win.opener;
      win.opener = null;
      var lost = document.activeElement === document.body || win.contains(document.activeElement);
      if (opener && opener.isConnected && hadFocus && lost) opener.focus({ preventScroll: true });
    }
    if (window.SitePanelMotion) window.SitePanelMotion.exit(win, finish);
    else finish();
  }

  function register(id, app) {
    apps[id] = app;
    var index = pending.indexOf(id);
    if (index !== -1) {
      pending.splice(index, 1);
      open(id);
    }
  }

  document.addEventListener("click", function (event) {
    var trigger = event.target.closest && event.target.closest("[data-float-open]");
    if (!trigger || event.defaultPrevented || event.button !== 0 ||
        event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    // A desktop icon's selecting click arrives prevented (site/window-chrome.js);
    // its double-click opens.
    event.preventDefault();
    open(trigger.dataset.floatOpen, trigger);
  }, true);
  window.addEventListener("resize", function () {
    document.documentElement.style.setProperty("--float-taskbar", taskbarHeight() + "px");
    Object.keys(windows).forEach(function (id) {
      var win = windows[id];
      if (!win.hidden) {
        place(win, win.offsetLeft, win.offsetTop);
        fit(win, false);
      }
    });
  });
  compact.addEventListener("change", function () {
    Object.keys(windows).forEach(function (id) {
      if (!windows[id].hidden) {
        placeCentred(windows[id], apps[id]);
        fit(windows[id], true);
      }
    });
  });

  // ?open=arcade or ?open=weather opens that window on arrival.
  function openRequested() {
    var params = new URLSearchParams(location.search);
    var id = params.get("open");
    if (!id) return;
    params.delete("open");
    var rest = params.toString();
    window.history.replaceState(window.history.state, "", location.pathname + (rest ? "?" + rest : "") + location.hash);
    open(id);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", openRequested, { once: true });
  else openRequested();

  window.SiteFloatWindow = {
    register: register,
    open: open,
    close: close,
    isOpen: function (id) {
      return Boolean(windows[id] && !windows[id].hidden);
    },
    window: function (id) {
      return windows[id] || null;
    },
  };
})();
