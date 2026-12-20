/* Keep a modal mounted until its exit finishes; controllers own its contents. */
(function () {
  var reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  var playing = new Map();

  function cancel(root) {
    var state = playing.get(root);
    if (!state) return;
    playing.delete(root);
    clearTimeout(state.timeout);
    delete root.dataset.panelMotion;
    state.animation.cancel();
  }

  function play(root, target, closing, done, immediate) {
    var previous = playing.get(root);
    if (closing && previous && previous.closing && !immediate) return;
    var style = closing && previous ? getComputedStyle(target) : null;
    var start = style ? { opacity: style.opacity, transform: style.transform } : null;
    cancel(root);
    if (immediate || reduced.matches || !target.animate) {
      if (done) done();
      return;
    }
    var duration = closing ? 140 : 240;
    var rest = { opacity: 1, transform: "translateY(0) scale(1)" };
    var folded = { opacity: 0, transform: "translateY(10px) scale(.985)" };
    root.dataset.panelMotion = closing ? "closing" : "opening";
    var animation = target.animate(closing ? [start || rest, folded] : [folded, rest], {
      duration: duration,
      easing: closing ? "cubic-bezier(.4,0,1,1)" : "cubic-bezier(.2,.7,.2,1)",
      fill: "both",
    });
    var state = { animation: animation, closing: closing, done: done, timeout: 0 };
    playing.set(root, state);
    function finish() {
      if (playing.get(root) !== state) return;
      cancel(root);
      if (done) done();
    }
    animation.finished.then(finish, finish);
    // A suspended/unsupported animation must never leave a dialog stuck open.
    state.timeout = setTimeout(finish, duration + 100);
  }

  function settle() {
    Array.from(playing.entries()).forEach(function (entry) {
      cancel(entry[0]);
      if (entry[1].done) entry[1].done();
    });
  }
  reduced.addEventListener("change", function () { if (reduced.matches) settle(); });
  window.addEventListener("beforeprint", settle);
  window.SitePanelMotion = {
    enter: function (root, target) {
      document.dispatchEvent(new Event("site:panel-opening"));
      play(root, target || root, false);
    },
    exit: function (root, done, immediate, target) { play(root, target || root, true, done, immediate); },
    cancel: cancel,
  };
})();
