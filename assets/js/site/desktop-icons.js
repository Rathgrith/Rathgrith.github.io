/* Reorder the shortcut strip, or move shortcuts freely on the bare desktop.
   Leave conventional clicks, touch activation and launching to window-chrome. */
(function () {
  "use strict";
  var desktop = document.querySelector(".classic-desktop");
  if (!desktop) return;
  var icons = Array.from(desktop.querySelectorAll(".classic-desktop__icon"));
  if (!icons.length) return;
  var root = document.documentElement;
  var taskbar = document.querySelector(".classic-taskbar");
  var wide = matchMedia("(min-width: 1000px)");
  var key = "site-desktop-icons:" + icons.map(function (icon) { return icon.textContent.trim(); }).join("|");
  var order = icons.map(function (_, i) { return i; });
  var positions = [];
  var drag, suppressClick, grid;
  try {
    var saved = JSON.parse(localStorage.getItem(key));
    if (saved && Array.isArray(saved.order) && saved.order.length === order.length &&
        order.every(function (i) { return saved.order.includes(i); })) {
      order = saved.order;
      if (Array.isArray(saved.positions)) positions = saved.positions.slice(0, icons.length);
    }
  } catch (_) { /* Private browsing or unavailable storage. */ }

  function changed() {
    return positions.length > 0 || order.some(function (id, i) { return id !== i; });
  }
  function save() {
    try {
      if (changed()) localStorage.setItem(key, JSON.stringify({ order: order, positions: positions }));
      else localStorage.removeItem(key);
    } catch (_) { /* Layout is still usable for the current visit. */ }
  }
  function expanded() {
    return wide.matches && root.classList.contains("is-window-minimized");
  }
  function clamp(n, limit) { return Math.max(0, Math.min(n, limit)); }
  function overlaps(a, b) {
    return Math.abs(a.x - b.x) < grid.width && Math.abs(a.y - b.y) < grid.height;
  }

  // An icon's label can grow when the desktop crosses a height breakpoint.
  // Resolve collisions at the current size without rewriting the saved layout.
  function layout(align) {
    cancel();
    var full = expanded();
    desktop.classList.toggle("is-icon-desktop", full);
    var reordered = wide.matches && order.some(function (id, i) { return id !== i; });
    order.forEach(function (id, i) {
      icons[id].style.order = reordered ? i : "";
    });
    if (!full) return;
    var width = icons[0].offsetWidth;
    var height = Math.ceil(Math.max.apply(null, icons.map(function (icon) { return icon.getBoundingClientRect().height; })));
    if (!width || !height) return;
    var bottom = desktop.clientHeight;
    if (taskbar) bottom = Math.min(bottom, taskbar.getBoundingClientRect().top - desktop.offsetTop);
    grid = { width: width, height: height, right: desktop.clientWidth - width, bottom: bottom - height };
    var cells = [];
    for (var x = 0; x <= grid.right; x += width + 10)
      for (var y = 0; y <= grid.bottom; y += height + 4) cells.push({ x: x, y: y });
    var occupied = [];
    order.forEach(function (id, slot) {
      var pos = positions[id];
      if (!pos || !Number.isFinite(pos.x) || !Number.isFinite(pos.y)) pos = cells[slot] || { x: 0, y: 0 };
      var point = { x: clamp(pos.x, grid.right), y: clamp(pos.y, grid.bottom) };
      function free(candidate) { return !occupied.some(function (used) { return overlaps(candidate, used); }); }
      if (align || !free(point)) {
        var best = Infinity;
        cells.forEach(function (cell) {
          var distance = Math.hypot(cell.x - pos.x, cell.y - pos.y);
          if (distance < best && free(cell)) { best = distance; point = cell; }
        });
      }
      occupied.push(point);
      icons[id].style.setProperty("--icon-x", point.x + "px");
      icons[id].style.setProperty("--icon-y", point.y + "px");
    });
  }
  function snapshot() {
    return icons.map(function (icon) { return { x: icon.offsetLeft, y: icon.offsetTop }; });
  }

  function select(icon) {
    icons.forEach(function (item) { item.removeAttribute("aria-selected"); });
    icon.setAttribute("aria-selected", "true");
  }

  // Once the shortcuts are rearranged DOM order no longer describes their
  // neighbours. Prefer an icon in the same row or column, then a diagonal.
  desktop.addEventListener("keydown", function (event) {
    if (!wide.matches || !changed() || event.altKey || event.metaKey || event.ctrlKey) return;
    var origin = event.target.closest(".classic-desktop__icon");
    if (!origin || !/^Arrow(Left|Right|Up|Down)$/.test(event.key)) return;
    var horizontal = event.key === "ArrowRight" || event.key === "ArrowLeft";
    var sign = event.key === "ArrowRight" || event.key === "ArrowDown" ? 1 : -1;
    var next, best = Infinity;
    icons.forEach(function (icon) {
      if (icon.offsetLeft >= desktop.clientWidth) return;
      var dx = icon.offsetLeft - origin.offsetLeft;
      var dy = icon.offsetTop - origin.offsetTop;
      var along = sign * (horizontal ? dx : dy);
      var across = Math.abs(horizontal ? dy : dx);
      var score = along + 2 * across;
      if (along > 0 && score < best) { next = icon; best = score; }
    });
    event.preventDefault();
    event.stopImmediatePropagation();
    if (next) {
      select(next);
      next.focus({ preventScroll: true });
    }
  }, true);

  function cancel() {
    if (!drag) return;
    drag.icon.style.transform = "";
    drag.icon.classList.remove("is-moving-icon");
    if (drag.target) drag.target.classList.remove("is-drop-target");
    drag = null;
  }
  desktop.addEventListener("dragstart", function (event) {
    if (wide.matches) event.preventDefault();
  });
  desktop.addEventListener("pointerdown", function (event) {
    suppressClick = null;
    var icon = event.target.closest(".classic-desktop__icon");
    if (!wide.matches || event.button !== 0 || event.pointerType === "touch" || !event.isPrimary || !icon) return;
    drag = { icon: icon, pointer: event.pointerId, x: event.clientX, y: event.clientY, from: snapshot() };
    icon.setPointerCapture(event.pointerId);
  });
  desktop.addEventListener("pointermove", function (event) {
    if (!drag || event.pointerId !== drag.pointer) return;
    var dx = event.clientX - drag.x, dy = event.clientY - drag.y;
    if (!drag.point && Math.hypot(dx, dy) < 5) return;
    var icon = drag.icon;
    if (!drag.point) {
      // The browser may still synthesize a click after capture or Escape.
      suppressClick = icon;
      icon.classList.add("is-moving-icon");
      select(icon);
    }
    var area = desktop.getBoundingClientRect();
    var w = icon.offsetWidth, h = icon.offsetHeight;
    var x = clamp(icon.offsetLeft + dx, area.width - w);
    var y = clamp(icon.offsetTop + dy, expanded() ? grid.bottom : area.height - h);
    drag.point = { x: x, y: y };
    icon.style.transform = "translate(" + (x - icon.offsetLeft) + "px," + (y - icon.offsetTop) + "px)";
    if (drag.target) drag.target.classList.remove("is-drop-target");
    drag.target = icons.find(function (other) {
      return other !== icon && other.offsetLeft < area.width &&
        Math.abs(other.offsetTop - y) < h / 2 && Math.abs(other.offsetLeft - x) < w / 2;
    });
    if (drag.target) drag.target.classList.add("is-drop-target");
  });
  desktop.addEventListener("pointerup", function (event) {
    if (!drag || drag.pointer !== event.pointerId) return;
    if (!drag.point) return cancel();
    var source = icons.indexOf(drag.icon), target = icons.indexOf(drag.target);
    if (expanded()) {
      positions = drag.from;
      if (target !== -1) {
        positions[source] = drag.from[target];
        positions[target] = drag.from[source];
      } else positions[source] = drag.point;
    } else if (target !== -1) {
      var a = order.indexOf(source), b = order.indexOf(target);
      order[a] = target;
      order[b] = source;
    }
    layout(false);
    save();
  });
  window.addEventListener("click", function (event) {
    if (!suppressClick || !suppressClick.contains(event.target) || !event.detail) return;
    suppressClick = null;
    event.preventDefault();
    event.stopImmediatePropagation();
  }, true);
  desktop.addEventListener("lostpointercapture", cancel);
  window.addEventListener("blur", cancel);
  window.addEventListener("keydown", function (event) {
    if (event.key === "Escape" && drag && drag.point) {
      event.preventDefault();
      event.stopImmediatePropagation();
      cancel();
    }
  }, true);
  window.addEventListener("resize", function () { layout(false); });
  new MutationObserver(function () {
    if (expanded() !== desktop.classList.contains("is-icon-desktop")) layout(false);
  }).observe(root, { attributes: true, attributeFilter: ["class"] });
  if (document.fonts) document.fonts.ready.then(function () { layout(false); });
  window.SiteDesktopIcons = {
    hasLayout: changed,
    arrange: function () {
      order = icons.map(function (_, i) { return i; });
      positions = [];
      layout(false);
      save();
    },
    align: function () {
      if (!expanded()) return;
      layout(true);
      positions = snapshot();
      save();
    },
  };
  layout(false);
})();
