/* Free Win98 windows for the site's apps: the arcade (弾幕遊戯) and the weather
   terminal (天気観測). Each opens over the page, above the taskbar, from any
   [data-float-open="<id>"] control or a ?open=<id> link. A window drags by its
   title bar, resizes from its corner, minimizes into its task and maximizes;
   the last one touched stays in front. Phones show a window full screen.
   Windows live outside #main, so they outlive soft navigation. Apps register
   with SiteFloatWindow.register(id, app) before or after this script runs.
   An app with fit: true gets a window as tall as its content (up to the
   space above the taskbar), refitted whenever that content changes height. */
(function () {
  var apps = {};
  var windows = {};
  var pending = [];
  var active = null;
  var zOrder = [];
  var desktop = matchMedia("(min-width: 1000px) and (min-height: 500px)");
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
    minimize: caption("M2 7h6v2H2z"),
    maximize: caption("M0 0h10v9H0zM1 2v6h8V2z"),
    restore: caption("M2 0h8v6H8v3H0V3h2zM3 1v2h5v2h1V1zM1 4v4h6V4z"),
    close: caption("M1 1h2v1h-2zM7 1h2v1h-2zM2 2h2v1h-2zM6 2h2v1h-2zM3 3h4v1h-4zM4 4h2v1h-2zM3 5h4v1h-4zM2 6h2v1h-2zM6 6h2v1h-2zM1 7h2v1h-2zM7 7h2v1h-2z"),
  };

  function activeId() {
    return active ? active.dataset.floatWindow : null;
  }

  function front(win) {
    if (active === win || (win && win.hidden)) return;
    active = win;
    if (win) {
      zOrder = zOrder.filter(function (item) { return item !== win; });
      zOrder.unshift(win);
    }
    document.documentElement.style.setProperty("--float-taskbar", taskbarHeight() + "px");
    Object.keys(windows).forEach(function (id) {
      var item = windows[id];
      item.classList.toggle("is-front", item === win);
      // Stack background windows in focus order without moving a live PDF
      // iframe to another DOM parent or restarting its document.
      var rank = zOrder.indexOf(item);
      if (rank >= 0) item.style.zIndex = "calc(var(--layer-companion) - " + (9 + rank) + ")";
      if (item.task) item.task.setAttribute("aria-pressed", String(item === win));
    });
    document.dispatchEvent(new CustomEvent("site:float-focus", { detail: { id: activeId() } }));
  }

  function focusWindow(win) {
    var target = win.lastFocus;
    if (target && win.contains(target)) target.focus({ preventScroll: true });
    if (!win.contains(document.activeElement)) win.focus({ preventScroll: true });
  }

  // A task and an open window have the same lifetime, including minimization.
  function attachTask(win) {
    var tray = document.querySelector(".classic-taskbar__tray");
    if (!tray || win.task) return;
    var task = win.task = document.createElement("button");
    task.type = "button";
    task.className = "classic-taskbar__task";
    task.dataset.floatTask = win.dataset.floatWindow;
    task.setAttribute("aria-controls", win.id);
    task.setAttribute("aria-pressed", "false");
    task.lang = win.lang;
    task.title = win.querySelector("h2").textContent;
    var image = win.querySelector("[data-float-titlebar] img");
    if (image) task.appendChild(image.cloneNode(false));
    var label = document.createElement("span");
    label.textContent = task.title;
    task.appendChild(label);
    task.addEventListener("click", function () {
      if (win === active && win.dataset.panelMotion !== "closing") minimize(task.dataset.floatTask);
      else restore(task.dataset.floatTask);
    });
    tray.before(task);
  }

  function releaseFront(win) {
    if (active !== win) return;
    var next = zOrder.find(function (item) {
      return !item.hidden && item !== win && item.dataset.panelMotion !== "closing";
    });
    front(next || null);
  }

  function zoom(from, to) {
    if (window.SiteWindowChrome && window.SiteWindowChrome.zoom)
      window.SiteWindowChrome.zoom(from, to);
  }

  function minimize(id) {
    var win = windows[id];
    if (!win || win.hidden || !win.task || !desktop.matches || win.dataset.panelMotion === "closing") return;
    if (window.SitePanelMotion) window.SitePanelMotion.cancel(win);
    zoom(win.getBoundingClientRect(), win.task.getBoundingClientRect());
    if (win.running && apps[id].visibility) apps[id].visibility(false);
    win.dataset.minimized = "";
    win.hidden = true;
    releaseFront(win);
    if (active) focusWindow(active);
    else win.task.focus({ preventScroll: true });
  }

  // A minimized app keeps its DOM and its position. In particular, restoring
  // the arcade must not launch a fresh run or automatically resume play.
  function restore(id) {
    var win = windows[id];
    if (!win || !win.task) return;
    if (win.hidden || win.dataset.panelMotion === "closing") {
      if (!apps[id].dialog) return open(id, win.opener);
      if (window.SitePanelMotion) window.SitePanelMotion.cancel(win);
      win.hidden = false;
      delete win.dataset.minimized;
      place(win, win.offsetLeft, win.offsetTop);
      zoom(win.task.getBoundingClientRect(), win.getBoundingClientRect());
    }
    front(win);
    focusWindow(win);
  }

  function place(win, left, top) {
    if (win.classList.contains("is-maximized") || compact.matches) return;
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
    button.title = win.lang === "en" ? (value ? "Restore" : "Maximize") :
      (value ? "元のサイズに戻す" : "最大化");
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
    win.tabIndex = -1;
    win.hidden = true;
    win.innerHTML =
      '<header class="classic-float__titlebar" data-float-titlebar>' +
      (app.icon ? '<img src="' + app.icon + '" alt="" width="16" height="16">' : "") +
      '<h2 id="float-' + id + '-title"></h2>' +
      '<div class="classic-float__controls">' +
      '<button type="button" class="classic-caption-button" data-float-minimize title="最小化" aria-label="最小化"></button>' +
      '<button type="button" class="classic-caption-button" data-float-maximize></button>' +
      '<button type="button" class="classic-caption-button" data-float-close title="閉じる" aria-label="閉じる">' + glyphs.close + "</button>" +
      "</div></header>" +
      '<div class="classic-float__body" data-float-body></div>';
    win.querySelector("h2").textContent = app.title;
    document.body.appendChild(win);
    bindControls(win, id);
    return win;
  }

  function bindControls(win, id) {
    setMaximized(win, false);
    win.querySelector("[data-float-minimize]").innerHTML = glyphs.minimize;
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
    win.addEventListener("focusin", function (event) {
      if (event.target.closest("[data-float-body]")) win.lastFocus = event.target;
      front(win);
    });
    win.querySelector("[data-float-minimize]").addEventListener("click", function () {
      minimize(id);
    });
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
  }

  function detachTask(win) {
    win.hidden = true;
    delete win.dataset.minimized;
    if (win.task) win.task.remove();
    win.task = null;
    win.lastFocus = null;
    releaseFront(win);
  }

  // Native modeless dialogs keep ownership of their media and native close
  // events. Their captions, controls, focus and tasks work like the apps.
  function registerDialog(win, closeDialog) {
    var id = win.dataset.floatWindow;
    windows[id] = win;
    apps[id] = { dialog: true, close: closeDialog };
    bindControls(win, id);
    return {
      show: function () {
        win.hidden = false;
        delete win.dataset.minimized;
        attachTask(win);
        if (!win.open) win.show();
        win.task.title = win.task.querySelector("span").textContent = win.querySelector("h2").textContent;
        front(win);
      },
      release: function () {
        detachTask(win);
        setMaximized(win, false);
      },
    };
  }

  function open(id, opener) {
    var app = apps[id];
    if (!app) {
      // An app script may still be loading; open it once it registers.
      if (pending.indexOf(id) === -1) pending.push(id);
      return;
    }
    if (app.dialog) return restore(id);
    var win = windows[id] || (windows[id] = build(id, app));
    var first = !win.ready;
    var minimized = win.hasAttribute("data-minimized");
    if (opener || !win.task) win.opener = opener || document.activeElement;
    attachTask(win);
    if (win.hidden || win.dataset.panelMotion === "closing") {
      delete win.dataset.minimized;
      win.hidden = false;
      if (first) placeCentred(win, app);
      else place(win, win.offsetLeft, win.offsetTop);
      if (minimized) {
        if (win.running && app.visibility) app.visibility(true);
        zoom(win.task.getBoundingClientRect(), win.getBoundingClientRect());
      } else if (window.SitePanelMotion) window.SitePanelMotion.enter(win);
    }
    front(win);
    var body = win.querySelector("[data-float-body]");
    // Multiple opens and restores may race the arcade's lazy script load.
    // Share its promise and only activate if the window is still meant to show.
    if (first) {
      win.ready = Promise.resolve(app.mount(body, win)).then(function () {
        if (app.fit && window.ResizeObserver && body.firstElementChild)
          new ResizeObserver(function () { fit(win, false); }).observe(body.firstElementChild);
      });
    }
    return win.ready.then(function () {
      if (win.hidden || win.dataset.panelMotion === "closing") return;
      fit(win, first);
      if (!win.running) {
        win.running = true;
        if (app.open) app.open(body, win);
      }
      if (active === win && !win.contains(document.activeElement)) focusWindow(win);
    }, function () {
      body.textContent = "読み込めませんでした。";
    });
  }
  function close(id) {
    var win = windows[id];
    if (!win || !win.task || win.dataset.panelMotion === "closing") return;
    var app = apps[id];
    if (app.dialog) return app.close();
    // Decide before the app hides its own view, which drops focus to <body>.
    var hadFocus = win.contains(document.activeElement) || win.task === document.activeElement;
    if (win.running && app.close) app.close(win.querySelector("[data-float-body]"), win);
    win.running = false;
    function finish() {
      detachTask(win);
      var opener = win.opener;
      win.opener = null;
      var lost = document.activeElement === document.body || win.contains(document.activeElement);
      if (hadFocus && lost) {
        if (opener && opener.isConnected) opener.focus({ preventScroll: true });
        else if (active) focusWindow(active);
      }
    }
    if (window.SitePanelMotion && !win.hidden) window.SitePanelMotion.exit(win, finish);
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
  // The narrow layout has no desktop tasks. Never strand a minimized app.
  desktop.addEventListener("change", function () {
    if (desktop.matches) return;
    var previous = active;
    Object.keys(windows).forEach(function (id) {
      if (windows[id].hasAttribute("data-minimized")) restore(id);
    });
    if (previous) front(previous);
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
    registerDialog: registerDialog,
    open: open,
    close: close,
    activeId: activeId,
    deactivate: function () { front(null); },
    minimize: minimize,
    restore: restore,
    maximize: function (id, value) {
      var win = windows[id];
      if (!win || !win.task || compact.matches) return;
      restore(id);
      setMaximized(win, value !== false);
    },
    isMinimized: function (id) {
      return Boolean(windows[id] && windows[id].hasAttribute("data-minimized"));
    },
    isOpen: function (id) {
      return Boolean(windows[id] && !windows[id].hidden);
    },
    window: function (id) {
      return windows[id] || null;
    },
  };
})();
