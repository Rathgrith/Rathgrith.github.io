/* Win98 window chrome: title-bar minimize / maximize (also by double-clicking the
   title bar), the taskbar's task button, an active / inactive title bar, the
   Start menu (keyboard navigable) and the tray clock. Window state changes play
   Win98's zoom outline between the two rectangles; reduced motion skips it.
   Markup: masthead.html, taskbar.html. Styles: window-chrome.css. */
(function () {
  "use strict";
  if (window.__siteWindowChromeBound) return;
  window.__siteWindowChromeBound = true;

  var root = document.documentElement;
  var MAXIMIZED_KEY = "site-window-maximized";
  var ZOOM_MS = 260;
  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  // Tracked from focus / blur events; document.hasFocus() can lag behind them.
  var pageFocused = document.visibilityState === "visible";

  function q(selector) {
    return document.querySelector(selector);
  }
  // The page's window.
  function frame() {
    return q(".classic-frame");
  }
  // Win98's zoom: a window outline with a title strip travels between two
  // rectangles. One fixed element animates its box; nothing else re-lays out.
  function zoom(from, to) {
    if (reduceMotion.matches || !from || !to || !from.width || !to.width) return Promise.resolve();
    var outline = document.createElement("div");
    outline.className = "classic-zoom-outline";
    outline.setAttribute("aria-hidden", "true");
    document.body.appendChild(outline);
    var box = function (r) {
      return { left: r.left + "px", top: r.top + "px", width: r.width + "px", height: r.height + "px" };
    };
    var animation = outline.animate([box(from), box(to)], {
      duration: ZOOM_MS,
      easing: "cubic-bezier(0.4, 0, 0.2, 1)",
      fill: "forwards",
    });
    return animation.finished.catch(function () {}).then(function () {
      outline.remove();
    });
  }

  // Only the part of the window inside the viewport is worth zooming from.
  function visibleRect(element) {
    var r = element.getBoundingClientRect();
    var head = q("[data-window-top]"), status = q(".classic-statusbar");
    if (status && head && status.offsetHeight) {
      var pinned = head.getBoundingClientRect();
      return { left: pinned.left, top: pinned.top, width: pinned.width,
        height: status.getBoundingClientRect().bottom - pinned.top };
    }
    var top = Math.max(0, r.top), bottom = Math.min(innerHeight, r.bottom);
    return { left: r.left, top: top, width: r.width, height: Math.max(0, bottom - top) };
  }

  function setMaximized(on, options) {
    options = options || {};
    var before = frame() && visibleRect(frame());
    root.classList.toggle("is-window-maximized", on);
    syncDeskMetrics();
    var button = q("[data-window-maximize]");
    if (button) {
      button.setAttribute("aria-pressed", String(on));
      button.setAttribute("aria-label", on ? "Restore window" : "Maximize window");
      button.title = on ? "Restore" : "Maximize";
    }
    if (options.persist) {
      try {
        localStorage.setItem(MAXIMIZED_KEY, on ? "1" : "0");
      } catch (e) {}
    }
    window.dispatchEvent(new Event("resize"));
    if (options.animate && frame()) zoom(before, visibleRect(frame()));
  }

  // A hidden frame drops the document height. Restore its reading position
  // before following a desktop shortcut or handling a new section jump.
  var savedY = 0;
  var restoreSequence = 0;
  var desktopWidth = matchMedia("(min-width: 1000px) and (min-height: 500px)");
  function foreground() {
    var apps = window.SiteFloatWindow;
    if (!desktopWidth.matches || !apps || !apps.activeId()) return;
    root.classList.add("is-page-raised");
    apps.deactivate();
  }

  // Minimizing is per visit: a returning reader always finds the window open.
  function setMinimized(on, options) {
    options = options || {};
    var task = q("[data-window-task]");
    if (!on) {
      root.classList.remove("is-window-closed");
      if (task) task.hidden = false;
      if (options.foreground) foreground();
    }
    if (root.classList.contains("is-window-minimized") === on) return;
    var sequence = ++restoreSequence;
    var taskRect = options.from || (task && task.offsetParent ? task.getBoundingClientRect() : null);
    if (on) {
      var from = frame() && visibleRect(frame());
      savedY = window.scrollY;
      root.classList.remove("is-window-restoring", "is-page-raised");
      root.classList.add("is-window-minimized");
      if (options.animate) zoom(from, task && task.offsetParent ? task.getBoundingClientRect() : taskRect);
    } else {
      root.classList.remove("is-window-minimized");
      syncDeskMetrics();
      if (savedY) window.scrollTo({ top: savedY, behavior: "instant" });
      window.dispatchEvent(new Event("resize"));
      if (options.animate && frame()) {
        // Hide the window while the outline flies out, then let it appear.
        root.classList.add("is-window-restoring");
        zoom(taskRect, visibleRect(frame())).then(function () {
          if (restoreSequence !== sequence) return;
          root.classList.remove("is-window-restoring");
          var win = frame();
          win.classList.add("is-window-arriving");
          win.addEventListener("animationend", function () {
            win.classList.remove("is-window-arriving");
          }, { once: true });
        });
      }
    }
    if (on && !options.all) {
      var next = q(".classic-float:not([hidden])");
      var apps = window.SiteFloatWindow;
      if (next && apps && !apps.activeId()) apps.restore(next.dataset.floatWindow);
    }
    syncActive();
  }

  function closePage() {
    setMinimized(true);
    root.classList.add("is-window-closed");
    var task = q("[data-window-task]");
    if (task) task.hidden = true;
    var home = q(".classic-desktop__icon") || q(".classic-start summary");
    if (home && !q(".classic-float.is-front:not([hidden])")) home.focus({ preventScroll: true });
  }

  // The title bar is active while the reader is in this window: not while the
  // Start menu is open, the window is minimized, or the browser tab is in the back.
  function syncActive() {
    var active = !root.classList.contains("is-window-minimized") &&
      !q(".classic-float.is-front:not([hidden])");
    var task = q("[data-window-task]");
    if (task) task.setAttribute("aria-pressed", String(active));
    var inactive =
      !active ||
      !!q(".classic-start[open]") ||
      !pageFocused;
    root.classList.toggle("is-window-inactive", inactive);
  }

  function syncTaskTitle() {
    var label = q("[data-window-task-title]");
    if (!label) return;
    var parts = document.title.split(" · ");
    label.textContent = parts.length > 1 ? parts[0] : "Home";
    var status = q("[data-status-page]");
    if (status) status.textContent = location.pathname;
  }


  function closeStart(focusButton) {
    var start = q(".classic-start[open]");
    if (!start) return;
    start.open = false;
    if (focusButton) start.querySelector("summary").focus();
  }

  function startItems() {
    return Array.from(document.querySelectorAll(".classic-start__content a[href], [data-desktop-run]"))
      .filter(function (item) { return item.getClientRects().length; });
  }

  function tickClock() {
    var clock = q("[data-taskbar-clock]");
    if (!clock) return;
    var now = new Date();
    var text = String(now.getHours()).padStart(2, "0") + ":" + String(now.getMinutes()).padStart(2, "0");
    if (clock.textContent !== text) clock.textContent = text;
    clock.dateTime = now.toISOString();
    // Win98 shows the full date when the pointer rests on the clock.
    clock.title = now.toLocaleDateString(undefined, { dateStyle: "full" });
    clock.hidden = false;
    // Wake at the next minute boundary rather than polling.
    setTimeout(tickClock, 60000 - (now.getSeconds() * 1000 + now.getMilliseconds()) + 20);
  }

  // Desktop icons: click selects, double click / Enter / a tap opens. Opening a
  // page restores the window from the icon, then follows the link.
  function bindDesktop() {
    var desktop = q(".classic-desktop");
    if (!desktop) return;
    var icons = Array.prototype.slice.call(desktop.querySelectorAll(".classic-desktop__icon"));
    function select(icon) {
      icons.forEach(function (item) {
        if (item === icon) item.setAttribute("aria-selected", "true");
        else item.removeAttribute("aria-selected");
      });
    }
    function prepareOpen(icon) {
      var url = new URL(icon.href, location.href);
      var external = url.origin !== location.origin || /\.pdf$/i.test(url.pathname) || url.protocol === "mailto:";
      select(null);
      if (!external && !icon.hasAttribute("data-float-open")) {
        setMinimized(false, { animate: true, foreground: true, from: icon.querySelector("img").getBoundingClientRect() });
      }
    }
    // Capture on window, ahead of page-transition.js's document-level capture,
    // so a selecting click never starts a navigation.
    window.addEventListener("click", function (event) {
      var icon = event.target.closest && event.target.closest(".classic-desktop__icon");
      if (!icon || event.defaultPrevented) return;
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      // Let the original activation reach the link, the app or the preview.
      // Redispatching click() inside another click() drops keyboard / Run commands.
      if (event.pointerType === "touch" || event.detail !== 1) {
        prepareOpen(icon);
        return;
      }
      event.preventDefault();
      select(icon);
      icon.focus({ preventScroll: true });
    }, true);
    document.addEventListener("pointerdown", function (event) {
      if (!event.target.closest(".classic-desktop__icon, [data-desktop-menu]")) select(null);
    });
    desktop.addEventListener("keydown", function (event) {
      var index = icons.indexOf(document.activeElement);
      var next = null;
      if (event.key === "ArrowDown" || event.key === "ArrowRight") next = icons[Math.min(icons.length - 1, index + 1)];
      else if (event.key === "ArrowUp" || event.key === "ArrowLeft") next = icons[Math.max(0, index - 1)];
      else if (event.key === "Home") next = icons[0];
      else if (event.key === "End") next = icons[icons.length - 1];
      else if (event.key === "Escape") select(null);
      if (next) {
        event.preventDefault();
        select(next);
        next.focus();
      }
    });
  }

  // Desktop layout (≥1000px, window-chrome.css): the pinned window top and
  // status bar set how far the document is inset; keep the CSS in step.
  function syncDeskMetrics() {
    var top = q("[data-window-top]");
    var status = q(".classic-statusbar");
    if (!top || !status || innerWidth < 1000) {
      root.style.removeProperty("--desk-top");
      root.style.removeProperty("--desk-bottom");
      return;
    }
    if (root.classList.contains("is-window-minimized")) return;
    var deskTop = Math.round(top.getBoundingClientRect().bottom) + "px";
    var deskBottom = Math.round(innerHeight - status.getBoundingClientRect().top) + "px";
    if (root.style.getPropertyValue("--desk-top") === deskTop && root.style.getPropertyValue("--desk-bottom") === deskBottom) return;
    root.style.setProperty("--desk-top", deskTop);
    root.style.setProperty("--desk-bottom", deskBottom);
  }

  function boot() {
    setMaximized(root.classList.contains("is-window-maximized"));
    syncTaskTitle();
    syncActive();
    tickClock();

    var task = q("[data-window-task]");
    var masthead = q(".classic-masthead");
    var start = q(".classic-start");
    // Delegated: the caption buttons.
    document.addEventListener("click", function (event) {
      if (event.target.closest("[data-window-close]")) closePage();
      else if (event.target.closest("[data-window-minimize]")) {
        setMinimized(true, { animate: true });
        if (task && !q(".classic-float.is-front:not([hidden])")) task.focus();
      } else if (event.target.closest("[data-window-maximize]")) {
        setMaximized(!root.classList.contains("is-window-maximized"), { persist: true, animate: true });
      }
    });
    if (task) task.addEventListener("click", function () {
      setMinimized(task.getAttribute("aria-pressed") === "true", { animate: true, foreground: true });
    });
    // Double-clicking the bare title bar toggles maximize, as in Win98.
    if (masthead) masthead.addEventListener("dblclick", function (event) {
      if (event.target.closest("a, button, input, select, .classic-masthead-icon, [role='group'], [data-classic-options-slot]")) return;
      if (!q("[data-window-maximize]") || !q("[data-window-maximize]").offsetParent) return;
      window.getSelection && window.getSelection().removeAllRanges();
      setMaximized(!root.classList.contains("is-window-maximized"), { persist: true, animate: true });
    });

    if (start) {
      var openedByKey = false;
      start.querySelector("summary").addEventListener("keydown", function (event) {
        openedByKey = event.key === "Enter" || event.key === " ";
        if (event.key === "ArrowUp" && !start.open) {
          event.preventDefault();
          start.open = true;
          openedByKey = true;
        }
      });
      start.addEventListener("toggle", function () {
        syncActive();
        if (start.open && openedByKey) {
          var items = startItems();
          if (items[0]) items[0].focus();
        }
        openedByKey = false;
      });
      // Arrow keys move through the menu; Home / End jump to its ends.
      start.querySelector(".classic-start__menu").addEventListener("keydown", function (event) {
        var items = startItems();
        var index = items.indexOf(document.activeElement);
        var next = null;
        if (event.key === "ArrowDown") next = items[(index + 1) % items.length];
        else if (event.key === "ArrowUp") next = items[(index - 1 + items.length) % items.length];
        else if (event.key === "Home") next = items[0];
        else if (event.key === "End") next = items[items.length - 1];
        if (next) {
          event.preventDefault();
          next.focus();
        }
      });
      start.querySelector(".classic-start__menu").addEventListener("click", function (event) {
        if (event.target.closest("a[href]")) {
          closeStart(false);
        }
      });
    }

    // The Start menu closes like a Win98 menu: outside click or Escape.
    document.addEventListener("pointerdown", function (event) {
      var open = q(".classic-start[open]");
      if (open && !open.contains(event.target)) open.open = false;
    });
    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape" && q(".classic-start[open]")) closeStart(true);
    });
    window.addEventListener("focus", function () { pageFocused = true; syncActive(); });
    window.addEventListener("blur", function () { pageFocused = false; syncActive(); });

    bindDesktop();
    document.addEventListener("site:float-focus", function (event) {
      if (event.detail && event.detail.id) root.classList.remove("is-page-raised");
      syncActive();
    });
    frame().addEventListener("pointerdown", foreground, true);
    matchMedia("(max-width: 599px)").addEventListener("change", function (event) {
      if (event.matches) setMinimized(false);
    });
    desktopWidth.addEventListener("change", function () {
      root.classList.remove("is-page-raised");
      if (!desktopWidth.matches) setMinimized(false);
    });
    // Restore before page-transition.js measures a same-document anchor.
    window.addEventListener("click", function (event) {
      if (event.target.closest(".classic-start a[href]:not([data-float-open]):not([data-media-preview]), .classic-skip-link"))
        setMinimized(false, { foreground: true });
    }, true);

    syncDeskMetrics();
    if (window.ResizeObserver) {
      var metrics = new ResizeObserver(syncDeskMetrics);
      ["[data-window-top]", ".classic-statusbar", ".classic-taskbar"].forEach(function (selector) {
        if (q(selector)) metrics.observe(q(selector));
      });
    }
    window.addEventListener("resize", syncDeskMetrics);
  }

  document.addEventListener("site:content-updated", function () {
    syncTaskTitle();
    closeStart(false);
    setMinimized(false);
  });

  window.SiteWindowChrome = {
    zoom: zoom,
    measure: syncDeskMetrics,
    restore: function () { setMinimized(false, { animate: true, foreground: true }); },
    minimize: function (all) { setMinimized(true, { animate: true, all: all }); },
    close: closePage,
    maximize: function (on) {
      setMinimized(false, { foreground: true });
      setMaximized(on, { animate: true, persist: true });
    },
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot, { once: true });
  else boot();
})();
