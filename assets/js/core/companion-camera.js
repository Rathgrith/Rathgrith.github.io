/* One view transform on the existing PIXI ticker. The canvas stays stationary. */
(function () {
  "use strict";
  var aperturePeriods = { alice: 8.8, marisa: 7.2, patchouli: 11.6 };
  var accentDuration = 1.9;

  window.CompanionCamera = {
    create: function (app, stage, lens) {
      var model = null, period = aperturePeriods.alice;
      var x = 0, top = 0, scale = 1, pivot = 0;
      var active = false, strength = 1, iris = 2, time = 0;
      var accent = 0, elapsed = 0;

      // Keep the eye line steady as the character leans in or draws back.
      function paint() {
        if (!model) return;
        var wave = Math.sin(Math.PI * elapsed / accentDuration);
        var zoom = 1 + accent * wave * wave;
        model.scale.set(scale * zoom);
        model.position.set(x, top + (pivot - top) * (1 - zoom));
      }
      function rest() {
        accent = elapsed = 0;
        stage.dataset.cameraShot = "neutral";
        paint();
      }
      function tick() {
        var dt = Math.min(app.ticker.deltaMS / 1000, .1);
        time += dt;
        var opening = .74 - .26 * Math.cos(time * Math.PI * 2 / period);
        lens.setAperture(opening * strength * iris);
        if (!accent) return;
        elapsed += dt;
        if (elapsed >= accentDuration) rest();
        else paint();
      }
      rest();
      return {
        frame: function (actor, character, centerX, y, baseScale, eyeLine) {
          if (model !== actor) {
            model = actor;
            period = aperturePeriods[character] || aperturePeriods.alice;
            lens.trackSubject(actor, character);
            time = 0;
          }
          x = centerX;
          top = y;
          scale = baseScale;
          pivot = eyeLine;
          paint();
        },
        line: function (line) {
          // Let each accent finish independently of typing, replies and rapid skips.
          if (!active || !model || accent) return;
          if (line.effect === "blush") accent = .04;
          else if (line.effect === "surprise") accent = -.03;
          else return;
          stage.dataset.cameraShot = accent > 0 ? "closer" : "wider";
        },
        release: function () {
          model = null;
          lens.trackSubject(null);
          rest();
        },
        setActive: function (enabled, amount, fNumber, viewfinder) {
          strength = Math.max(0, Math.min(1, amount));
          // The authored blur radii are calibrated at f/4. A new lens opens at f/2.
          iris = 4 / Math.max(2, Math.min(5.6, fNumber || 2));
          stage.toggleAttribute("data-lens-engaged", viewfinder);
          // Reduced motion still permits a static photograph at the selected stop.
          if (!enabled) lens.setAperture(viewfinder ? .74 * strength * iris : 0);
          if (enabled === active) return;
          active = enabled;
          stage.toggleAttribute("data-camera-active", enabled);
          if (enabled) app.ticker.add(tick, null, window.PIXI.UPDATE_PRIORITY.HIGH);
          else {
            app.ticker.remove(tick);
            rest();
          }
        },
      };
    },
  };
})();
