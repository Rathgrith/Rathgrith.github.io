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
  // The page's window: the site frame, or the Playground surface on its own page.
  function frame() {
    return q(".classic-frame") || q(".playground-page .playground-surface");
  }
  // On the dedicated Playground page the window has a Minimize caption button
  // beside Home / Fullscreen; live2d-loader.js builds that title bar at mount.
  function addPlaygroundMinimize() {
    if (!document.body.classList.contains("playground-page")) return;
    var controls = q("#live2d-widget .companion-controls");
    if (!controls || controls.querySelector("[data-window-minimize]")) return;
    var button = document.createElement("button");
    button.type = "button";
    button.className = "classic-caption-button";
    button.setAttribute("data-window-minimize", "");
    button.setAttribute("aria-label", "最小化");
    button.title = "最小化";
    button.innerHTML = '<svg viewBox="0 0 10 9" width="10" height="9" aria-hidden="true" shape-rendering="crispEdges"><path d="M2 7h6v1h-6zM2 8h6v1h-6z"/></svg>';
    controls.appendChild(button);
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

  // Minimizing is per visit: a returning reader always finds the window open.
  function setMinimized(on, options) {
    options = options || {};
    if (root.classList.contains("is-window-minimized") === on) return;
    var task = q("[data-window-task]");
    var taskRect = options.from || (task && task.offsetParent ? task.getBoundingClientRect() : null);
    if (on) {
      var from = frame() && visibleRect(frame());
      root.classList.add("is-window-minimized");
      if (options.animate) zoom(from, task && task.offsetParent ? task.getBoundingClientRect() : taskRect);
    } else {
      root.classList.remove("is-window-minimized");
      window.dispatchEvent(new Event("resize"));
      if (options.animate && frame()) {
        // Hide the window while the outline flies out, then let it appear.
        root.classList.add("is-window-restoring");
        zoom(taskRect, visibleRect(frame())).then(function () {
          root.classList.remove("is-window-restoring");
          var win = frame();
          win.classList.add("is-window-arriving");
          win.addEventListener("animationend", function () {
            win.classList.remove("is-window-arriving");
          }, { once: true });
        });
      }
    }
    if (task) task.setAttribute("aria-pressed", String(!on));
    syncActive();
  }

  // The title bar is active while the reader is in this window: not while the
  // Start menu is open, the window is minimized, or the browser tab is in the back.
  function syncActive() {
    var inactive =
      root.classList.contains("is-window-minimized") ||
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


  // Playground opens as a large window on the desktop: the page window folds
  // into the taskbar and the docked Playground (companion/live2d-loader.js)
  // lifts to its maximized view. Closing it returns both. Without the embedded
  // Playground the link still goes to the dedicated page.
  var playgroundOpen = false;
  // A reader who had closed the Playground gets that choice back afterwards.
  var playgroundWasHidden = false;
  function playgroundApi() {
    var api = window.SiteCompanionWindow;
    return api && api.available() ? api : null;
  }
  function isPlaygroundLink(anchor) {
    if (!anchor || !anchor.href || document.body.classList.contains("playground-page")) return false;
    var config = window.__siteLive2DConfig || {};
    var target = new URL(config.playgroundPath || "/playground/", location.href);
    var url = new URL(anchor.href, location.href);
    return url.origin === target.origin && url.pathname === target.pathname;
  }
  function syncPlaygroundTask() {
    var task = q("[data-companion-task]");
    if (task) task.hidden = !playgroundOpen;
  }
  function openPlayground(origin) {
    var api = playgroundApi();
    if (!api) return false;
    closeStart(false);
    playgroundWasHidden = document.body.classList.contains("live2d-is-hidden");
    if (playgroundWasHidden && window.SiteCompanionVisibility) window.SiteCompanionVisibility.set(true);
    var widget = q("#live2d-widget");
    var from = origin || (widget && widget.getBoundingClientRect());
    playgroundOpen = true;
    setMinimized(true, { animate: false });
    api.setMaximized(true);
    syncPlaygroundTask();
    if (widget) {
      zoom(from, widget.getBoundingClientRect());
      var title = widget.querySelector("[data-companion-titlebar]");
      if (title) title.focus({ preventScroll: true });
    }
    return true;
  }
  function closePlayground() {
    if (!playgroundOpen) return;
    playgroundOpen = false;
    syncPlaygroundTask();
    var api = playgroundApi();
    var widget = q("#live2d-widget");
    var task = q("[data-companion-task]");
    // Leave the arcade or an open panel, so the dock returns to its tools.
    if (widget) {
      var exit = widget.querySelector(".vn-danmaku-view:not([hidden]) [data-danmaku-exit]") ||
        widget.querySelector(".vn-panel:not([hidden]) [data-vn-close]");
      if (exit) exit.click();
    }
    if (api && api.isMaximized()) {
      var before = widget && widget.getBoundingClientRect();
      api.setMaximized(false);
      if (before && task) zoom(before, task.getBoundingClientRect());
    }
    restoreHiddenChoice();
    setMinimized(false, { animate: true });
  }
  function restoreHiddenChoice() {
    if (!playgroundWasHidden) return;
    playgroundWasHidden = false;
    if (window.SiteCompanionVisibility) window.SiteCompanionVisibility.set(false);
  }

  function closeStart(focusButton) {
    var start = q(".classic-start[open]");
    if (!start) return;
    start.open = false;
    if (focusButton) start.querySelector("summary").focus();
  }

  function startItems() {
    return Array.prototype.slice.call(document.querySelectorAll(".classic-start__content a[href]"));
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
    var opening = false;
    function select(icon) {
      icons.forEach(function (item) {
        if (item === icon) item.setAttribute("aria-selected", "true");
        else item.removeAttribute("aria-selected");
      });
    }
    function open(icon) {
      if (isPlaygroundLink(icon) && openPlayground(icon.querySelector("img").getBoundingClientRect())) {
        select(null);
        return;
      }
      var url = new URL(icon.href, location.href);
      var external = url.origin !== location.origin || /\.pdf$/i.test(url.pathname) || url.protocol === "mailto:";
      select(null);
      if (!external) setMinimized(false, { animate: true, from: icon.querySelector("img").getBoundingClientRect() });
      opening = true;
      icon.click();
      opening = false;
    }
    // Capture on window, ahead of page-transition.js's document-level capture,
    // so a selecting click never starts a navigation.
    window.addEventListener("click", function (event) {
      var icon = event.target.closest && event.target.closest(".classic-desktop__icon");
      if (!icon || opening) return;
      // One tap opens on touch; with a mouse the first click only selects.
      if (event.pointerType === "touch" || event.detail === 0) {
        event.preventDefault();
        open(icon);
        return;
      }
      event.preventDefault();
      select(icon);
      icon.focus();
      if (event.detail >= 2) open(icon);
    }, true);
    document.addEventListener("pointerdown", function (event) {
      if (!event.target.closest(".classic-desktop__icon")) select(null);
    });
    desktop.addEventListener("keydown", function (event) {
      var index = icons.indexOf(document.activeElement);
      var next = null;
      if (event.key === "ArrowDown" || event.key === "ArrowRight") next = icons[Math.min(icons.length - 1, index + 1)];
      else if (event.key === "ArrowUp" || event.key === "ArrowLeft") next = icons[Math.max(0, index - 1)];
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
    var taskbar = q(".classic-taskbar");
    if (!top || !status || innerWidth < 1000 || document.body.classList.contains("playground-page")) {
      root.style.removeProperty("--desk-top");
      root.style.removeProperty("--desk-bottom");
      return;
    }
    var gap = parseFloat(getComputedStyle(root).getPropertyValue("--desk-gap")) || 0;
    var deskTop = Math.round(gap + top.offsetHeight) + "px";
    var deskBottom = Math.round(gap + status.offsetHeight + (taskbar ? taskbar.offsetHeight : 0)) + "px";
    if (root.style.getPropertyValue("--desk-top") === deskTop && root.style.getPropertyValue("--desk-bottom") === deskBottom) return;
    root.style.setProperty("--desk-top", deskTop);
    root.style.setProperty("--desk-bottom", deskBottom);
    // The docked Playground sizes itself from the rail's height: let it re-measure.
    window.dispatchEvent(new Event("resize"));
  }

  function boot() {
    setMaximized(root.classList.contains("is-window-maximized"));
    syncTaskTitle();
    syncActive();
    tickClock();

    var task = q("[data-window-task]");
    var masthead = q(".classic-masthead");
    var start = q(".classic-start");
    // Delegated: the Playground page's Minimize button is added after mount.
    document.addEventListener("click", function (event) {
      if (event.target.closest("[data-window-minimize]")) {
        setMinimized(true, { animate: true });
        if (task) task.focus();
      } else if (event.target.closest("[data-window-maximize]")) {
        setMaximized(!root.classList.contains("is-window-maximized"), { persist: true, animate: true });
      }
    });
    addPlaygroundMinimize();
    document.addEventListener("site:companion-window", addPlaygroundMinimize);
    if (task) task.addEventListener("click", function () {
      if (playgroundOpen) closePlayground();
      else setMinimized(!root.classList.contains("is-window-minimized"), { animate: true });
    });
    var playgroundTask = q("[data-companion-task]");
    if (playgroundTask) playgroundTask.addEventListener("click", closePlayground);
    // From a tools-only dock the arcade and the weather open in the Playground
    // window; the same click then opens them there.
    window.addEventListener("click", function (event) {
      var tool = event.target.closest && event.target.closest('#live2d-widget.is-tools-only :is([data-danmaku-open], [data-vn-open="weather"])');
      if (tool && !playgroundOpen) openPlayground(tool.getBoundingClientRect());
    }, true);
    // Links to the Playground page (tabs, Start menu) open its window instead.
    // Capture on window, ahead of page-transition.js; modified clicks still
    // open the page in a new tab.
    window.addEventListener("click", function (event) {
      var anchor = event.target.closest && event.target.closest("a[href]");
      if (!anchor || anchor.closest(".classic-desktop") || !isPlaygroundLink(anchor)) return;
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      if (openPlayground(anchor.getBoundingClientRect())) event.preventDefault();
    }, true);
    // Restoring or closing the Playground window from its own caption.
    document.addEventListener("site:companion-window", function () {
      var api = playgroundApi();
      if (playgroundOpen && api && !api.isMaximized()) {
        playgroundOpen = false;
        syncPlaygroundTask();
        restoreHiddenChoice();
        setMinimized(false, { animate: true });
      }
    });
    document.addEventListener("site:live2d-toggle", function () {
      if (playgroundOpen && document.body.classList.contains("live2d-is-hidden")) {
        var api = playgroundApi();
        playgroundOpen = false;
        playgroundWasHidden = false;
        syncPlaygroundTask();
        if (api && api.isMaximized()) api.setMaximized(false);
        setMinimized(false, { animate: true });
      }
    });
    // Double-clicking the bare title bar toggles maximize, as in Win98.
    if (masthead) masthead.addEventListener("dblclick", function (event) {
      if (event.target.closest("a, button, input, select, [role='group'], [data-classic-options-slot]")) return;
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
          setMinimized(false, { animate: false });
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
    playgroundOpen = false;
    syncPlaygroundTask();
    setMinimized(false);
  });

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot, { once: true });
  else boot();
})();
