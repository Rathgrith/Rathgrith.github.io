/* Desktop-only gestures and system menus. The article keeps its browser menu,
   native links, document scrolling and Back/Forward history. */
(function () {
  "use strict";
  var root = document.documentElement;
  var desktop = matchMedia("(min-width: 1000px) and (min-height: 500px)");
  var page = window.SiteWindowChrome;
  var apps = window.SiteFloatWindow;
  var icons = window.SiteDesktopIcons;
  var caption = document.querySelector(".classic-masthead");
  if (!caption || !page || !apps) return;
  var emblem = caption.querySelector(".classic-masthead-icon");
  var topBar = caption.closest("[data-window-top]");
  var status = document.querySelector(".classic-statusbar");
  var taskbar = document.querySelector(".classic-taskbar");
  var start = taskbar.querySelector(".classic-start");
  var grip = document.createElement("i");
  grip.className = "desktop-size-grip";
  status.appendChild(grip);

  function minimized() { return root.classList.contains("is-window-minimized"); }
  function maximized() { return root.classList.contains("is-window-maximized"); }
  function deskWidth() { return Math.round(taskbar.getBoundingClientRect().right); }
  function floor() { return Math.round(taskbar.getBoundingClientRect().top); }
  function clamp(value, min, max) { return Math.round(Math.max(min, Math.min(max, value))); }

  // Draw just the moving frame until release, so the document reflows once.
  var geometry, tracking;
  function constrain(box) {
    var width = deskWidth(), height = floor();
    var minWidth = Math.min(width, 880), minHeight = Math.min(height, 420);
    var x = clamp(box.x, 0, width - minWidth);
    var y = clamp(box.y, 0, height - minHeight);
    return { x: x, y: y, width: clamp(box.width, minWidth, width - x),
      height: clamp(box.height, minHeight, height - y) };
  }
  function layout() {
    root.classList.toggle("is-desk-placed", Boolean(geometry && desktop.matches));
    if (!geometry || !desktop.matches) return;
    var b = constrain(geometry);
    root.style.setProperty("--win-x", b.x + "px");
    root.style.setProperty("--win-y", b.y + "px");
    root.style.setProperty("--win-right", (deskWidth() - b.x - b.width) + "px");
    root.style.setProperty("--win-bottom", (floor() - b.y - b.height) + "px");
  }
  function place(box) {
    geometry = box;
    layout();
    page.measure();
    window.dispatchEvent(new Event("resize"));
  }
  function draw(dx, dy) {
    var b = tracking.from;
    var target = constrain(tracking.size ?
      { x: b.x, y: b.y, width: b.width + dx, height: b.height + dy } :
      { x: b.x + dx, y: b.y + dy, width: b.width, height: b.height });
    tracking.target = target;
    var outline = tracking.outline;
    outline.style.left = target.x + "px";
    outline.style.top = target.y + "px";
    outline.style.width = target.width + "px";
    outline.style.height = target.height + "px";
    if (!outline.isConnected) document.body.appendChild(outline);
  }
  function end(commit) {
    if (!tracking) return;
    var state = tracking;
    tracking = null;
    state.outline.remove();
    if (state.handle && state.handle.hasPointerCapture(state.id)) state.handle.releasePointerCapture(state.id);
    if (commit && state.target) place(state.target);
  }
  function begin(size, event) {
    if (!desktop.matches || maximized() || minimized() || tracking) return;
    var bar = topBar.getBoundingClientRect();
    var outline = document.createElement("div");
    outline.className = "desktop-move-outline";
    outline.setAttribute("aria-hidden", "true");
    tracking = { from: { x: bar.left, y: bar.top, width: bar.width,
      height: status.getBoundingClientRect().bottom - bar.top }, size: size, outline: outline, dx: 0, dy: 0 };
    if (!event) { draw(0, 0); return; }
    tracking.id = event.pointerId;
    tracking.handle = event.currentTarget;
    tracking.x = event.clientX;
    tracking.y = event.clientY;
    tracking.handle.setPointerCapture(event.pointerId);
    event.preventDefault();
  }
  [caption, grip].forEach(function (handle) {
    handle.addEventListener("pointerdown", function (e) {
      if (!e.isPrimary || e.button !== 0 || e.target.closest("a,button,.classic-utilities,.classic-masthead-icon")) return;
      begin(handle === grip, e);
    });
    handle.addEventListener("pointermove", function (e) {
      if (!tracking || tracking.id !== e.pointerId) return;
      var dx = e.clientX - tracking.x, dy = e.clientY - tracking.y;
      if (tracking.target || Math.hypot(dx, dy) > 4) draw(dx, dy);
    });
    ["pointerup", "lostpointercapture", "pointercancel"].forEach(function (type) {
      handle.addEventListener(type, function (e) {
        if (tracking && tracking.id === e.pointerId) end(type === "pointerup");
      });
    });
  });
  window.addEventListener("keydown", function (e) {
    if (!tracking) return;
    if (e.key === "Escape" || e.key === "Enter") end(e.key === "Enter");
    else if (!tracking.handle && e.key.startsWith("Arrow")) {
      var step = e.ctrlKey ? 1 : 10;
      if (e.key === "ArrowLeft") tracking.dx -= step;
      if (e.key === "ArrowRight") tracking.dx += step;
      if (e.key === "ArrowUp") tracking.dy -= step;
      if (e.key === "ArrowDown") tracking.dy += step;
      draw(tracking.dx, tracking.dy);
    } else { if (!tracking.handle) end(false); return; }
    e.preventDefault();
    e.stopPropagation();
  }, true);

  var menu = document.createElement("div");
  menu.className = "desktop-menu";
  menu.dataset.desktopMenu = "";
  menu.setAttribute("role", "menu");
  menu.hidden = true;
  document.body.appendChild(menu);
  var source;
  function dismiss(focus) {
    if (menu.hidden) return;
    menu.hidden = true;
    emblem.setAttribute("aria-expanded", "false");
    if (focus === true && source && source.isConnected) source.focus({ preventScroll: true });
    source = null;
  }
  function show(target, x, y, title, items) {
    document.dispatchEvent(new Event("site:dismiss-popups"));
    start.open = false;
    source = target;
    menu.setAttribute("aria-label", title);
    menu.replaceChildren();
    items.forEach(function (item) {
      if (!item) {
        var line = document.createElement("div");
        line.setAttribute("role", "separator");
        menu.appendChild(line);
        return;
      }
      var button = document.createElement("button");
      button.type = "button";
      button.setAttribute("role", "menuitem");
      button.tabIndex = -1;
      button.disabled = !item.run;
      if (item.primary) button.dataset.default = "";
      var image = item.icon ? item.icon.cloneNode(true) : document.createElementNS("http://www.w3.org/2000/svg", "svg");
      image.setAttribute("aria-hidden", "true");
      button.appendChild(image);
      button.appendChild(document.createTextNode(item.label));
      button.addEventListener("pointerenter", function () {
        if (!button.disabled) button.focus({ preventScroll: true });
      });
      button.addEventListener("click", function () {
        dismiss(false);
        item.run();
      });
      menu.appendChild(button);
    });
    menu.hidden = false;
    menu.style.left = clamp(x, 3, deskWidth() - menu.offsetWidth - 3) + "px";
    menu.style.top = clamp(y, 3, innerHeight - menu.offsetHeight - 3) + "px";
    menu.querySelector("button:enabled").focus({ preventScroll: true });
    if (target === emblem) emblem.setAttribute("aria-expanded", "true");
  }
  menu.addEventListener("keydown", function (e) {
    var options = Array.from(menu.querySelectorAll("button:enabled"));
    var i = options.indexOf(document.activeElement);
    if (e.key === "Escape" || e.key === "Tab") {
      dismiss(true);
      if (e.key === "Tab") return;
    } else if (["Home","End","ArrowDown","ArrowUp"].includes(e.key)) {
      var next = e.key === "Home" ? 0 : e.key === "End" ? options.length - 1 : i + (e.key === "ArrowDown" ? 1 : -1);
      options[(next + options.length) % options.length].focus();
    } else return;
    e.preventDefault();
    e.stopPropagation();
  });
  function systemItems(id) {
    var win = id && apps.window(id);
    var down = win ? apps.isMinimized(id) : minimized();
    var full = win ? win.classList.contains("is-maximized") : maximized();
    var toggle = function (on) { if (win) apps.maximize(id, on); else page.maximize(on); };
    var items = [{ label: "Restore", run: (down || full) && function () {
      if (!down) toggle(false);
      else if (win) apps.restore(id);
      else page.restore();
    }, icon: caption.querySelector(".classic-caption-restore") }];
    if (!win) {
      items.push({ label: "Move", run: !full && !down && function () { page.restore(); begin(false); } },
        { label: "Size", run: !full && !down && function () { page.restore(); begin(true); } });
    }
    items.push({ label: "Minimize", icon: caption.querySelector("[data-window-minimize] svg"),
      run: !down && function () { if (win) apps.minimize(id); else page.minimize(); } },
      { label: "Maximize", icon: caption.querySelector(".classic-caption-max"),
        run: (!full || down) && function () { toggle(true); } }, null,
      { label: "Close", icon: caption.querySelector("[data-window-close] svg"),
        run: function () { if (win) apps.close(id); else page.close(); } });
    return items;
  }
  var hiddenTasks = [];
  function desktopItems() {
    var openApps = Array.from(document.querySelectorAll(".classic-float:not([hidden])"), function (w) { return w.dataset.floatWindow; });
    var canHide = openApps.length || !minimized();
    if (!canHide) hiddenTasks = hiddenTasks.filter(function (id) {
      return id === "page" ? !root.classList.contains("is-window-closed") : apps.isMinimized(id);
    });
    return [
      { label: canHide ? "Minimize All Windows" : "Undo Minimize All", run: canHide ? function () {
        var active = apps.activeId();
        hiddenTasks = openApps.filter(function (id) { return id !== active; });
        if (!minimized()) { hiddenTasks.push("page"); page.minimize(true); }
        if (active) hiddenTasks.push(active);
        openApps.forEach(function (id) { apps.minimize(id); });
      } : hiddenTasks.length && function () {
        hiddenTasks.forEach(function (id) {
          if (id === "page") page.restore();
          else if (apps.isMinimized(id)) apps.restore(id);
        });
        hiddenTasks = [];
      } },
      { label: "Reset Window Position", run: geometry && function () { place(null); } },
      null,
      { label: "Arrange Icons", run: icons && icons.arrange },
      { label: "Line Up Icons", run: icons && minimized() && icons.align },
      null,
      { label: "Run…", icon: document.querySelector("[data-desktop-run] img"),
        run: function () { document.querySelector("[data-desktop-run]").click(); } },
    ];
  }
  function openContext(target, x, y) {
    var icon = target.closest(".classic-desktop__icon");
    var task = target.closest(".classic-taskbar__task");
    var bar = target.closest(".classic-masthead, [data-float-titlebar]");
    if (icon) {
      document.querySelectorAll(".classic-desktop__icon[aria-selected]").forEach(function (el) { el.removeAttribute("aria-selected"); });
      icon.setAttribute("aria-selected", "true");
      var entries = [{ label: "Open", primary: true, icon: icon.querySelector("img"), run: function () { icon.click(); } }];
      if (icon.protocol === "http:" || icon.protocol === "https:") {
        entries.push({ label: "Open in New Tab", run: function () { window.open(icon.href, "_blank", "noopener,noreferrer"); } });
      }
      entries.push(null, { label: "Arrange Icons", run: icons && icons.arrange });
      show(icon, x, y, icon.textContent.trim(), entries);
    } else if (task || bar) {
      var app = bar && bar.closest("[data-float-window]");
      var id = task ? task.dataset.floatTask : app && app.dataset.floatWindow;
      show(task || (app && app.querySelector("[data-float-close]")) || emblem, x, y, "Window", systemItems(id));
    } else if (target === root || target === document.body || target.matches(".classic-desktop, .classic-taskbar, .classic-taskbar__tray") ||
      (target.closest(".classic-frame") && (y < topBar.getBoundingClientRect().top || y > status.getBoundingClientRect().bottom))) {
      show(start.querySelector("summary"), x, y, "Desktop", desktopItems());
    } else return false;
    return true;
  }
  document.addEventListener("contextmenu", function (e) {
    if (!desktop.matches || e.shiftKey || e.pointerType === "touch" || e.target.closest("input, textarea, .classic-utilities, .classic-start, [data-clock-panel]")) return;
    if (openContext(e.target, e.clientX, e.clientY)) e.preventDefault();
  });
  document.addEventListener("keydown", function (e) {
    if (!desktop.matches || e.defaultPrevented || e.target.closest("input, textarea, [contenteditable], dialog, .desktop-menu")) return;
    if (e.key === "ContextMenu" || (e.key === "F10" && e.shiftKey)) {
      var rect = e.target.getBoundingClientRect();
      if (openContext(e.target, rect.left + 8, rect.top + 12)) e.preventDefault();
    }
    if (e.altKey && e.code === "Space" && !minimized() && !apps.activeId()) {
      e.preventDefault();
      emblem.click();
    }
  });
  function iconSetup() {
    if (desktop.matches) {
      emblem.setAttribute("role", "button");
      emblem.setAttribute("aria-label", "Window menu");
      emblem.setAttribute("aria-haspopup", "menu");
      emblem.setAttribute("aria-expanded", "false");
      emblem.tabIndex = 0;
    } else ["tabindex","role","aria-label","aria-haspopup","aria-expanded"].forEach(function (attr) { emblem.removeAttribute(attr); });
  }
  emblem.addEventListener("click", function (e) {
    if (!desktop.matches) return;
    if (e.detail > 1) { dismiss(); page.close(); return; }
    if (source === emblem && !menu.hidden) { dismiss(true); return; }
    var rect = emblem.getBoundingClientRect();
    show(emblem, rect.left, caption.getBoundingClientRect().bottom, "Window", systemItems());
  });
  emblem.addEventListener("keydown", function (e) {
    if (e.key === "Enter" || e.key === " ") { e.preventDefault(); emblem.click(); }
  });
  document.addEventListener("pointerdown", function (e) {
    if (!menu.contains(e.target) && e.target !== emblem) dismiss();
    if (tracking && !tracking.handle) end(true);
  }, true);
  document.addEventListener("site:dismiss-popups", dismiss);
  document.addEventListener("site:anchor-navigated", dismiss);
  document.addEventListener("focusin", function (event) {
    if (!menu.hidden && !menu.contains(event.target)) dismiss();
  });
  window.addEventListener("wheel", function (e) { if (!menu.contains(e.target)) dismiss(); }, { passive: true });
  document.addEventListener("site:before-content-replace", dismiss);
  window.addEventListener("blur", function () { end(false); dismiss(); });
  window.addEventListener("resize", function () {
    end(false);
    dismiss();
    layout();
    page.measure();
  });
  desktop.addEventListener("change", iconSetup);
  iconSetup();

  // Like a browser of the era, show link destinations in the status bar.
  var locationLabel = status.querySelector("[data-status-page]");
  ["pointerover", "focusin", "pointerout", "focusout"].forEach(function (name) {
    document.addEventListener(name, function (e) {
      if (!desktop.matches || !e.target.closest(".classic-frame a[href]")) return;
      var link = e.target.closest("a");
      locationLabel.textContent = name === "focusout" || name === "pointerout" ? location.pathname : link.href;
    });
  });
})();
