/* Small ASCII animations: a piece is a function that draws one frame of
   characters for time t into a grid; AsciiMotion.mount plays it in a <pre>.
   Pieces play only while their <pre> is on screen, the tab is open and the
   piece's own active() test passes, at a low frame rate. With reduced motion
   they show one still frame. Everything is decoration (aria-hidden).

   piece = {
     rows, cols            fixed size, or cols: "fit" to fill the <pre>'s width
     fps                   frames per second (default 10)
     still                 the time shown with reduced motion (default 0)
     frame(t, grid, ctx)   draw into the grid; ctx holds the piece's state
     active()              optional: false pauses the piece
   }
   grid.put(x, y, ch) / grid.wide(x, y, ch) for full-width glyphs (kanji) /
   grid.get(x, y); AsciiMotion.hash(a, b, c) is a stable pseudo-random 0..1. */
(function () {
  "use strict";
  var reduced = matchMedia("(prefers-reduced-motion: reduce)");

  function hash(a, b, c) {
    var h = Math.sin(a * 127.1 + (b || 0) * 311.7 + (c || 0) * 74.7) * 43758.5453;
    return h - Math.floor(h);
  }

  function Grid(cols, rows) {
    this.cols = cols;
    this.rows = rows;
    this.cells = new Array(cols * rows);
    this.clear();
  }
  Grid.prototype.clear = function () {
    for (var i = 0; i < this.cells.length; i += 1) this.cells[i] = " ";
  };
  Grid.prototype.put = function (x, y, ch) {
    x = Math.round(x);
    y = Math.round(y);
    if (x < 0 || y < 0 || x >= this.cols || y >= this.rows) return;
    this.cells[y * this.cols + x] = ch;
  };
  Grid.prototype.get = function (x, y) {
    if (x < 0 || y < 0 || x >= this.cols || y >= this.rows) return " ";
    return this.cells[y * this.cols + x];
  };
  // A full-width glyph spans about two cells: it takes the next one too.
  Grid.prototype.wide = function (x, y, ch) {
    x = Math.round(x);
    y = Math.round(y);
    if (x < 0 || y < 0 || x + 1 >= this.cols || y >= this.rows) return;
    this.cells[y * this.cols + x] = ch;
    this.cells[y * this.cols + x + 1] = "";
  };
  Grid.prototype.text = function () {
    var lines = [];
    for (var y = 0; y < this.rows; y += 1)
      lines.push(this.cells.slice(y * this.cols, (y + 1) * this.cols).join(""));
    return lines.join("\n");
  };

  // The width of one monospace cell in the <pre>'s font.
  function cellWidth(pre) {
    var probe = document.createElement("span");
    probe.textContent = "0000000000";
    probe.style.cssText = "position:absolute;visibility:hidden;white-space:pre";
    pre.appendChild(probe);
    var width = probe.getBoundingClientRect().width / 10;
    probe.remove();
    return width || 6;
  }

  function mount(pre, piece) {
    var grid = null,
      ctx = {},
      frame = 0,
      last = 0,
      began = performance.now(),
      onScreen = !("IntersectionObserver" in window),
      stopped = false;
    var interval = 1000 / (piece.fps || 10);
    pre.setAttribute("aria-hidden", "true");

    function size() {
      var cols = piece.cols === "fit"
        ? Math.max(8, Math.floor(pre.clientWidth / cellWidth(pre)))
        : piece.cols;
      if (!grid || grid.cols !== cols || grid.rows !== piece.rows) grid = new Grid(cols, piece.rows);
    }
    function draw(t) {
      size();
      grid.clear();
      piece.frame(t, grid, ctx);
      var text = grid.text();
      if (pre.textContent !== text) pre.textContent = text;
    }
    function running() {
      return !stopped && onScreen && !document.hidden && !reduced.matches &&
        (!piece.active || piece.active());
    }
    function tick(now) {
      frame = 0;
      if (!running()) return;
      if (now - last >= interval) {
        last = now;
        draw((now - began) / 1000);
      }
      frame = requestAnimationFrame(tick);
    }
    function sync() {
      if (stopped) return;
      if (reduced.matches) {
        cancelAnimationFrame(frame);
        frame = 0;
        draw(piece.still || 0);
      } else if (running() && !frame) frame = requestAnimationFrame(tick);
    }

    if ("IntersectionObserver" in window) {
      var observer = new IntersectionObserver(function (entries) {
        onScreen = entries[entries.length - 1].isIntersecting;
        sync();
      });
      observer.observe(pre);
    }
    if (piece.cols === "fit" && window.ResizeObserver) {
      new ResizeObserver(function () {
        if (reduced.matches) draw(piece.still || 0);
        else if (!frame && running()) draw((performance.now() - began) / 1000);
      }).observe(pre);
    }
    document.addEventListener("visibilitychange", sync);
    reduced.addEventListener("change", sync);
    draw(reduced.matches ? piece.still || 0 : 0);
    sync();
    return {
      // Call after the piece's state or active() changes.
      refresh: function () {
        if (reduced.matches) draw(piece.still || 0);
        else if (!frame && running()) draw((performance.now() - began) / 1000);
        sync();
      },
      stop: function () {
        stopped = true;
        cancelAnimationFrame(frame);
        if (observer) observer.disconnect();
        document.removeEventListener("visibilitychange", sync);
      },
    };
  }

  window.AsciiMotion = { mount: mount, hash: hash };
})();
