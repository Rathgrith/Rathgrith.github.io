/* Life for the desktop's ASCII portrait (_includes/ascii-portraits.html): a
   transparent overlay <pre> on the active portrait, on the same character
   grid (site/ascii-motion.js). A slow glint sweeps the face; Alice's snow
   drifts down, Marisa's sky twinkles and a shooting star crosses it, and
   Patchouli's seven-day glyphs rise and fade. It plays only while the portrait
   is uncovered: the window minimized or not over it. */
(function () {
  "use strict";
  if (!window.AsciiMotion) return;
  var hash = window.AsciiMotion.hash;
  var root = document.documentElement;
  var DENSE = /[=+*#%@]/;
  var WEEK = ["日", "月", "火", "水", "木", "金", "土"];

  function portrait() {
    var id = root.getAttribute("data-live2d-character");
    return document.querySelector('.classic-ascii-portrait[data-ascii-character="' + id + '"]');
  }

  // The portrait's own text, as rows of cells, for the glint.
  var cache = { node: null, lines: [], cols: 0 };
  function source() {
    var node = portrait();
    if (node && node !== cache.node) {
      var lines = node.textContent.replace(/\n$/, "").split("\n");
      cache = {
        node: node,
        lines: lines,
        cols: lines.reduce(function (max, line) { return Math.max(max, line.length); }, 0),
      };
    }
    return cache;
  }

  function glint(grid, t) {
    var lines = source().lines;
    var period = 16, sweep = (t % period) / 6;      // 6s sweep, 10s rest
    if (sweep > 1) return;
    var band = sweep * (grid.rows + 6) - 3;
    for (var y = Math.floor(band); y <= Math.floor(band) + 1; y += 1) {
      var line = lines[y] || "";
      for (var x = 0; x < line.length; x += 1) {
        var lean = Math.round((x - grid.cols / 2) * 0.08);   // the band slants
        if (DENSE.test(line[x]) && hash(x, y, Math.floor(t * 4)) > 0.25) grid.put(x, y + lean, line[x]);
      }
    }
  }

  // Alice: a light snowfall drifting down the blank margins around her.
  function snow(grid, t, lines) {
    for (var i = 0; i < 46; i += 1) {
      var speed = 1.2 + hash(i, 61) * 1.4;
      var span = grid.rows + 4;
      var y = (t * speed + hash(i, 62) * span) % span - 2;
      var x = hash(i, 63) * grid.cols + Math.sin(t * 0.6 + i) * 1.6;
      var row = Math.round(y), col = Math.round(x);
      if (row < 0 || row >= grid.rows) continue;
      var behind = (lines[row] || "")[col] || " ";
      if (behind !== " ") continue;            // never over the portrait
      grid.put(col, row, hash(i, 64) > 0.8 ? "*" : hash(i, 64) > 0.45 ? "·" : ".");
    }
  }

  function twinkle(grid, t, lines) {
    for (var y = 0; y < grid.rows; y += 1)
      for (var x = 0; x < grid.cols; x += 1) {
        var h = hash(x, y, 31);
        if (h > 0.012) continue;
        var behind = (lines[y] || "")[x] || " ";
        if (behind !== " " && behind !== ".") continue;   // margins only
        var blink = hash(x, y, Math.floor(t * 1.2 + h * 90));
        if (blink > 0.45) grid.put(x, y, blink > 0.85 ? "*" : "+");
      }
  }
  function shootingStar(grid, t) {
    var period = 5.5, cycle = Math.floor(t / period), age = t - cycle * period;
    if (age > 1.4 || hash(cycle, 41) < 0.2) return;
    var x0 = grid.cols * (0.55 + hash(cycle, 42) * 0.45), y0 = grid.rows * hash(cycle, 43) * 0.35;
    var travel = age / 1.4 * grid.rows * 0.7;
    var tail = ["*", "=", "-", "-", "~", ".", "."];
    tail.forEach(function (ch, k) {
      var d = travel - k * 0.8;
      if (d < 0) return;
      grid.put(x0 - d * 2.2, y0 + d, ch);
    });
  }

  function runes(grid, t) {
    for (var i = 0; i < 9; i += 1) {
      var speed = 0.7 + hash(i, 51) * 0.6;
      var span = grid.rows + 6;
      var y = grid.rows - ((t * speed + hash(i, 52) * span) % span);
      var x = Math.round(hash(i, 53) * (grid.cols - 2));
      if (y < 0 || y >= grid.rows) continue;
      // Near the top a glyph thins into dust before it disappears.
      if (y < grid.rows * 0.18) grid.put(x, y, y < grid.rows * 0.08 ? "." : "·");
      else grid.wide(x, y, WEEK[(i + Math.floor(t / 7)) % WEEK.length]);
    }
  }

  // Uncovered: the window minimized, or its frame clear of the portrait.
  function uncovered(overlay) {
    if (root.classList.contains("is-window-minimized")) return true;
    var frame = document.querySelector(".classic-frame");
    if (!frame) return true;
    var a = overlay.getBoundingClientRect(), b = frame.getBoundingClientRect();
    var w = Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left));
    var h = Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
    return a.width * a.height > 0 && (w * h) / (a.width * a.height) < 0.6;
  }

  function init() {
    var container = document.querySelector(".classic-ascii-portraits");
    if (!container || container.querySelector(".classic-ascii-fx")) return;
    var overlay = document.createElement("pre");
    overlay.className = "classic-ascii-fx";
    container.appendChild(overlay);
    var visible = false, checked = 0;
    var player = window.AsciiMotion.mount(overlay, {
      get cols() { return source().cols || 1; },
      get rows() { return source().lines.length || 1; },
      fps: 8,
      still: 2,
      active: function () {
        var now = performance.now();
        if (now - checked > 1000) {
          checked = now;
          visible = uncovered(overlay);
        }
        return visible;
      },
      frame: function (t, grid) {
        var id = root.getAttribute("data-live2d-character");
        var lines = source().lines;
        if (id === "alice") snow(grid, t, lines);
        else if (id === "marisa") { twinkle(grid, t, lines); shootingStar(grid, t); }
        else if (id === "patchouli") runes(grid, t);
        glint(grid, t);
      },
    });
    function wake() {
      checked = 0;
      player.refresh();
    }
    new MutationObserver(wake).observe(root, { attributes: true, attributeFilter: ["class", "data-live2d-character"] });
    window.addEventListener("resize", wake);
    // A covered portrait is re-checked now and then, in case the page scrolls.
    setInterval(function () { if (!visible) wake(); }, 2000);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init, { once: true });
  else init();
})();
