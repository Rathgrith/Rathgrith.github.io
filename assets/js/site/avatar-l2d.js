/* Interactive 2.5D Live2D-style layered avatar renderer for the profile portrait.
 * Self-contained and completely independent of the companion Live2D window.
 * Driven purely by pointer tracking, hover/pat/cheek/flick gestures, breathing & auto-blink.
 * Keeps .author__avatar-link hit-testing, click-to-preview, and no-JS/reduced-motion fallbacks intact.
 */
(function (scope) {
  "use strict";

  // Breath uses radians/second. The other timing and travel factors are relative to Alice.
  var SUPPORTED_RIGS = {
    alice: {
      enabled: true,
      basePath: "/assets/images/avatar-l2d/alice/",
      fxProfile: "alice",
      breathRate: 1.52, blinkDuration: 1, idleRange: 1, followSpeed: 1,
    },
    marisa: {
      enabled: true,
      basePath: "/assets/images/avatar-l2d/marisa/",
      fxProfile: "marisa",
      breathRate: 1.71, blinkDuration: 0.88, idleRange: 1.16, followSpeed: 1.12,
    },
    patchouli: {
      enabled: true,
      basePath: "/assets/images/avatar-l2d/patchouli/",
      fxProfile: "patchouli",
      breathRate: 1.28, blinkDuration: 1.16, idleRange: 0.78, followSpeed: 0.84,
    },
  };

  var PORTRAIT_ZOOM = 1.045;

  var clamp = function (v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  };

  var lerp = function (a, b, t) {
    return a + (b - a) * t;
  };

  var smoothstep = function (edge0, edge1, x) {
    var t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
    return t * t * (3 - 2 * t);
  };

  function makeSpring(value, stiffness, damping) {
    return {
      v: value || 0,
      vel: 0,
      target: value || 0,
      k: stiffness || 140,
      d: damping || 16,
    };
  }

  function stepSpring(s, dt) {
    var force = (s.target - s.v) * s.k - s.vel * s.d;
    s.vel += force * dt;
    s.v += s.vel * dt;
    return s.v;
  }

  function assetUrl(path) {
    if (scope.SiteAssets && typeof scope.SiteAssets.url === "function") {
      return scope.SiteAssets.url(path);
    }
    return path;
  }

  function loadImage(src) {
    return new Promise(function (resolve, reject) {
      var img = new Image();
      img.decoding = "async";
      img.onload = function () {
        resolve(img);
      };
      img.onerror = function () {
        reject(new Error("Failed to load avatar layer: " + src));
      };
      img.src = src;
    });
  }

  // Remove stray expression fragments and restore shadows lost when the
  // head was cut away from the neck. Bake once before caching the rig.
  function prepareLayers(images, rig, portrait) {
    var masks = rig.faceMasks;
    if (!masks || typeof Path2D !== "function") return;

    function surface(layer) {
      var canvas = document.createElement("canvas");
      canvas.width = layer.img.width;
      canvas.height = layer.img.height;
      var ctx = canvas.getContext("2d");
      ctx.scale(canvas.width / layer.w, canvas.height / layer.h);
      ctx.translate(-layer.x, -layer.y);
      return ctx;
    }

    function matte(layer, path, feather) {
      var ctx = surface(layer);
      ctx.save();
      // Use the soft shadow alone on browsers without Canvas 2D filters.
      if ("filter" in ctx) {
        ctx.filter = "blur(" + feather + "px)";
      } else {
        ctx.shadowColor = "black";
        ctx.shadowBlur = 2 * feather;
        ctx.shadowOffsetX = 2 * ctx.canvas.width;
        ctx.translate(-2 * layer.w, 0);
      }
      ctx.fill(new Path2D(path));
      ctx.restore();
      ctx.globalCompositeOperation = "source-in";
      return ctx;
    }

    // One export can contain locks driven by different springs. Share the
    // source image until each lock receives its own mask.
    var layers = images.layers;
    Object.keys(masks.splitLayers || {}).forEach(function (key) {
      var source = layers[masks.splitLayers[key]];
      if (source && !layers[key]) layers[key] = Object.assign({}, source);
    });

    // Read cross-layer patches before clipping the donor. A lock split
    // across two exports needs a single texture and a single sway mesh.
    var originals = {};
    Object.keys(layers).forEach(function (key) {
      originals[key] = layers[key].img;
    });
    function fillLayer(key, layer, areas) {
      var base = surface(layer);
      base.drawImage(layer.img, layer.x, layer.y, layer.w, layer.h);
      areas.forEach(function (area) {
        if (area.portrait && !portrait) return;
        var stamp = matte(layer, area.path, area.feather);
        var src = area.from, dst = area.to;
        if (area.color) {
          stamp.fillStyle = area.color;
          stamp.fillRect(layer.x, layer.y, layer.w, layer.h);
        } else if (area.layer) {
          var donor = images.layers[area.layer];
          // Replace even transparent gaps between the strands, otherwise
          // the overlapping cutout leaves a dark fringe on the cheek.
          base.globalCompositeOperation = "destination-out";
          base.drawImage(stamp.canvas, layer.x, layer.y, layer.w, layer.h);
          stamp.drawImage(originals[area.layer], donor.x, donor.y, donor.w, donor.h);
        } else if (area.expression) {
          // A strand of hair that was exported only with a closed eyelid.
          var patch = images.expressions[area.expression];
          stamp.drawImage(patch.img, patch.x, patch.y, patch.w, patch.h);
        } else if (area.portrait) {
          // The square portrait and rig share coordinates. Transform the
          // whole image so srcset density never changes the sampled region.
          if (src) {
            stamp.translate(dst[0], dst[1]);
            stamp.scale(dst[2] / src[2], dst[3] / src[3]);
            stamp.translate(-src[0], -src[1]);
          }
          stamp.drawImage(portrait, 0, 0, rig.canvas, rig.canvas);
        } else {
          var sx = layer.img.width / layer.w, sy = layer.img.height / layer.h;
          stamp.drawImage(layer.img, (src[0] - layer.x) * sx, (src[1] - layer.y) * sy,
            src[2] * sx, src[3] * sy, dst[0], dst[1], dst[2], dst[3]);
        }
        if (area.layer) {
          // The original was already attenuated by the inverse matte.
          base.globalCompositeOperation = "lighter";
        } else if (area.color || (key === "head_base" && !area.portrait)) {
          base.globalCompositeOperation = "source-atop";
        } else {
          base.globalCompositeOperation = key === "hat" && !area.portrait ? "destination-over" : "source-over";
        }
        base.drawImage(stamp.canvas, layer.x, layer.y, layer.w, layer.h);
      });
      layer.img = base.canvas;
    }

    function clipLayer(layer, clip) {
      var ctx = matte(layer, clip.path, clip.feather);
      ctx.drawImage(layer.img, layer.x, layer.y, layer.w, layer.h);
      layer.img = ctx.canvas;
    }

    var closedHead;
    Object.keys(masks.fills).forEach(function (key) {
      var layer = layers[key];
      if (!layer) return;
      var areas = masks.fills[key];
      // The shadow under an open lash should fade out with the eye.
      if (key === "head_base" && areas.some(function (area) { return area.openEyesOnly; })) {
        closedHead = Object.assign({}, layer);
        fillLayer(key, closedHead, areas.filter(function (area) { return !area.openEyesOnly; }));
      }
      fillLayer(key, layer, areas);
    });
    Object.keys(masks.clips).forEach(function (key) {
      var layer = images.expressions[key] || layers[key];
      if (layer) clipLayer(layer, masks.clips[key]);
    });

    // Preserve the painted glint's alpha and bake its warm halo into the same
    // texture so both follow the iris and disappear under the eyelid together.
    ["left", "right"].forEach(function (side) {
      var layer = layers["iris_highlight_" + side];
      var light = rig.eyes[side].highlight;
      if (!layer || !light) return;
      var core = surface(layer);
      core.drawImage(layer.img, layer.x, layer.y, layer.w, layer.h);
      core.globalCompositeOperation = "source-in";
      core.fillStyle = light.color;
      core.fillRect(layer.x, layer.y, layer.w, layer.h);
      var glow = surface(layer);
      glow.shadowColor = light.halo;
      glow.shadowBlur = light.blur * glow.canvas.width / layer.w;
      glow.drawImage(core.canvas, layer.x, layer.y, layer.w, layer.h);
      layer.img = glow.canvas;
    });

    // Reuse the decoded art for the wider, rounder surprised eyes. Keep the
    // neutral textures untouched and prepare the alternate shading only once.
    if (rig.surpriseEyes) {
      ["left", "right"].forEach(function (side) {
        var style = rig.surpriseEyes[side];
        var iris = layers["iris_" + side];
        var alt = Object.assign({}, iris, { x: style.iris[0], y: style.iris[1] });
        fillLayer("iris_" + side, alt, style.fills);
        clipLayer(alt, style.clip);
        iris.surprised = alt.img;

        var eye = rig.eyes[side];
        var sclera = layers["eye_sclera_" + side];
        var ctx = surface(sclera);
        ctx.drawImage(sclera.img, sclera.x, sclera.y, sclera.w, sclera.h);
        var x = eye.center[0], y = eye.center[1];
        var dx = -Math.sin(eye.angle || 0), dy = Math.cos(eye.angle || 0);
        var shade = ctx.createLinearGradient(x - dx * 21, y - dy * 21, x + dx * 10, y + dy * 10);
        shade.addColorStop(0, style.sclera[0]);
        shade.addColorStop(1, style.sclera[1]);
        ctx.globalCompositeOperation = "source-atop";
        ctx.globalAlpha = 0.63;
        ctx.fillStyle = shade;
        ctx.fillRect(sclera.x, sclera.y, sclera.w, sclera.h);
        sclera.surprised = ctx.canvas;
      });
    }

    // The cropped expression artwork omits parts of the resting eye. Fill
    // those areas from the clean face once, so a single opacity can blend
    // the whole eye without abruptly hiding the lashes or changing the cheek.
    ["blink", "happy", "wink", "surprised"].forEach(function (name) {
      var expression = images.expressions[name];
      if (rig.expressionMode !== "patch" || !expression) return;
      if (name === "surprised" && rig.surpriseEyes) return;
      var head = closedHead && (name === "blink" || name === "happy") ? closedHead : layers.head_base;
      var bounds = "";
      ["left", "right"].forEach(function (side) {
        if (side === "right" && name === "wink") return;
        var upper = layers["eye_upper_lash_" + side];
        var lower = layers["eye_lower_lash_" + side];
        var white = layers["eye_sclera_" + side];
        if (!upper || !lower || !white) return;
        var x = Math.min(white.x, upper.x, lower.x);
        var y = Math.min(white.y, upper.y);
        var right = Math.max(white.x + white.w, upper.x + upper.w, lower.x + lower.w);
        var bottom = Math.max(white.y + white.h, lower.y + lower.h);
        bounds += "M" + x + " " + y + " H" + right + " V" + bottom + " H" + x + " Z";
      });
      if (!bounds) return;
      var ctx = matte(expression, bounds, 4);
      ctx.drawImage(head.img, head.x, head.y, head.w, head.h);
      ctx.globalCompositeOperation = "source-over";
      if (name === "surprised" && rig.eyes.left.keepLowerLashOnSurprise) {
        var lower = layers.eye_lower_lash_left;
        ctx.drawImage(lower.img, lower.x, lower.y, lower.w, lower.h);
      }
      ctx.drawImage(expression.img, expression.x, expression.y, expression.w, expression.h);
      expression.img = ctx.canvas;
    });

    // Some characters relax their eyelids during a pat. Combine the ordinary
    // blink with the smile once, so the cheeks and mouth share a single fade.
    if (masks.patEyes && images.expressions.blink && images.expressions.happy) {
      var pat = Object.assign({}, images.expressions.happy);
      fillLayer("pat", pat, [masks.patEyes]);
      images.expressions.pat = pat;
    }

    // Cast each shadow on the face only. Bake it into the corresponding
    // hair texture so it follows the same mesh, even when the locks diverge.
    function bakeShadow(layer, shadow) {
      var head = images.layers.head_base;
      if (!layer || !head || !shadow) return;
      var cast = surface(layer);
      var scale = cast.canvas.width / layer.w;
      cast.save();
      cast.shadowColor = shadow.color;
      cast.shadowBlur = shadow.blur * scale;
      // Draw the strands out of bounds so only their shadow lands here.
      cast.shadowOffsetX = (layer.w * 2 + shadow.x) * scale;
      cast.shadowOffsetY = shadow.y * scale;
      cast.drawImage(layer.img, layer.x - layer.w * 2, layer.y, layer.w, layer.h);
      cast.restore();
      if (shadow.accent) {
        cast.fillStyle = shadow.color;
        cast.fill(new Path2D(shadow.accent));
      }
      cast.globalCompositeOperation = "destination-in";
      cast.drawImage(head.img, head.x, head.y, head.w, head.h);
      cast.drawImage(matte(layer, shadow.path, 4).canvas, layer.x, layer.y, layer.w, layer.h);
      cast.globalCompositeOperation = "source-over";
      cast.drawImage(layer.img, layer.x, layer.y, layer.w, layer.h);
      layer.img = cast.canvas;
    }
    bakeShadow(images.layers.hair_front, rig.hairShadow);
    bakeShadow(images.layers.hair_left, rig.leftHairShadow);

    // The rectangular exports also cover the face, the hat and Marisa's
    // raised arm. Cache the visible lock outlines for pointer hit testing.
    if (layers.hair_left && rig.zones.brushLeft) layers.hair_left.brushZone = new Path2D(rig.zones.brushLeft);
    if (layers.hair_right && rig.zones.brushRight) layers.hair_right.brushZone = new Path2D(rig.zones.brushRight);
  }

  var rigCache = {};

  function loadCharacterRig(characterId, portrait) {
    var spec = SUPPORTED_RIGS[characterId];
    if (!spec || !spec.enabled) return Promise.resolve(null);
    if (rigCache[characterId]) return rigCache[characterId];

    var base = assetUrl(spec.basePath);
    // Decode the already requested portrait crop alongside the layers.
    var reference = portrait && portrait.decode
      ? portrait.decode().then(function () { return portrait; }).catch(function () { return null; })
      : Promise.resolve(portrait && portrait.naturalWidth ? portrait : null);
    rigCache[characterId] = fetch(base + "rig.json", { cache: "no-cache" })
      .then(function (res) {
        if (!res.ok) throw new Error("Failed to load avatar rig: " + characterId);
        return res.json();
      })
      .then(function (rig) {
        var ver = rig.version ? "?v=" + encodeURIComponent(rig.version) : "";
        var entries = [];
        Object.keys(rig.layers || {}).forEach(function (key) {
          // A patch contains its own mouth. Only the resting lips are drawn separately.
          if (key === "eyelash_overlay") return;
          if (rig.expressionMode === "patch" && /^mouth_(happy|shy|wink|surprised)$/.test(key)) return;
          entries.push({ group: "layers", key: key, meta: rig.layers[key] });
        });
        Object.keys(rig.expressions || {}).forEach(function (key) {
          entries.push({ group: "expressions", key: key, meta: rig.expressions[key] });
        });
        var layers = entries.map(function (item) {
          return loadImage(base + item.meta.file + ver).then(function (img) {
            return { group: item.group, key: item.key, img: img, meta: item.meta };
          });
        });
        return Promise.all([Promise.all(layers), reference]).then(function (results) {
          var images = { layers: {}, expressions: {} };
          results[0].forEach(function (item) {
            images[item.group][item.key] = {
              img: item.img,
              x: item.meta.x,
              y: item.meta.y,
              w: item.meta.w,
              h: item.meta.h,
            };
          });
          prepareLayers(images, rig, results[1]);
          if (!results[1]) delete rigCache[characterId];
          return { id: characterId, spec: spec, rig: rig, images: images };
        });
      })
      .catch(function () {
        // Keep the static portrait on failure; a later visit or selection can retry.
        delete rigCache[characterId];
        return null;
      });
    return rigCache[characterId];
  }

  // The accent sits on the painted headband, brim or crescent. Use the same
  // coordinate space as the rig so the light follows the head, not the page.
  var FX_ACCENTS = {
    alice:     { x: 125, y: 143, tint: "#c3e5ff", slope: -1.1 },
    marisa:    { x: 280, y: 142, tint: "#ffdf91", slope: -0.62 },
    patchouli: { x: 451, y: 90,  tint: "#ebd6ff", slope: 0.42 },
  };

  // Small ornament reflections, in local coordinates around the contact point.
  function makeCharm(profile) {
    if (typeof Path2D !== "function") return null;
    if (profile === "patchouli") {
      return new Path2D("M-2 -20 A20 20 0 1 0 19 5 A16 16 0 0 1 -2 -20 Z");
    }
    if (profile === "marisa") {
      return new Path2D("M0 -21 L6 -7 20 -6 9 4 12 18 0 11 -12 18 -9 4 -20 -6 -6 -7 Z");
    }
    var crystal = new Path2D();
    for (var i = 0; i < 6; i++) {
      var angle = i * Math.PI / 3;
      var x = Math.sin(angle), y = -Math.cos(angle);
      crystal.moveTo(0, 0);
      crystal.lineTo(x * 22, y * 22);
      crystal.moveTo(x * 16 + y * 5, y * 16 - x * 5);
      crystal.lineTo(x * 11, y * 11);
      crystal.lineTo(x * 16 - y * 5, y * 16 + x * 5);
    }
    return crystal;
  }

  // Bake radial falloffs once per rig. The background and each breath
  // wisp reuse these textures at different scales and opacities.
  function makeGlow(stops) {
    var image = document.createElement("canvas");
    image.width = image.height = 64;
    var ctx = image.getContext("2d");
    var paint = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    stops.forEach(function (stop) { paint.addColorStop(stop[0], stop[1]); });
    ctx.fillStyle = paint;
    ctx.fillRect(0, 0, 64, 64);
    return image;
  }

  var PATCHOULI_ELEMENTS = ["#ff9aa2", "#9ed8ff", "#a8e6b8", "#ffe599", "#e5c185", "#fff2b2", "#d2b8ff"];

  // Two depths, with the same breeze that drives the hair. The distant
  // lights move with the background and can disappear behind the portrait.
  function createAmbient(profile) {
    var marisa = profile === "marisa", patchouli = profile === "patchouli";
    var glow = makeGlow(marisa
      ? [[0, "#fff8d6"], [0.55, "#ffde8c85"], [1, "#ffde8c00"]]
      : patchouli
        ? [[0, "#f6eeff"], [0.55, "#cdb5e98c"], [1, "#cdb5e900"]]
        : [[0, "#ffffff"], [0.55, "#b6deff8c"], [1, "#b6deff00"]]);
    var star = typeof Path2D === "function" ? new Path2D() : null;
    if (star) {
      var points = marisa ? 5 : 4;
      for (var k = 0; k < points * 2; k++) {
        var angle = k * Math.PI / points;
        var radius = k % 2 === 0 ? 1 : marisa ? 0.44 : 0.28;
        star.lineTo(Math.sin(angle) * radius, -Math.cos(angle) * radius);
      }
      star.closePath();
    }

    function seed(count, front) {
      var list = [];
      for (var i = 0; i < count; i++) {
        list.push({
          x: Math.random() * 800, y: Math.random() * 800,
          r: front ? 1.8 + Math.random() * 3.4 : 2.6 + Math.random() * 6.5,
          vx: patchouli ? (Math.random() - 0.5) * 8 : (front ? -14 : -8) - Math.random() * 12,
          vy: patchouli ? -6 - Math.random() * 11 : marisa ? 8 + Math.random() * 14 : (front ? 22 : 12) + Math.random() * 20,
          phase: Math.random() * Math.PI * 2,
          alpha: front ? 0.28 + Math.random() * 0.45 : 0.16 + Math.random() * 0.28,
          sparkle: Math.random() < (marisa ? 0.5 : 0.35),
          color: patchouli ? PATCHOULI_ELEMENTS[i % PATCHOULI_ELEMENTS.length] : marisa ? "#fff1b8" : "#eef7ff",
        });
      }
      return list;
    }
    var back = seed(22, false), front = seed(16, true);

    function drift(list, dt, time, wind) {
      for (var i = 0; i < list.length; i++) {
        var p = list[i];
        p.x += (p.vx + wind + Math.sin(time * 1.4 + p.phase) * 9) * dt;
        p.y += p.vy * dt;
        if (p.y > 820 || p.y < -25) {
          p.y = p.y > 820 ? -20 : 815;
          p.x = Math.random() * 820;
        }
        if (p.x < -30) p.x = 830;
        if (p.x > 830) p.x = -30;
      }
    }

    function drawBack(ctx, time, dx, dy) {
      ctx.save();
      ctx.translate(dx, dy);
      for (var i = 0; i < back.length; i++) {
        var p = back[i], r = p.r * 2.1;
        ctx.globalAlpha = p.alpha * (0.65 + 0.35 * Math.sin(time * 2.3 + p.phase));
        ctx.drawImage(glow, p.x - r, p.y - r, 2 * r, 2 * r);
      }
      ctx.restore();
    }

    function drawFront(ctx, time) {
      ctx.save();
      for (var i = 0; i < front.length; i++) {
        var p = front[i];
        ctx.globalAlpha = p.alpha * (0.55 + 0.45 * Math.sin(time * 3.1 + p.phase));
        ctx.fillStyle = p.color;
        if (star && p.sparkle) {
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(time * 0.7 + p.phase);
          ctx.scale(p.r * 2.2, p.r * 2.2);
          ctx.fill(star);
          ctx.restore();
        } else {
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    }

    return {
      drawBack: drawBack, drawFront: drawFront,
      update: function (dt, time, wind) {
        drift(back, dt, time, wind * 26);
        drift(front, dt, time, wind * 48);
      },
    };
  }

  // Alice's mist leaves the moving lips, then drifts independently of her head.
  function createColdBreath() {
    var mist = makeGlow([[0.06, "#ffffffd1"], [0.455, "#ecf7ff7a"], [0.774, "#d2e8fc24"], [1, "#cde6fc00"]]);
    var curl = makeGlow([[0.05, "#ffffff8c"], [0.5725, "#e0f2ff38"], [1, "#d4ecff00"]]);
    var stream = null, wisps = [];

    function spawn(strength) {
      if (stream) return;
      var s = clamp(Number.isFinite(strength) ? strength : 1, 0.5, 1.25);
      stream = { age: 0, duration: 0.44 + 0.12 * s, strength: s, accum: 0 };
    }

    function emit(mouth, strength, progress) {
      var dirAngle = -0.26 + mouth.rot * 0.85 + (Math.random() - 0.5) * 0.32;
      var spd = (62 + Math.random() * 38) * (0.88 + 0.32 * (1 - progress)) * strength;
      var isLead = progress < 0.55;
      wisps.push({
        x: mouth.x + 6 + (Math.random() - 0.5) * 7,
        y: mouth.y - 2 + (Math.random() - 0.5) * 5,
        vx: Math.cos(dirAngle) * spd,
        vy: Math.sin(dirAngle) * spd - 8 - Math.random() * 10,
        r0: (7 + Math.random() * 4) * (isLead ? 1.05 : 0.88),
        r1: (44 + Math.random() * 28) * strength,
        aspectX: 1.35 + Math.random() * 0.45,
        aspectY: 0.7 + Math.random() * 0.24,
        rot: dirAngle + (Math.random() - 0.5) * 0.8,
        vrot: (Math.random() - 0.5) * 0.75,
        lobeOx: (Math.random() - 0.5) * 0.55,
        lobeOy: -0.14 - Math.random() * 0.28,
        lobeScale: 0.62 + Math.random() * 0.26,
        peakAlpha: (0.068 + Math.random() * 0.042) * (isLead ? 1.12 : 0.84) * clamp(strength, 0.7, 1.3),
        life: 0,
        maxLife: 1.35 + Math.random() * 0.6,
        phase: Math.random() * Math.PI * 2,
      });
    }

    function update(dt, time, wind, mouth) {
      if (stream && mouth) {
        // Accumulate by elapsed time so 30 Hz idle and 60 Hz hover look alike.
        stream.accum += Math.min(dt, stream.duration - stream.age) * 13 * stream.strength;
        stream.age += dt;
        while (stream.accum >= 1) {
          stream.accum--;
          emit(mouth, stream.strength, stream.age / stream.duration);
        }
        if (stream.age >= stream.duration) stream = null;
      }
      if (!wisps.length) return;
      var dragX = Math.pow(0.22, dt), dragY = Math.pow(0.45, dt);
      for (var i = wisps.length - 1; i >= 0; i--) {
        var p = wisps[i];
        p.life += dt;
        if (p.life >= p.maxLife) { wisps.splice(i, 1); continue; }
        p.vx *= dragX;
        p.vy = p.vy * dragY - (28 + 16 * p.life / p.maxLife) * dt;
        p.x += (p.vx + wind * 15 + Math.sin(time * 2.1 + p.phase) * 11) * dt;
        p.y += p.vy * dt;
        p.rot += p.vrot * dt;
      }
    }

    function draw(ctx) {
      for (var i = 0; i < wisps.length; i++) {
        var p = wisps[i], u = p.life / p.maxLife;
        var alpha = p.peakAlpha * (u < 0.14 ? u / 0.14 : Math.pow((1 - u) / 0.86, 1.55));
        if (alpha < 0.004) continue;
        var r = lerp(p.r0, p.r1, 1 - Math.pow(1 - u, 2.1));
        var r2 = r * p.lobeScale;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.scale(p.aspectX, p.aspectY);
        ctx.globalAlpha = alpha;
        ctx.drawImage(mist, -r, -r, 2 * r, 2 * r);
        ctx.drawImage(curl, p.lobeOx * r - r2, p.lobeOy * r - r2, 2 * r2, 2 * r2);
        ctx.restore();
      }
    }

    return {
      spawn: spawn, update: update, draw: draw,
      clear: function () { stream = null; wisps.length = 0; },
    };
  }

  function createFXSystem(profile, rig) {
    var accent = FX_ACCENTS[profile];
    var glow = makeGlow([[0, "#ffffff"], [0.25, accent.tint + "c0"], [0.65, accent.tint + "30"], [1, accent.tint + "00"]]);
    var ambient = createAmbient(profile);
    var breath = profile === "alice" ? createColdBreath() : null;
    var charm = makeCharm(profile);
    var eyes = rig.zones.eyes;
    var flash = null, hovering = false;
    var trail = [];

    function clear() {
      flash = null;
      hovering = false;
      if (breath) breath.clear();
      trail.length = 0;
    }

    // Space reflections by distance as well as time. A stationary cursor
    // leaves no trail, even on a high polling rate mouse.
    function brush(x, y, dx) {
      var last = trail[trail.length - 1];
      if (last && (last.age < 0.055 || Math.hypot(x - last.x, y - last.y) < 42)) return;
      if (trail.length === 4) trail.shift();
      trail.push({ x: x, y: y, drift: clamp(dx * 0.4, -18, 18), age: 0 });
    }

    // One short glint sequence at a time. Never emit from an eye or cheek.
    function spark(kind, x, y) {
      if (flash && flash.age < 0.24 && flash.kind !== "hover" && kind !== "happy") return;
      var onCrown = Number.isFinite(x) && Number.isFinite(y) && y < eyes.y - 76;
      flash = {
        kind: kind, age: 0,
        x: onCrown ? clamp(x, 92, 708) : accent.x,
        y: onCrown ? clamp(y, 80, eyes.y - 90) : accent.y,
      };
    }

    function update(dt, time, wind, hover, mouth) {
      ambient.update(dt, time, wind);
      if (breath) breath.update(dt, time, wind, mouth);
      if (hover > 0.12 && !hovering && !flash) spark("hover");
      hovering = hover > 0.12;
      if (flash) {
        flash.age += dt;
        if (flash.age >= 0.84) flash = null;
      }
      for (var t = 0; t < trail.length; t++) trail[t].age += dt;
      while (trail.length && trail[0].age >= 0.42) trail.shift();
    }

    function glint(ctx, x, y, size, alpha) {
      if (alpha < 0.015) return;
      ctx.globalAlpha = alpha * 0.72;
      ctx.drawImage(glow, x - 2 * size, y - 2 * size, size * 4, size * 4);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = accent.tint;
      ctx.beginPath();
      ctx.moveTo(x, y - size);
      ctx.quadraticCurveTo(x + 1, y - 1, x + 0.82 * size, y);
      ctx.quadraticCurveTo(x + 1, y + 1, x, y + size);
      ctx.quadraticCurveTo(x - 1, y + 1, x - 0.82 * size, y);
      ctx.quadraticCurveTo(x - 1, y - 1, x, y - size);
      ctx.fill();
    }

    function drawGestures(ctx, head) {
      if (!flash && !trail.length) return;
      ctx.save();
      ctx.translate(head.px + head.headTx, head.py + head.headTy);
      ctx.rotate(head.headRot);
      ctx.scale(head.scaleX, head.scaleY);
      ctx.translate(-head.px, -head.py);
      for (var n = 0; n < trail.length; n++) {
        var mark = trail[n], phase = mark.age / 0.42;
        var shine = Math.sin(Math.PI * Math.sqrt(phase));
        glint(ctx, mark.x + mark.drift * phase, mark.y - 24 * phase, 5 + 8 * shine, 0.82 * shine);
      }
      if (flash) {
        var count = flash.kind === "hover" ? 1 : flash.kind === "happy" ? 3 : 2;
        var peak = count === 1 ? 0.46 : flash.kind === "shy" ? 0.48 : 0.8;
        for (var k = 0; k < count; k++) {
          var age = (flash.age - k * 0.14) / 0.55;
          if (age <= 0 || age >= 1) continue;
          var fade = Math.sin(Math.PI * age);
          var offset = k === 0 ? 0 : k === 1 ? 32 : -26;
          if (!k && charm && (flash.kind === "happy" || flash.kind === "wink")) {
            ctx.save();
            ctx.translate(flash.x, flash.y - 36 * age);
            ctx.rotate((age - 0.5) * 0.8);
            var scale = 0.65 + 0.55 * fade;
            ctx.scale(scale, scale);
            ctx.globalAlpha = 0.55 * fade;
            ctx.drawImage(glow, -54, -54, 108, 108);
            ctx.globalAlpha = 0.95 * fade;
            ctx.lineCap = "round";
            ctx.lineJoin = "round";
            ctx.strokeStyle = accent.tint;
            ctx.lineWidth = profile === "alice" ? 3.8 : 2;
            if (profile !== "alice") {
              ctx.fillStyle = "#fff9e9";
              ctx.fill(charm);
            }
            ctx.stroke(charm);
            ctx.restore();
            continue;
          }
          var r = (k === 0 ? 11 : 7) * (0.58 + 0.42 * fade);
          glint(ctx, flash.x + offset, flash.y + offset * accent.slope - 12 * age, r, peak * fade);
        }
      }
      ctx.restore();
    }

    return {
      spark: spark, brush: brush, clear: clear, update: update,
      spawnBreath: breath && breath.spawn,
      drawBack: ambient.drawBack,
      drawFront: function (ctx, time) {
        if (breath) breath.draw(ctx);
        ambient.drawFront(ctx, time);
      },
      drawGestures: drawGestures,
    };
  }

  /* ------------------------------------------------------------------ *
   * Strip Mesh Deformer for Smooth Hair / Braid / Ribbon Sway          *
   * ------------------------------------------------------------------ */
  function drawSwayMesh(ctx, layer, opts) {
    if (!layer || !layer.img) return;
    var img = layer.img;
    var slices = opts.slices || 16;
    var swayX = opts.swayX || 0;
    var swayY = opts.swayY || 0;
    var waveAmp = opts.waveAmp || 0;
    var wavePhase = opts.wavePhase || 0;
    var power = opts.power || 1.65;
    var anchorTop = opts.anchorTop !== false;

    // Partition the destination into disjoint whole pixel rows. Cropping
    // rotated source strips leaves antialiased cracks, but overlapping them
    // paints translucent strands twice. Each row samples the intact texture.
    var base = ctx.getTransform();
    // Extra paint beyond the crop must not move the roots or change the bend.
    var bounds = opts.meshBounds || layer;
    var top = base.b * (bounds.x + bounds.w * 0.5) + base.d * bounds.y + base.f;
    var step = base.d * bounds.h / slices;
    var prevX = 0, prevY = 0, row = 0;
    for (var i = 0; i <= slices; i++) {
      var t = anchorTop ? i / slices : 1 - i / slices;
      var bend = Math.pow(t, power);
      var dx = (swayX + Math.sin(wavePhase + t * 2.5) * waveAmp) * bend;
      var dy = swayY * bend;
      // A hat can cover part of the painted fringe. Keep the roots
      // attached to the brim and ease into the free ends below it.
      if (opts.rootRange) {
        var free = smoothstep(opts.rootRange[0], opts.rootRange[1], bounds.y + bounds.h * t);
        dx = (dx + opts.offsetX) * free;
        dy = (dy + opts.offsetY) * free;
      }
      var x = base.a * dx + base.c * dy;
      var y = base.b * dx + base.d * dy;
      if (i > 0) {
        var end = i === slices ? ctx.canvas.height :
          clamp(Math.round(top + i * step + y), row, ctx.canvas.height);
        // Only the clip is rounded. The shear interpolates the exact
        // displacement on either side of each boundary, even at small sizes.
        var start = top + (i - 1) * step;
        var shear = (x - prevX) / step;
        var stretch = (y - prevY) / step;
        ctx.save();
        ctx.resetTransform();
        ctx.beginPath();
        ctx.rect(0, row, ctx.canvas.width, end - row);
        ctx.clip();
        ctx.setTransform(1, 0, shear, 1 + stretch, prevX - shear * start, prevY - stretch * start);
        ctx.transform(base.a, base.b, base.c, base.d, base.e, base.f);
        ctx.drawImage(img, layer.x, layer.y, layer.w, layer.h);
        ctx.restore();
        row = end;
      }
      prevX = x;
      prevY = y;
    }
  }

  /* ------------------------------------------------------------------ *
   * Main Avatar L2D Controller (Pure Gesture & Gaze, No Page Toolbar)  *
   * ------------------------------------------------------------------ */
  var activeInstance = null;

  function AvatarL2DController(container) {
    this.avatarRoot = container;
    this.frame = container.querySelector(".author__avatar-frame");
    this.media = container.querySelector(".author__avatar-media");
    this.canvas = null;
    this.ctx = null;
    this.eyeBuf = document.createElement("canvas");
    this.eyeBuf.width = 240;
    this.eyeBuf.height = 200;
    this.eyeCtx = this.eyeBuf.getContext("2d");

    this.destroyed = false;
    this.characterId = null;
    this.pendingRig = null;
    this.loaded = null;
    this.fx = null;
    this.fxEnabled = true;

    this.rafId = 0;
    this.lastTs = 0;
    this.inView = !("IntersectionObserver" in window);
    this.reducedMotion = false;

    this._resetPose();
    this._initDOM();
    if (!this.ctx || !this.eyeCtx) return;
    this._bindEvents();
    this._updateReducedMotion();
  }

  AvatarL2DController.prototype._resetPose = function () {
    this.time = 0;
    this.breezeGust = 1;
    this.contactPat = false;
    // Live2D spring parameters
    this.angleX = makeSpring(0, 72, 12);
    this.angleY = makeSpring(0, 72, 12);
    this.angleZ = makeSpring(0, 58, 11);
    this.gazeX = makeSpring(0, 150, 18);
    this.gazeY = makeSpring(0, 150, 18);
    // Corneal eye-highlight micro-jiggle springs (classic Live2D watery sparkle bounce!)
    this.eyeSpecX = makeSpring(0, 210, 9.2);
    this.eyeSpecY = makeSpring(0, 210, 9.2);
    this.hairFrontSway = makeSpring(0, 46, 5.0);
    this.hairLeftSway = makeSpring(0, 36, 4.4);
    this.hairRightSway = makeSpring(0, 34, 4.2);
    this.hairBackSway = makeSpring(0, 30, 4.0);
    this.patBounce = makeSpring(0, 180, 11.5);
    this.ornamentBounce = makeSpring(0, 210, 10.5);

    // Smooth spring-driven expression channels (tuned to realistic facial muscle dynamics!)
    this.exprSprings = {
      happy: makeSpring(0, 155, 21.0),
      shy: makeSpring(0, 115, 18.5),
      surprised: makeSpring(0, 340, 24.5),
      wink: makeSpring(0, 270, 25.0),
    };
    // Vascular cheek blush blooms slower (~0.55s) and lingers warmer (~1.1s) than facial muscles
    this.shyBlushSpring = makeSpring(0, 26, 10.4);
    this.exprWeights = {
      happy: 0,
      shy: 0,
      surprised: 0,
      wink: 0,
    };
    // Single-source-of-truth eye openness (1 = natural open, 0 = closed, >1 = wide surprised)
    this.eyeOpenL = 1;
    this.eyeOpenR = 1;
    // Live2D continuous mouth parameters (ParamMouthOpenY + smooth zero-snap mouth form!)
    this.mouthOpen = makeSpring(0, 125, 16.0);
    this.activeOpenMouth = "surprised"; // "happy" | "surprised" | "breath" — swaps ONLY while closed (< 0.14)!
    this.lockedExpr = null;
    this.tempExpr = null;
    this.usePatEyes = false;
    this.tempExprUntil = 0;

    // Auto-blink & winter breath cycle
    this.blinkVal = 0;
    this.blinkPhase = "open";
    this.blinkTimer = 0;
    this.nextBlinkIn = 2.4 + Math.random() * 2.5;
    this.doubleBlinkQueued = false;
    this.prevBreath = 0;
    this.nextBreathAt = 1.05;
    this.mouthHoverSec = 0;
    this._overMouth = false;

    // Idle gaze & micro-saccades
    this.lastPointerTime = 0;
    this.pointerInside = false;
    this.hoverGlow = 0;
    this.saccadeX = 0;
    this.saccadeY = 0;
    this.nextSaccadeIn = 1.6;
    this.idleLookX = 0;
    this.idleLookY = 0;
    this.nextIdleLookIn = 3.2;

    // Pure pointer gesture detectors (headpat stroke, cheek dwell, ornament flick/dwell, eye startle)
    this.patEnergy = 0;
    this.pendingFlick = null;
    this.lastPatX = null;
    this.lastPatDir = 0;
    this.patCooldownUntil = 0;
    this.cheekHoverSec = 0;
    this.ornamentHoverSec = 0;
    this._overCheek = false;
    this._overOrnament = false;
    this.lastLocalX = null;
    this.lastLocalY = null;
    this.lastLocalT = 0;
    this.gestureCooldownUntil = 0;
    this.manualGazeOverride = null;
  };

  AvatarL2DController.prototype._initDOM = function () {
    if (!this.media || !this.frame) return;
    // Clean up any stale toolbar from earlier builds if present
    var staleBar = this.avatarRoot.querySelector(".author__avatar-l2d-bar");
    if (staleBar) staleBar.remove();

    var existingCanvas = this.media.querySelector(".author__avatar-l2d");
    this.canvas = existingCanvas || document.createElement("canvas");
    this.canvas.className = "author__avatar-l2d";
    this.canvas.setAttribute("aria-hidden", "true");
    this.canvas.hidden = true;
    if (!existingCanvas) this.media.appendChild(this.canvas);
    this.ctx = this.canvas.getContext("2d", { alpha: false });
  };

  AvatarL2DController.prototype._bindEvents = function () {
    var self = this;
    this._onPointerMove = function (e) {
      if (!self._canAnimate() || e.pointerType === "touch" || (e.pointerType === "pen" && e.buttons)) return;
      self._handlePointer(e.clientX, e.clientY);
    };
    this._onPointerLeave = function () {
      self.pointerInside = false;
      self._overCheek = false;
      self._overOrnament = false;
      self._overMouth = false;
      self.cheekHoverSec = 0;
      self.ornamentHoverSec = 0;
      self.mouthHoverSec = 0;
      self.lastPatX = null;
      self.lastPatDir = self.patEnergy = 0;
      self.pendingFlick = null;
      self.lastLocalX = null;
    };
    // A contact gives one pat. Leave scrolling and the subsequent preview click to the browser.
    this._onPointerDown = function (e) {
      if (!self.loaded || !self._canAnimate() || !e.isPrimary || e.button !== 0) return;
      self.contactPat = e.pointerType === "touch" || e.pointerType === "pen";
      if (self.contactPat) self.triggerPat();
    };
    this._onClickAvatar = function (e) {
      if (!self.loaded || !self._canAnimate() || (self.contactPat && e.detail)) return;
      var link = e.target && e.target.closest ? e.target.closest(".author__avatar-link") : null;
      if (link && self.media.contains(link)) {
        self.ornamentBounce.vel += 16;
        if (self.fx && self.fxEnabled) self.fx.spark("wink");
      }
    };
    this._onVisibility = function () {
      self.syncCharacter();
    };
    this._onResize = function () {
      self._activateRig();
    };

    window.addEventListener("pointermove", this._onPointerMove, { passive: true });
    document.addEventListener("pointerleave", this._onPointerLeave, { passive: true });
    this.media.addEventListener("pointerdown", this._onPointerDown, { passive: true });
    this.media.addEventListener("click", this._onClickAvatar, { passive: true });
    document.addEventListener("visibilitychange", this._onVisibility);
    window.addEventListener("resize", this._onResize, { passive: true });

    this._motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    this._onMotionChange = function () {
      self._updateReducedMotion();
    };
    if (this._motionQuery.addEventListener) {
      this._motionQuery.addEventListener("change", this._onMotionChange);
    }

    this._charObserver = new MutationObserver(function () {
      self.syncCharacter();
    });
    this._charObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-live2d-character"],
    });

    if ("IntersectionObserver" in window) {
      this._io = new IntersectionObserver(
        function (entries) {
          var entry = entries[entries.length - 1];
          self.inView = entry.isIntersecting && entry.intersectionRatio >= 0.05;
          self.syncCharacter();
        },
        { threshold: 0.05 }
      );
      this._io.observe(this.media);
    }

    if ("ResizeObserver" in window) {
      this._ro = new ResizeObserver(this._onResize);
      this._ro.observe(this.media);
    }
  };

  AvatarL2DController.prototype._updateReducedMotion = function () {
    this.reducedMotion = !!(this._motionQuery && this._motionQuery.matches);
    this.syncCharacter();
  };

  AvatarL2DController.prototype._canAnimate = function () {
    return !this.destroyed && !this.reducedMotion && this.inView && !document.hidden;
  };

  AvatarL2DController.prototype.syncCharacter = function () {
    if (this.destroyed) return;
    var next = document.documentElement.getAttribute("data-live2d-character") || "alice";
    // Immediately uncover the new character's static image, even on a slow connection.
    if (next !== this.characterId || this.reducedMotion) {
      this._deactivateRig();
      if (this.characterId !== null) this._resetPose();
      this.characterId = next;
    }
    if (!this._canAnimate()) {
      this._stopLoop();
      return;
    }
    if (this.loaded) return this._activateRig();
    if (this.pendingRig || !SUPPORTED_RIGS[next] || !SUPPORTED_RIGS[next].enabled) return;

    var self = this;
    var portrait = this.media.querySelector("img.author__avatar-image");
    var link = portrait && portrait.closest("[data-avatar-character]");
    if (link && link.dataset.avatarCharacter !== next) portrait = null;
    var request = loadCharacterRig(next, portrait);
    this.pendingRig = request;
    request
      .then(function (data) {
        if (self.pendingRig !== request) return;
        if (!data) return self._deactivateRig();
        self.loaded = data;
        self.fx = createFXSystem(data.spec.fxProfile, data.rig);
        self._activateRig();
        self.pendingRig = null;
      })
      .catch(function () {
        if (self.pendingRig !== request) return;
        delete rigCache[next];
        self._deactivateRig();
      });
  };

  AvatarL2DController.prototype._activateRig = function () {
    if (!this.loaded || !this._canAnimate() || !this._resizeCanvas()) return;
    if (this.canvas.hidden) {
      this.render();
      this.canvas.hidden = false;
      this.media.classList.add("is-l2d-ready");
    }
    this._maybeStartLoop();
  };

  AvatarL2DController.prototype._deactivateRig = function () {
    this._stopLoop();
    this.pendingRig = null;
    this.loaded = null;
    this.fx = null;
    if (this.canvas) this.canvas.hidden = true;
    if (this.media) this.media.classList.remove("is-l2d-ready");
  };

  AvatarL2DController.prototype._resizeCanvas = function () {
    var rect = this.media.getBoundingClientRect();
    if (!rect.width || !rect.height) return false;
    var scale = Math.max(1.5, Math.min(window.devicePixelRatio || 1, 2));
    var size = Math.max(200, Math.min(640, Math.round(Math.max(rect.width, rect.height) * scale)));
    if (this.canvas.width !== size || this.canvas.height !== size) {
      this.canvas.width = size;
      this.canvas.height = size;
      if (!this.canvas.hidden) this.render();
    }
    return true;
  };

  AvatarL2DController.prototype._handlePointer = function (clientX, clientY) {
    if (!this.loaded || this.reducedMotion || !this.media) return;
    var rect = this.media.getBoundingClientRect();
    if (!rect.width || !rect.height) return;

    var now = performance.now();
    this.lastPointerTime = now;
    this.manualGazeOverride = null;

    // Look from the actual midpoint of the eyes. The pupils lead the head,
    // especially when the pointer is still over the small portrait itself.
    var rig = this.loaded.rig;
    var cx = rect.left + rect.width * (rig.eyes.left.center[0] + rig.eyes.right.center[0]) / (2 * rig.canvas);
    var cy = rect.top + rect.height * (rig.eyes.left.center[1] + rig.eyes.right.center[1]) / (2 * rig.canvas);
    var span = clamp(window.innerWidth * 0.42, 260, 520);
    var gx = Math.tanh((clientX - cx) * 1.55 / span);
    var gy = Math.tanh((clientY - cy) * 1.55 / span);
    var gazeSpan = clamp(rect.width * 0.94, 125, 290);
    this.gazeX.target = Math.tanh((clientX - cx) / gazeSpan);
    this.gazeY.target = Math.tanh((clientY - cy) / gazeSpan);
    this.angleX.target = gx;
    this.angleY.target = gy;
    this.angleZ.target = gx * 0.72 - gy * 0.18;

    var inside =
      clientX >= rect.left &&
      clientX <= rect.right &&
      clientY >= rect.top &&
      clientY <= rect.bottom;
    this.pointerInside = inside;

    if (!inside) {
      this._overCheek = false;
      this._overOrnament = false;
      this._overMouth = false;
      this.lastPatX = null;
      this.lastPatDir = this.patEnergy = 0;
      this.lastLocalX = null;
      this.cheekHoverSec = Math.max(0, this.cheekHoverSec - 0.15);
      this.ornamentHoverSec = Math.max(0, this.ornamentHoverSec - 0.15);
      this.mouthHoverSec = Math.max(0, this.mouthHoverSec - 0.15);
      return;
    }

    // Undo the crop and head pose before hit testing the painted regions.
    var h = this._getHeadTransform();
    var mid = rig.canvas / 2;
    var px = ((clientX - rect.left) / rect.width - 0.5) * rig.canvas / PORTRAIT_ZOOM + mid - h.px - h.headTx;
    var py = ((clientY - rect.top) / rect.height - 0.5) * rig.canvas / PORTRAIT_ZOOM + mid - h.py - h.headTy;
    var cos = Math.cos(h.headRot), sin = Math.sin(h.headRot);
    var lx = h.px + (px * cos + py * sin) / h.scaleX;
    var ly = h.py + (py * cos - px * sin) / h.scaleY;
    var zones = rig.zones || {};
    var ornamentZone = zones.headband || zones.hat || zones.moon;

    var inZone = function (z) {
      return z && lx >= z.x && lx <= z.x + z.w && ly >= z.y && ly <= z.y + z.h;
    };

    var onOrnament = inZone(ornamentZone);
    var onCrown = inZone(zones.headpat) || onOrnament;
    var lock = null;
    var speed = 0, travel = 0, elapsed = now - this.lastLocalT;
    if (this.lastLocalX !== null && elapsed < 160) {
      var dist = Math.hypot(lx - this.lastLocalX, ly - this.lastLocalY);
      if (elapsed > 4) speed = dist * 1000 / elapsed;
      travel = clamp(lx - this.lastLocalX, -90, 90);

      // Only the lock under the pointer catches the stroke.
      if (!onCrown) {
        var left = lx < mid;
        var hair = this.loaded.images.layers[left ? "hair_left" : "hair_right"];
        if (hair && hair.brushZone && this.ctx.isPointInPath(hair.brushZone, lx, ly)) {
          lock = left ? this.hairLeftSway : this.hairRightSway;
          lock.vel = clamp(lock.vel + travel * 0.85, -120, 120);
        }
      }
      if (this.fxEnabled && this.fx && dist > 1 && (lock || (onCrown && ly < zones.eyes.y - 36))) {
        this.fx.brush(lx, ly, travel);
      }
    }

    // 1. Headpat stroke gesture (stroking back and forth across hair/crown)
    if (onCrown) {
      if (this.lastPatX !== null) {
        var dx = lx - this.lastPatX;
        if (Math.abs(dx) > 9) {
          var dir = dx > 0 ? 1 : -1;
          this.hairFrontSway.vel = clamp(this.hairFrontSway.vel + dx * 0.45, -110, 110);
          this.ornamentBounce.vel = Math.min(72, this.ornamentBounce.vel + Math.abs(dx) * 0.16);
          // Count distance and reversals, independent of pointer polling rate.
          this.patEnergy += Math.abs(dx) / 410;
          if (this.lastPatDir && dir !== this.lastPatDir) this.patEnergy += 1.05;
          this.lastPatDir = dir;
          this.lastPatX = lx;
        }
      } else {
        this.lastPatX = lx;
      }

      if (this.patEnergy >= 2.0 && now > this.patCooldownUntil) {
        this.patEnergy = 0;
        this.patCooldownUntil = now + 2400;
        // The hair and ornament zones overlap. Don't turn the same pat
        // into an immediate wink or a second burst.
        this.gestureCooldownUntil = this.patCooldownUntil;
        this.triggerPat(lx, ly);
      }
    } else {
      this.lastPatX = null;
      this.lastPatDir = this.patEnergy = 0;
    }

    // 2. Brisk flick across headband / hat / moon ornament -> playful wink + sparkle
    if (
      onOrnament && !this.pendingFlick &&
      speed > 850 &&
      now > this.gestureCooldownUntil &&
      !this.lockedExpr
    ) {
      // The hair responds immediately. Wait for the stroke to finish
      // before winking, in case the pointer turns back for a pat.
      this.pendingFlick = { x: lx, y: ly };
      this.ornamentBounce.vel += 26;
      this.hairFrontSway.vel = clamp(this.hairFrontSway.vel + travel * 0.9, -110, 110);
      this.hairRightSway.vel = clamp(this.hairRightSway.vel + travel * 0.65, -120, 120);
    }

    // 3. Sudden quick dart onto eyes -> cute startled 'surprised'
    if (
      !lock && inZone(zones.eyes) &&
      speed > 1550 &&
      now > this.gestureCooldownUntil &&
      !this.lockedExpr
    ) {
      this.gestureCooldownUntil = now + 2600;
      this.patBounce.vel -= 18;
      this.angleY.vel -= 3.8;
      this._triggerTempExpression("surprised", 1800);
    }

    // 4. Gentle dwell zones (cheeks -> shy blush; ornament -> playful wink; mouth -> cold sigh)
    this._overCheek = inZone(zones.cheek_left) || inZone(zones.cheek_right);
    this._overOrnament = onOrnament && now > this.patCooldownUntil;
    this._overMouth = inZone(zones.mouth);

    this.lastLocalX = lx;
    this.lastLocalY = ly;
    this.lastLocalT = now;
  };

  AvatarL2DController.prototype._triggerTempExpression = function (id, durationMs, bx, by) {
    this.tempExpr = id;
    this.tempExprUntil = performance.now() + (durationMs || 2300);
    if (this.fx && this.fxEnabled) {
      this.fx.spark(id, bx, by);
      if (id === "surprised") this.triggerBreath(1.18);
      else if (id === "shy") this.triggerBreath(0.92);
      else if (id === "happy") this.triggerBreath(0.88);
    }
  };

  AvatarL2DController.prototype.triggerBreath = function (strength) {
    if (this.fx && this.fxEnabled && this.fx.spawnBreath) {
      this.fx.spawnBreath(strength);
      this.nextBreathAt = Math.max(this.nextBreathAt, this.time + 2);
    }
  };

  AvatarL2DController.prototype._getHeadTransform = function () {
    var rig = this.loaded.rig;
    var wHappy = this.exprWeights.happy;
    var wShy = this.exprWeights.shy;
    var wSurp = this.exprWeights.surprised;
    var wWink = this.exprWeights.wink;

    var mot = rig.motion || {};
    var txScale = mot.headTxScale != null ? mot.headTxScale : 1;
    var tyScale = mot.headTyScale != null ? mot.headTyScale : 1;
    var rotScale = mot.headRotScale != null ? mot.headRotScale : 1;
    var patScale = mot.patScale != null ? mot.patScale : 1;
    var breathScale = mot.breathScale != null ? mot.breathScale : 1;

    var idleSwayX = Math.sin(this.time * 0.72) * 0.09;
    var idleSwayZ = Math.sin(this.time * 0.64 + 0.5) * 0.14;
    var ax = this.angleX.v + idleSwayX - wShy * 0.18 + wWink * 0.1;
    var ay = this.angleY.v - wHappy * 0.1 + wShy * 0.22 - wSurp * 0.26;
    var az = this.angleZ.v + idleSwayZ + wHappy * 0.24 - wWink * 0.32 + wShy * 0.12;
    var breath = Math.sin(this.time * this.loaded.spec.breathRate);
    var patSquash = clamp(this.patBounce.v * 0.0085 * patScale, -0.045, 0.055);
    var patDropY = clamp(this.patBounce.v * 1.25 * patScale, -14, 20);
    var exprLiftY = (-wHappy * 2.6 + wShy * 2.4 - wSurp * 4.2) * tyScale;

    return {
      ax: ax,
      ay: ay,
      az: az,
      breath: breath,
      patSquash: patSquash,
      patDropY: patDropY,
      px: rig.pivot.head[0],
      py: rig.pivot.head[1],
      headTx: ax * 8.2 * txScale,
      headTy: ay * 6.0 * tyScale + breath * -6.0 * breathScale + patDropY + exprLiftY,
      headRot: az * 0.068 * rotScale,
      scaleX: (1 - Math.abs(ax) * 0.012 * txScale) * (1 + patSquash * 0.65 + wWink * 0.01 * txScale),
      scaleY: (1 - patSquash * 0.75) * (1 + wSurp * 0.014 * tyScale + wWink * 0.01 * tyScale),
    };
  };

  AvatarL2DController.prototype._getMouthPose = function () {
    if (!this.loaded || !this.loaded.rig) return null;
    var rig = this.loaded.rig;
    var mouth = rig.mouth || (rig.mouthRig && rig.mouthRig.pivot);
    if (!mouth) return null;
    var h = this._getHeadTransform();
    var lx = (mouth[0] - h.px) * h.scaleX;
    var ly = (mouth[1] - h.py) * h.scaleY;
    var ca = Math.cos(h.headRot);
    var sa = Math.sin(h.headRot);
    return {
      x: h.px + h.headTx + lx * ca - ly * sa,
      y: h.py + h.headTy + lx * sa + ly * ca,
      rot: h.headRot,
    };
  };

  AvatarL2DController.prototype.setExpression = function (id, lock) {
    if (id && !Object.prototype.hasOwnProperty.call(this.exprWeights, id)) return;
    this.pendingFlick = null;
    if (id === "happy") this.usePatEyes = false;
    if (lock === false) {
      this._triggerTempExpression(id, 2400);
      return;
    }
    this.lockedExpr = id || null;
    this.tempExpr = null;
    if (id) {
      if (id === "happy") {
        this.patBounce.vel += 14;
        this.angleZ.vel += 1.6;
      } else if (id === "surprised") {
        this.patBounce.vel -= 15;
        this.ornamentBounce.vel += 18;
      } else if (id === "wink") {
        this.angleZ.vel -= 2.2;
      } else if (id === "shy") {
        this.angleY.vel += 1.5;
      }
      if (this.fx && this.fxEnabled) {
        this.fx.spark(id);
      }
    }
    if (this.loaded && !this.rafId) this.render();
  };

  AvatarL2DController.prototype.triggerPat = function (bx, by) {
    this.pendingFlick = null;
    this.patBounce.vel += 28;
    this.ornamentBounce.vel += 24;
    this.hairFrontSway.vel += (Math.random() > 0.5 ? 1 : -1) * 32;
    this.hairLeftSway.vel += 18;
    this.hairRightSway.vel -= 18;
    this.angleZ.vel += 2.6;
    if (!this.lockedExpr) {
      // Keep this selection through the spring's decay after tempExpr expires.
      this.usePatEyes = true;
      this._triggerTempExpression("happy", 2500, bx, by);
    } else if (this.fx && this.fxEnabled) {
      this.fx.spark("happy", bx, by);
    }
  };

  AvatarL2DController.prototype.toggleFX = function () {
    this.fxEnabled = !this.fxEnabled;
    if (!this.fxEnabled && this.fx) this.fx.clear();
    if (this.loaded && this._canAnimate()) this.render();
  };

  AvatarL2DController.prototype.setGaze = function (nx, ny) {
    var gx = clamp(nx, -1, 1);
    var gy = clamp(ny, -1, 1);
    this.manualGazeOverride = { x: gx, y: gy };
    this.gazeX.target = this.gazeX.v = gx;
    this.gazeY.target = this.gazeY.v = gy;
    this.angleX.target = this.angleX.v = gx;
    this.angleY.target = this.angleY.v = gy;
    this.angleZ.target = this.angleZ.v = gx * 0.72;
    if (this.loaded) this.render();
  };

  AvatarL2DController.prototype._maybeStartLoop = function () {
    if (this.rafId || !this.loaded || !this._canAnimate()) return;
    this.lastTs = performance.now();
    var frameClock = this.lastTs;
    var self = this;
    var tick = function (ts) {
      self.rafId = 0;
      if (!self.loaded || !self._canAnimate()) return;
      var active = self.pointerInside || self.tempExpr || self.lockedExpr ||
        self.blinkPhase !== "open" || self.nextBlinkIn < 0.08 ||
        (self.lastPointerTime && ts - self.lastPointerTime < 600);
      var interval = 1000 / (active ? 60 : 30);
      // Keep fractional frame time across refreshes, including 59.94 Hz displays.
      // Advance the springs once using real elapsed time, never a burst of catch-up frames.
      var frames = Math.floor((ts - frameClock + 0.5) / interval);
      if (frames > 0) {
        frameClock += frames * interval;
        var dt = Math.min(0.05, Math.max(0.001, (ts - self.lastTs) / 1000));
        self.lastTs = ts;
        self.step(dt, ts);
        self.render();
      }
      self.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  };

  AvatarL2DController.prototype._stopLoop = function () {
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = 0;
    }
    if (this._onPointerLeave) this._onPointerLeave();
  };

  AvatarL2DController.prototype.step = function (dt, now) {
    this.time += dt;

    if (this.tempExpr && now >= this.tempExprUntil) {
      this.tempExpr = null;
    }

    if (this.pendingFlick && (this.lastPatX === null || now - this.lastLocalT > 140)) {
      if (!this.lockedExpr && now > this.gestureCooldownUntil) {
        this.gestureCooldownUntil = now + 2200;
        this._triggerTempExpression("wink", 2200, this.pendingFlick.x, this.pendingFlick.y);
      }
      this.pendingFlick = null;
    }

    // Cheek hover dwell -> shy blush (holds smoothly while hovering, melts out gently on leave)
    if (this.pointerInside && this._overCheek && !this.lockedExpr) {
      this.cheekHoverSec += dt;
      if (this.tempExpr === "shy") {
        this.tempExprUntil = Math.max(this.tempExprUntil, now + 950);
      } else if (this.cheekHoverSec > 0.5 && now > this.gestureCooldownUntil) {
        this.gestureCooldownUntil = now + 2200;
        this._triggerTempExpression("shy", 2200);
      }
    } else {
      this.cheekHoverSec = Math.max(0, this.cheekHoverSec - dt * 1.8);
    }

    // Headband/hat/moon ornament hover dwell -> playful wink (holds smoothly while hovering)
    if (this.pointerInside && this._overOrnament && !this.lockedExpr && now - this.lastLocalT > 80) {
      this.ornamentHoverSec += dt;
      if (this.tempExpr === "wink") {
        this.tempExprUntil = Math.max(this.tempExprUntil, now + 850);
      } else if (this.ornamentHoverSec > 0.7 && now > this.gestureCooldownUntil) {
        this.gestureCooldownUntil = now + 2400;
        this.ornamentBounce.vel += 18;
        this._triggerTempExpression("wink", 2000, this.lastLocalX, this.lastLocalY);
      }
    } else {
      this.ornamentHoverSec = Math.max(0, this.ornamentHoverSec - dt * 1.8);
    }

    this.patEnergy = Math.max(0, this.patEnergy - dt * 1.1);
    this.hoverGlow = lerp(this.hoverGlow, this.pointerInside ? 1 : 0, Math.min(1, dt * 6));

    if (!this.manualGazeOverride) {
      var idleSec = (now - this.lastPointerTime) / 1000;
      this.nextSaccadeIn -= dt;
      if (this.nextSaccadeIn <= 0) {
        this.nextSaccadeIn = 1.4 + Math.random() * 2.4;
        this.saccadeX = (Math.random() - 0.5) * 0.14;
        this.saccadeY = (Math.random() - 0.5) * 0.1;
      }

      if (!this.pointerInside && (idleSec > 4 || !this.lastPointerTime)) {
        this.nextIdleLookIn -= dt;
        if (this.nextIdleLookIn <= 0) {
          this.nextIdleLookIn = 2.6 + Math.random() * 3.4;
          var range = this.loaded.spec.idleRange;
          this.idleLookX = (Math.random() - 0.5) * 0.58 * range;
          this.idleLookY = (Math.random() - 0.5) * 0.36 * range;
        }
        this.gazeX.target = this.idleLookX + this.saccadeX;
        this.gazeY.target = this.idleLookY + this.saccadeY;
        this.angleX.target = this.idleLookX * 0.65 + Math.sin(this.time * 0.65) * 0.14;
        this.angleY.target = this.idleLookY * 0.5 + Math.cos(this.time * 0.48) * 0.09;
        this.angleZ.target = Math.sin(this.time * 0.55) * 0.22 + this.idleLookX * 0.35;
      }
    }

    var prevAngleX = this.angleX.v;
    var prevAngleZ = this.angleZ.v;
    var prevGazeX = this.gazeX.v;
    var prevGazeY = this.gazeY.v;
    var headDt = dt * this.loaded.spec.followSpeed;
    stepSpring(this.angleX, headDt);
    stepSpring(this.angleY, headDt);
    stepSpring(this.angleZ, headDt);
    stepSpring(this.gazeX, dt);
    stepSpring(this.gazeY, dt);
    stepSpring(this.patBounce, dt);
    stepSpring(this.ornamentBounce, dt);

    var headVelX = (this.angleX.v - prevAngleX) / dt;
    var headVelZ = (this.angleZ.v - prevAngleZ) / dt;
    var gazeVelX = (this.gazeX.v - prevGazeX) / dt;
    var gazeVelY = (this.gazeY.v - prevGazeY) / dt;
    // Excite corneal highlight spring from gaze saccades, head turn, and pat/startle impulse
    this.eyeSpecX.vel += (-gazeVelX * 1.15 - headVelX * 0.85) * dt * 18;
    this.eyeSpecY.vel += (-gazeVelY * 1.15 + this.patBounce.vel * 0.045) * dt * 18;
    stepSpring(this.eyeSpecX, dt);
    stepSpring(this.eyeSpecY, dt);
    // Multi-harmonic winter breeze with slow rolling gusts so hair visibly floats in idle!
    var gust = 0.68 + 0.52 * Math.sin(this.time * 0.48 + 0.4) + 0.22 * Math.sin(this.time * 0.92);
    var breeze =
      (Math.sin(this.time * 1.28) * 0.62 +
        Math.sin(this.time * 2.35 + 1.1) * 0.38 +
        0.24 * Math.sin(this.time * 3.6 + 2.2)) *
      gust;
    this.breezeGust = gust;

    var phys = (this.loaded && this.loaded.rig && this.loaded.rig.physics) || {};
    var frontScale = phys.frontSwayScale != null ? phys.frontSwayScale : 1;
    var leftScale = phys.leftSwayScale != null ? phys.leftSwayScale : 1;
    var rightScale = phys.rightSwayScale != null ? phys.rightSwayScale : 1;
    var backScale = phys.backSwayScale != null ? phys.backSwayScale : 1;

    this.hairFrontSway.target = (-this.angleZ.v * 7.5 - headVelX * 2.8 + breeze * 6.8) * frontScale;
    this.hairLeftSway.target = (-this.angleZ.v * 12.0 - headVelZ * 4.0 + breeze * 11.5) * leftScale;
    this.hairRightSway.target =
      (-this.angleZ.v * 11.5 - headVelZ * 4.2 + breeze * 11.0 + Math.sin(this.time * 1.45 + 1.8) * 3.0 * gust) *
      rightScale;
    this.hairBackSway.target = (-this.angleX.v * 10.5 - headVelX * 4.5 + breeze * 15.5) * backScale;

    stepSpring(this.hairFrontSway, dt);
    stepSpring(this.hairLeftSway, dt);
    stepSpring(this.hairRightSway, dt);
    stepSpring(this.hairBackSway, dt);

    // Coordinated expression springs tuned to realistic human/anime facial muscle dynamics:
    //  - wink:      fast, crisp & playful (~115ms close, ~175ms reopen)
    //  - surprised: instant startle reflex (~95ms pop), gradual calm relief (~480ms)
    //  - happy:     buoyant joyful smile (~185ms bloom), soft lingering relax (~460ms)
    //  - shy:       prompt nervous brows/lids/mouth (~230ms) + separate slow lingering blush (~0.55s in / ~1.1s out)
    var targetExpr = this.lockedExpr || this.tempExpr;
    var exprProfiles = {
      happy: { inK: 155, inD: 21.0, outK: 38, outD: 13.0, handoffK: 145, handoffD: 20.5 },
      shy: { inK: 115, inD: 18.5, outK: 42, outD: 13.6, handoffK: 135, handoffD: 19.5 },
      surprised: { inK: 340, inD: 24.5, outK: 36, outD: 12.6, handoffK: 210, handoffD: 23.5 },
      wink: { inK: 270, inD: 25.0, outK: 145, outD: 20.5, handoffK: 220, handoffD: 24.0 },
    };
    var keys = Object.keys(this.exprWeights);
    var otherMax = 0;
    for (var oi = 0; oi < keys.length; oi++) {
      if (keys[oi] !== targetExpr && this.exprWeights[keys[oi]] > otherMax) {
        otherMax = this.exprWeights[keys[oi]];
      }
    }
    var shareClosedLeft =
      (targetExpr === "wink" && this.exprWeights.happy > 0.2) ||
      (targetExpr === "happy" && this.exprWeights.wink > 0.2);
    var entryGate = targetExpr && !shareClosedLeft ? 1 - smoothstep(0.38, 0.82, otherMax) : 1;

    for (var i = 0; i < keys.length; i++) {
      var k = keys[i];
      var sp = this.exprSprings[k];
      var prof = exprProfiles[k];
      var isTarget = targetExpr === k;
      var want = isTarget ? entryGate : 0;
      sp.target = want;
      if (isTarget) {
        sp.k = prof.inK;
        sp.d = prof.inD;
      } else if (targetExpr) {
        sp.k = prof.handoffK;
        sp.d = prof.handoffD;
      } else {
        sp.k = prof.outK;
        sp.d = prof.outD;
      }
      stepSpring(sp, dt);
      if (want === 0 && Math.abs(sp.v) < 0.003 && Math.abs(sp.vel) < 0.01) {
        sp.v = 0;
        sp.vel = 0;
      }
      this.exprWeights[k] = clamp(sp.v, 0, 1);
    }
    if (!this.exprWeights.happy && targetExpr !== "happy") this.usePatEyes = false;

    // Separate slower vascular blush spring for realistic shyness bloom & warm linger
    var wantBlush = targetExpr === "shy" ? 1 : 0;
    this.shyBlushSpring.target = wantBlush;
    this.shyBlushSpring.k = wantBlush > 0.5 ? 26 : 11;
    this.shyBlushSpring.d = wantBlush > 0.5 ? 10.4 : 7.0;
    stepSpring(this.shyBlushSpring, dt);
    if (wantBlush === 0 && Math.abs(this.shyBlushSpring.v) < 0.003 && Math.abs(this.shyBlushSpring.vel) < 0.01) {
      this.shyBlushSpring.v = 0;
      this.shyBlushSpring.vel = 0;
    }

    var wHappy = this.exprWeights.happy;
    var wShy = this.exprWeights.shy;
    var wSurp = this.exprWeights.surprised;
    var wWink = this.exprWeights.wink;
    var exprBusy = !!(targetExpr || Math.max(wHappy, wShy, wSurp, wWink) > 0.04);

    // One continuous clock keeps the blink length stable on slower frames.
    // Painted expressions take over the eyes until the face relaxes.
    if (exprBusy) {
      this.blinkVal *= Math.exp(-dt * 24);
      if (this.blinkVal < 0.005) this.blinkVal = 0;
      this.blinkPhase = "open";
      this.doubleBlinkQueued = false;
      this.nextBlinkIn = Math.max(this.nextBlinkIn, 1.4);
    } else {
      if (this.blinkPhase === "open") {
        this.nextBlinkIn -= dt;
        if (this.nextBlinkIn <= 0) {
          this.blinkPhase = "closing";
          this.blinkTimer = 0;
          this.doubleBlinkQueued = !this.doubleBlinkQueued && Math.random() < 0.14;
        }
      }
      if (this.blinkPhase !== "open") {
        this.blinkTimer += dt / this.loaded.spec.blinkDuration;
        var t = this.blinkTimer;
        this.blinkPhase = t < 0.094 ? "closing" : t < 0.13 ? "hold" : "opening";
        this.blinkVal = smoothstep(0, 0.094, t) * (1 - smoothstep(0.13, 0.297, t));
        if (t >= 0.297) {
          this.blinkPhase = "open";
          this.nextBlinkIn = this.doubleBlinkQueued ? 0.14 : 2.6 + Math.random() * 3.4;
        }
      }
    }

    // Unified continuous Live2D eye openness (neutral=1.0, shy=0.72, surprised=1.18, happy/wink=0.0)
    var exprOpenL = clamp(1 - Math.max(wHappy * 1.18, wWink * 1.18, wShy * 0.28) + wSurp * 0.18, 0, 1.18);
    var exprOpenR = clamp(1 - Math.max(wHappy * 1.18, wShy * 0.28) + wSurp * 0.18, 0, 1.18);
    this.eyeOpenL = exprOpenL * (1 - this.blinkVal);
    this.eyeOpenR = exprOpenR * (1 - this.blinkVal);

    // Sync Alice's winter cold-breath vapor to her breathing exhale cycle
    var breathWave = Math.sin(this.time * this.loaded.spec.breathRate);
    if (this.fx && this.fxEnabled && this.fx.spawnBreath) {
      var exhaling = this.prevBreath >= 0.35 && breathWave < 0.35;
      if (this.time >= this.nextBreathAt && (exhaling || this.time > this.nextBreathAt + 1.8)) {
        var bStr = 0.92 + Math.random() * 0.24;
        this.fx.spawnBreath(bStr);
        this.nextBreathAt = this.time + (Math.random() < 0.72 ? 3.4 : 6.4);
      }
      if (this.pointerInside && this._overMouth) {
        this.mouthHoverSec += dt;
        if (this.mouthHoverSec > 0.45 && this.time >= this.nextBreathAt - 2.0) {
          this.mouthHoverSec = 0;
          this.fx.spawnBreath(1.1);
          this.nextBreathAt = this.time + 3.2;
        }
      } else {
        this.mouthHoverSec = Math.max(0, this.mouthHoverSec - dt * 2.0);
      }
    }
    if (this.fx && this.fxEnabled) {
      this.fx.update(dt, this.time, breeze, this.hoverGlow, this.fx.spawnBreath ? this._getMouthPose() : null);
    }
    this.prevBreath = breathWave;

    // Continuous zero-snap Live2D ParamMouthOpenY (driven ONLY by open-mouth expressions;
    // exhaling winter breath keeps Alice's serene closed smile!)
    var happyOpen = wHappy * (0.93 + breathWave * 0.06);
    var surpOpen = wSurp * (1.0 + Math.sin(this.time * 7.5) * 0.025);
    var desiredMouth =
      happyOpen >= surpOpen && happyOpen > 0.08
        ? "happy"
        : surpOpen > 0.08
          ? "surprised"
          : this.activeOpenMouth;

    var rawOpenTarget = clamp(Math.max(happyOpen, surpOpen), 0, 1.06);
    var mouthInK = desiredMouth === "surprised" ? 260 : 150;
    var mouthInD = desiredMouth === "surprised" ? 22.5 : 19.5;
    if (desiredMouth !== this.activeOpenMouth) {
      if (this.mouthOpen.v < 0.13) {
        // Invisible swap right at the closed-lip hairline!
        this.activeOpenMouth = desiredMouth;
        this.mouthOpen.k = mouthInK;
        this.mouthOpen.d = mouthInD;
        this.mouthOpen.target = rawOpenTarget;
      } else {
        // Snappy smooth close-through before opening into the new mouth shape
        this.mouthOpen.k = 290;
        this.mouthOpen.d = 25.5;
        this.mouthOpen.target = 0;
      }
    } else {
      this.mouthOpen.k = rawOpenTarget > this.mouthOpen.v ? mouthInK : 95;
      this.mouthOpen.d = rawOpenTarget > this.mouthOpen.v ? mouthInD : 17.0;
      this.mouthOpen.target = rawOpenTarget;
    }

    stepSpring(this.mouthOpen, dt);
    if (this.mouthOpen.target === 0 && Math.abs(this.mouthOpen.v) < 0.004 && Math.abs(this.mouthOpen.vel) < 0.01) {
      this.mouthOpen.v = 0;
      this.mouthOpen.vel = 0;
    }
  };

  // Interpolate the textures before moving the iris, so a fading expression
  // never shows two pupils. Only the in-between frames need a scratch canvas.
  function eyeTexture(layer, mix) {
    if (!mix) return layer.img;
    if (mix === 1) return layer.surprised;
    if (!layer.mixCtx) {
      var canvas = document.createElement("canvas");
      canvas.width = layer.img.width;
      canvas.height = layer.img.height;
      layer.mixCtx = canvas.getContext("2d");
    }
    var ctx = layer.mixCtx;
    ctx.globalCompositeOperation = "copy";
    ctx.globalAlpha = 1 - mix;
    ctx.drawImage(layer.img, 0, 0);
    ctx.globalCompositeOperation = "lighter";
    ctx.globalAlpha = mix;
    ctx.drawImage(layer.surprised, 0, 0);
    return ctx.canvas;
  }

  /* True Live2D Cubism-style eye deformation:
   *  - Keeps blue iris round & undistorted while tracking cursor inside eyeBuf
   *  - Clips BOTH sclera & iris to the eye_mask vertically compressed around the closed-lash pivot
   *  - Glides the real artist-painted upper eyelash arch smoothly down right along the top edge
   *    of the shrinking eyeball, revealing head_base's lash-free pure eyelid skin above it!
   */
  AvatarL2DController.prototype._drawDeformEye = function (
    ctx,
    sclLayer,
    irisLayer,
    hlLayer,
    maskLayer,
    ulLayer,
    llLayer,
    eyeCfg,
    dx,
    dy,
    openVal,
    irisAlpha,
    smile,
    surprise
  ) {
    if (!sclLayer || !irisLayer || !maskLayer) return;
    var ov = clamp(openVal == null ? 1 : openVal, 0, 1.18);
    if (ov <= 0.02) return;

    var pad = 22;
    var bx = Math.min(sclLayer.x, maskLayer.x) - pad;
    var by = Math.min(sclLayer.y, maskLayer.y) - pad;
    var rx = Math.max(sclLayer.x + sclLayer.w, maskLayer.x + maskLayer.w) + pad;
    var ry = Math.max(sclLayer.y + sclLayer.h, maskLayer.y + maskLayer.h) + pad;
    var bw = rx - bx;
    var bh = ry - by;
    if (this.eyeBuf.width < bw || this.eyeBuf.height < bh) {
      this.eyeBuf.width = Math.max(this.eyeBuf.width, bw);
      this.eyeBuf.height = Math.max(this.eyeBuf.height, bh);
    }

    var ec = this.eyeCtx;
    ec.clearRect(0, 0, bw, bh);

    // A smiling eye narrows from below as the cheek lifts. Its crease is
    // higher than the line where the lashes meet during an ordinary blink.
    var rest = eyeCfg.pivot || eyeCfg.center;
    var lifted = eyeCfg.happyPivot || eyeCfg.center;
    var pivotX = lerp(rest[0], lifted[0], smile || 0);
    var pivotY = lerp(rest[1], lifted[1], smile || 0);
    var ang = eyeCfg.angle || 0;
    var px = pivotX - bx;
    var py = pivotY - by;
    var alpha = irisAlpha == null ? 1 : clamp(irisAlpha, 0, 1);
    var wSurp = this.exprWeights.surprised;
    var mix = surprise ? smoothstep(0, 1, wSurp) : 0;

    // 1. Draw opaque eyeball white (sclera)
    ec.drawImage(eyeTexture(sclLayer, mix), sclLayer.x - bx, sclLayer.y - by, sclLayer.w, sclLayer.h);

    // 2. Draw ROUND undistorted moving iris + dedicated corneal highlight layer!
    if (alpha > 0.01) {
      var pushY = (1 - clamp(ov, 0, 1)) * 3.5;
      var wShy = this.exprWeights.shy;
      var wHappy = this.exprWeights.happy;
      var irisScale = 1 - wSurp * 0.09 + wShy * 0.025;
      var icx = eyeCfg.center[0] - bx + dx;
      var icy = eyeCfg.center[1] - by + dy + pushY;
      var irisX = mix ? lerp(irisLayer.x, surprise.iris[0], mix) : irisLayer.x;
      var irisY = mix ? lerp(irisLayer.y, surprise.iris[1], mix) : irisLayer.y;

      ec.save();
      ec.globalAlpha = alpha;
      ec.translate(icx, icy);
      ec.scale(irisScale, irisScale);
      ec.translate(-icx, -icy);
      ec.drawImage(
        eyeTexture(irisLayer, mix),
        irisX - bx + dx,
        irisY - by + dy + pushY,
        irisLayer.w,
        irisLayer.h
      );
      ec.restore();

      // Soft reflected light follows the lower half of the iris.
      var causticCol = (this.loaded && this.loaded.rig && this.loaded.rig.eyeCausticColor) || "rgba(155,228,255,";
      var causticA =
        (0.24 + 0.08 * Math.sin(this.time * 2.8) + 0.14 * this.hoverGlow + 0.14 * wShy + 0.16 * wSurp) *
        clamp(ov, 0, 1) * (1 - mix);
      if (causticA > 0.02) {
        var cAng = (this.loaded && this.loaded.rig && this.loaded.rig.gazeAngle) || 0;
        var caC = Math.cos(cAng), saC = Math.sin(cAng);
        // Offset caustic gently into the lower translucent half of the iris along the head's down axis
        var cOx = -saC * 9.5;
        var cOy = caC * 9.5;
        var cRad = 22 * irisScale;
        ec.save();
        ec.globalCompositeOperation = "screen";
        var cg = ec.createRadialGradient(icx + cOx, icy + cOy, 1, icx + cOx, icy + cOy, cRad);
        cg.addColorStop(0, causticCol + (causticA * 0.92).toFixed(3) + ")");
        cg.addColorStop(0.52, causticCol + (causticA * 0.42).toFixed(3) + ")");
        cg.addColorStop(1, causticCol + "0)");
        ec.fillStyle = cg;
        ec.beginPath();
        ec.arc(icx + cOx, icy + cOy, cRad, 0, Math.PI * 2);
        ec.fill();
        ec.restore();
      }

      // Keep the painted highlight slightly ahead of the iris.
      if (hlLayer) {
        var tremble = (wShy * 0.85 + wSurp * 1.15) * Math.sin(this.time * 17.5);
        var specOx = clamp(this.eyeSpecX.v * 0.72, -3.2, 3.2) + Math.sin(this.time * 2.4) * 0.45 + tremble * 0.55;
        var specOy = clamp(this.eyeSpecY.v * 0.72, -3.2, 3.2) + Math.cos(this.time * 2.1) * 0.4 + tremble * 0.45;
        // Cornea sits slightly in front of iris -> ~0.86x gaze shift + lively micro-jiggle
        var hdx = dx * 0.86 + specOx;
        var hdy = dy * 0.86 + pushY * 0.86 + specOy;
        var hScale = 1.02 + 0.04 * Math.sin(this.time * 3.6) + this.hoverGlow * 0.05 + wShy * 0.07 + wSurp * 0.08;
        var hlX = hlLayer.x, hlY = hlLayer.y;
        if (mix) {
          hScale = lerp(hScale, 1 + this.hoverGlow * 0.04 + wShy * 0.03, mix);
          hlX = lerp(hlX, surprise.highlight[0], mix);
          hlY = lerp(hlY, surprise.highlight[1], mix);
        }
        var hcx = eyeCfg.center[0] - bx + hdx;
        var hcy = eyeCfg.center[1] - by + hdy;

        ec.save();
        ec.globalAlpha = mix ? alpha * lerp(1, surprise.glint, mix) : alpha;
        ec.translate(hcx, hcy);
        ec.scale(hScale, hScale);
        ec.translate(-hcx, -hcy);
        ec.drawImage(
          hlLayer.img,
          hlX - bx + hdx,
          hlY - by + hdy,
          hlLayer.w,
          hlLayer.h
        );
        // Brighten the same highlight on hover and expression changes.
        var boost = clamp(
          0.34 + 0.12 * Math.sin(this.time * 3.4) + this.hoverGlow * 0.28 + wShy * 0.34 + wSurp * 0.42 + wHappy * 0.18,
          0,
          0.85
        );
        ec.globalCompositeOperation = "screen";
        ec.globalAlpha = alpha * boost * (1 - mix) * (eyeCfg.highlight ? eyeCfg.highlight.boost : 1);
        ec.drawImage(
          hlLayer.img,
          hlX - bx + hdx,
          hlY - by + hdy,
          hlLayer.w,
          hlLayer.h
        );
        ec.restore();
      } else {
        // Fallback radial glint if a rig has no separate highlight layer
        ec.save();
        var glint =
          (0.22 + 0.16 * Math.sin(this.time * 3.4) + 0.25 * this.hoverGlow + 0.35 * wShy + 0.55 * wSurp) *
          clamp(ov, 0, 1);
        if (glint > 0.02) {
          var glintEdge = (this.loaded && this.loaded.rig && this.loaded.rig.eyeGlintColor) || "rgba(195,235,255,0)";
          ec.globalCompositeOperation = "screen";
          var g = ec.createRadialGradient(icx + 10, icy - 6, 0, icx + 10, icy - 6, 11 + wSurp * 3);
          g.addColorStop(0, "rgba(255,255,255," + clamp(glint, 0, 0.92).toFixed(3) + ")");
          g.addColorStop(1, glintEdge);
          ec.fillStyle = g;
          ec.beginPath();
          ec.arc(icx + 10, icy - 6, 11 + wSurp * 3, 0, Math.PI * 2);
          ec.fill();
        }
        ec.restore();
      }
    }

    // 3. Clip BOTH sclera & iris cleanly to the vertically compressed eye opening mask!
    ec.save();
    ec.globalCompositeOperation = "destination-in";
    ec.translate(px, py);
    ec.rotate(ang);
    ec.scale(1, ov);
    ec.rotate(-ang);
    ec.translate(-px, -py);
    ec.drawImage(maskLayer.img, maskLayer.x - bx, maskLayer.y - by, maskLayer.w, maskLayer.h);
    ec.restore();

    // Composite compressed eyeball onto head (fades final tiny sliver seamlessly into closed lash)
    ctx.save();
    ctx.globalAlpha = ov < 0.14 ? smoothstep(0.02, 0.14, ov) : 1;
    ctx.drawImage(this.eyeBuf, 0, 0, bw, bh, bx, by, bw, bh);
    ctx.restore();

    // 4. Keep the lower lashes on the moving rim until the closed lid takes over.
    if (llLayer) {
      var lowA = smoothstep(0.18, 0.68, ov);
      if (lowA > 0.01) {
        ctx.save();
        ctx.globalAlpha = lowA;
        ctx.translate(pivotX, pivotY);
        ctx.rotate(ang);
        ctx.scale(1, ov);
        ctx.rotate(-ang);
        ctx.translate(-pivotX, -pivotY);
        ctx.drawImage(llLayer.img, llLayer.x, llLayer.y, llLayer.w, llLayer.h);
        ctx.restore();
      }
    }

    // 5. Real artist-painted upper eyelashes glide down smoothly right along the shrinking top rim!
    if (ulLayer) {
      var ulA = smoothstep(0.02, 0.22, ov);
      if (ulA > 0.01) {
        var ulSy = 0.42 + 0.58 * ov;
        var ulDy = (1 - ov) * (eyeCfg.lashDrop || 42) * (0.54 - 0.36 * (smile || 0));
        ctx.save();
        ctx.globalAlpha = ulA;
        ctx.translate(pivotX, pivotY);
        ctx.rotate(ang);
        ctx.translate(0, ulDy);
        ctx.scale(1, ulSy);
        ctx.rotate(-ang);
        ctx.translate(-pivotX, -pivotY);
        ctx.drawImage(ulLayer.img, ulLayer.x, ulLayer.y, ulLayer.w, ulLayer.h);
        ctx.restore();
      }
    }
  };

  AvatarL2DController.prototype.render = function () {
    if (!this.loaded || !this.ctx) return;
    var ctx = this.ctx;
    var rig = this.loaded.rig;
    var L = this.loaded.images.layers;
    var E = this.loaded.images.expressions;
    var size = this.canvas.width;
    var s = size / rig.canvas;

    var h = this._getHeadTransform();
    var ax = h.ax;
    var ay = h.ay;
    var az = h.az;
    var breath = h.breath;
    var breathSlow = Math.sin(this.time * this.loaded.spec.breathRate - 0.55);
    var gx = clamp(this.gazeX.v - this.exprWeights.shy * 0.14, -1, 1);
    var gy = clamp(this.gazeY.v + this.exprWeights.shy * 0.12, -1, 1);

    var patSquash = h.patSquash;
    var patDropY = h.patDropY;
    var mot = rig.motion || {};
    var ornBounceScale = mot.ornamentBounceScale != null ? mot.ornamentBounceScale : 0.45;
    var ornBounceY = clamp(this.ornamentBounce.v * ornBounceScale, -8, 12);

    ctx.save();
    ctx.scale(s, s);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";

    ctx.translate(400, 400);
    ctx.scale(PORTRAIT_ZOOM, PORTRAIT_ZOOM);
    ctx.translate(-400, -400);

    // LAYER 0: Background (inverse 2.5D parallax)
    ctx.save();
    var bgPx = -ax * 13;
    var bgPy = -ay * 9 + breath * 1.5;
    ctx.translate(400 + bgPx, 400 + bgPy);
    ctx.scale(1.06, 1.06);
    ctx.drawImage(L.bg.img, -400, -400, 800, 800);
    ctx.restore();
    if (this.fx && this.fxEnabled) this.fx.drawBack(ctx, this.time, bgPx * 0.65, bgPy * 0.65);

    var headPivotX = h.px;
    var headPivotY = h.py;
    var neckPivotX = rig.pivot.neck[0];
    var neckPivotY = rig.pivot.neck[1];

    var gust = this.breezeGust || 1;
    var phys = rig.physics || {};
    var backWave = phys.backWave != null ? phys.backWave : 10.5;
    var leftWave = phys.leftWave != null ? phys.leftWave : 7.4;
    var rightWave = phys.rightWave != null ? phys.rightWave : 7.4;
    var frontWave = phys.frontWave != null ? phys.frontWave : 4.8;
    var backSwayY = phys.backSwayY != null ? phys.backSwayY : (phys.backSwayScale != null ? phys.backSwayScale : 1);
    var leftSwayY = phys.leftSwayScale != null ? phys.leftSwayScale : 1;
    var rightSwayY = phys.rightSwayScale != null ? phys.rightSwayScale : 1;
    var frontSwayY = phys.frontSwayScale != null ? phys.frontSwayScale : 1;
    var txScale = mot.headTxScale != null ? mot.headTxScale : 1;
    var tyScale = mot.headTyScale != null ? mot.headTyScale : 1;
    var rotScale = mot.headRotScale != null ? mot.headRotScale : 1;
    var breathScale = mot.breathScale != null ? mot.breathScale : 1;
    var lockRoots = !!rig.lockSideHairRoots;

    // LAYER 1: Back Hair / Hat Under-Brim (billows visibly in breeze BEHIND neck/body)
    if (L.hair_back) {
      ctx.save();
      if (lockRoots) {
        ctx.translate(headPivotX + h.headTx, headPivotY + h.headTy);
        ctx.rotate(h.headRot);
        ctx.scale(h.scaleX, h.scaleY);
      } else {
        ctx.translate(
          headPivotX + ax * 4.6 * txScale,
          headPivotY + ay * 3.8 * tyScale + breathSlow * -4.2 * breathScale + patDropY * 0.7
        );
        ctx.rotate(az * 0.048 * rotScale);
      }
      ctx.translate(-headPivotX, -headPivotY);
      drawSwayMesh(ctx, L.hair_back, {
        slices: 20,
        swayX: this.hairBackSway.v,
        swayY: (breathSlow * 4.6 - gust * 3.8) * backSwayY,
        waveAmp: backWave * (0.75 + 0.3 * gust),
        wavePhase: this.time * 2.1,
        power: phys.backPower != null ? phys.backPower : 1.45,
        anchorTop: true,
      });
      ctx.restore();
    }

    // LAYER 2: Neck & Body (gentle breathing lift)
    if (L.neck_body) {
      ctx.save();
      ctx.translate(
        neckPivotX + ax * 2.6 * txScale,
        neckPivotY + breath * -5.0 * breathScale + patDropY * 0.25
      );
      ctx.rotate(az * 0.015 * rotScale);
      ctx.scale(1 + breath * 0.008 * breathScale, 1 + breath * 0.016 * breathScale - patSquash * 0.35);
      ctx.translate(-neckPivotX, -neckPivotY);
      ctx.drawImage(L.neck_body.img, L.neck_body.x, L.neck_body.y, L.neck_body.w, L.neck_body.h);
      ctx.restore();
    }

    // LAYER 3: Draping Side Hair / Sunlit Curls (floats gracefully OVER shoulder/collar)
    if (L.hair_left && !rig.hairSidesInHead) {
      ctx.save();
      if (lockRoots) {
        ctx.translate(headPivotX + h.headTx, headPivotY + h.headTy);
        ctx.rotate(h.headRot);
        ctx.scale(h.scaleX, h.scaleY);
      } else {
        ctx.translate(
          headPivotX + ax * 6.2 * txScale,
          headPivotY + ay * 4.6 * tyScale + breath * -5.4 * breathScale + patDropY * 0.85
        );
        ctx.rotate(az * 0.058 * rotScale);
        ctx.scale(1 + patSquash * 0.45, 1 - patSquash * 0.5);
      }
      ctx.translate(-headPivotX, -headPivotY);
      drawSwayMesh(ctx, L.hair_left, {
        slices: 20,
        swayX: this.hairLeftSway.v,
        swayY: (breathSlow * 4.0 - gust * 3.2) * leftSwayY,
        waveAmp: leftWave * (0.75 + 0.3 * gust),
        wavePhase: this.time * 1.9 + 0.9,
        power: phys.leftPower != null ? phys.leftPower : 1.55,
        anchorTop: true,
      });
      ctx.restore();
    }

    // LAYER 3b: Optional Right Draping Hair (behind head group unless hairRightInHead or hairSidesInHead)
    if (L.hair_right && !rig.hairRightInHead && !rig.hairSidesInHead) {
      ctx.save();
      if (lockRoots) {
        ctx.translate(headPivotX + h.headTx, headPivotY + h.headTy);
        ctx.rotate(h.headRot);
        ctx.scale(h.scaleX, h.scaleY);
      } else {
        ctx.translate(
          headPivotX + ax * 6.2 * txScale,
          headPivotY + ay * 4.6 * tyScale + breath * -5.4 * breathScale + patDropY * 0.85
        );
        ctx.rotate(az * 0.058 * rotScale);
        ctx.scale(1 + patSquash * 0.45, 1 - patSquash * 0.5);
      }
      ctx.translate(-headPivotX, -headPivotY);
      drawSwayMesh(ctx, L.hair_right, {
        slices: 20,
        swayX: this.hairRightSway.v,
        swayY: (breathSlow * 3.8 - gust * 3.0) * rightSwayY,
        waveAmp: rightWave * (0.75 + 0.3 * gust),
        wavePhase: this.time * 1.85 + 2.25,
        power: phys.rightPower != null ? phys.rightPower : 1.55,
        anchorTop: true,
      });
      ctx.restore();
    }

    // LAYER 4: HEAD GROUP
    ctx.save();
    ctx.translate(headPivotX + h.headTx, headPivotY + h.headTy);
    ctx.rotate(h.headRot);
    ctx.scale(h.scaleX, h.scaleY);
    ctx.translate(-headPivotX, -headPivotY);

    ctx.drawImage(L.head_base.img, L.head_base.x, L.head_base.y, L.head_base.w, L.head_base.h);

    var eyeL = rig.eyes.left;
    var eyeR = rig.eyes.right;
    // Project screen gaze (gx, gy) into the character's tilted head/eye plane (rig.gazeAngle)
    // so binocular movement stays 100% parallel along both tilted eye sockets with zero cross-eye skew!
    var gAng = rig.gazeAngle || 0;
    var gCos = Math.cos(gAng);
    var gSin = Math.sin(gAng);
    // Stay inside the iris travel ellipse even at the corners of the screen.
    var reach = Math.max(1, Math.hypot(gx, gy));
    var ug = (gx * gCos + gy * gSin) / reach;
    var vg = (-gx * gSin + gy * gCos) / reach;
    var surprise = L.iris_left.surprised && rig.surpriseEyes;
    var mix = surprise ? smoothstep(0, 1, this.exprWeights.surprised) : 0;
    var horizontal = ug >= 0 ? "rangeRight" : "rangeLeft";
    var vertical = vg >= 0 ? "rangeDown" : "rangeUp";
    var uxL = ug * (mix ? lerp(eyeL[horizontal], surprise.left[horizontal], mix) : eyeL[horizontal]);
    var vyL = vg * (mix ? lerp(eyeL[vertical], surprise.left[vertical], mix) : eyeL[vertical]);
    var uxR = ug * (mix ? lerp(eyeR[horizontal], surprise.right[horizontal], mix) : eyeR[horizontal]);
    var vyR = vg * (mix ? lerp(eyeR[vertical], surprise.right[vertical], mix) : eyeR[vertical]);
    var dxL = uxL * gCos - vyL * gSin;
    var dyL = uxL * gSin + vyL * gCos;
    var dxR = uxR * gCos - vyR * gSin;
    var dyR = uxR * gSin + vyR * gCos;

    var wHappy = this.exprWeights.happy;
    var wShy = this.exprWeights.shy;
    var wSurp = this.exprWeights.surprised;
    var wWink = this.exprWeights.wink;
    var openL = this.eyeOpenL;
    var openR = this.eyeOpenR;
    var splits = rig.splits || {};
    var blinkClipR = splits.blinkClipR || [455, 220, 240, 270];

    if (rig.expressionMode === "patch") {
      var blink = this.blinkVal;
      // Keep the live eyes behind each painted expression until the fade ends.
      var covered = Math.max(wHappy, surprise ? 0 : wSurp, blink);
      var opening = surprise ? lerp(1, surprise.opening, wSurp) : 1;
      if (covered < 1) {
        if (wWink < 1) {
          this._drawDeformEye(
            ctx,
            L.eye_sclera_left,
            L.iris_left,
            L.iris_highlight_left,
            L.eye_mask_left,
            L.eye_upper_lash_left,
            L.eye_lower_lash_left,
            eyeL,
            dxL,
            dyL,
            opening,
            1,
            0,
            surprise && surprise.left
          );
        }
        this._drawDeformEye(
          ctx,
          L.eye_sclera_right,
          L.iris_right,
          L.iris_highlight_right,
          L.eye_mask_right,
          L.eye_upper_lash_right,
          L.eye_lower_lash_right,
          eyeR,
          dxR,
          dyR,
          opening,
          1,
          0,
          surprise && surprise.right
        );
      }

      // Fade the resting lips at the same rate as the incoming expression.
      var mouthBlend = Math.max(wShy, wWink, wSurp, wHappy);
      if (L.mouth_closed && mouthBlend < 1) {
        ctx.save();
        ctx.globalAlpha = 1 - smoothstep(0, 1, mouthBlend);
        ctx.drawImage(L.mouth_closed.img, L.mouth_closed.x, L.mouth_closed.y, L.mouth_closed.w, L.mouth_closed.h);
        ctx.restore();
      }

      var patchOrder = ["shy", "wink", "surprised", "happy"];
      for (var pi = 0; pi < patchOrder.length; pi++) {
        var pk = patchOrder[pi];
        var pw = this.exprWeights[pk];
        var patch = pk === "happy" && this.usePatEyes && E.pat ? E.pat : E[pk];
        if (pw > 0.008 && patch) {
          ctx.save();
          ctx.globalAlpha = smoothstep(0, 1, pw);
          ctx.drawImage(patch.img, patch.x, patch.y, patch.w, patch.h);
          ctx.restore();
        }
      }

      if (blink > 0 && E.blink) {
        ctx.save();
        ctx.globalAlpha = smoothstep(0, 1, blink) * (1 - smoothstep(0, 1, Math.max(wHappy, wWink, wSurp)));
        ctx.drawImage(E.blink.img, E.blink.x, E.blink.y, E.blink.w, E.blink.h);
        ctx.restore();
      }
    } else {
      // 4b. True Live2D Deforming Eyes (100% continuous live iris tracking + independent corneal highlights!)
      this._drawDeformEye(
        ctx,
        L.eye_sclera_left,
        L.iris_left,
        L.iris_highlight_left,
        L.eye_mask_left,
        L.eye_upper_lash_left,
        L.eye_lower_lash_left,
        eyeL,
        dxL,
        dyL,
        openL,
        1
      );
      this._drawDeformEye(
        ctx,
        L.eye_sclera_right,
        L.iris_right,
        L.iris_highlight_right,
        L.eye_mask_right,
        L.eye_upper_lash_right,
        L.eye_lower_lash_right,
        eyeR,
        dxR,
        dyR,
        openR,
        1
      );

      // 4c. Normalized Closed-Eye Art (blink vs happy vs wink NEVER overlap or double-darken!)
      var eyeSplitX = splits.eyeSplitX != null ? splits.eyeSplitX : 455;
      var blinkClipL = splits.blinkClipL || [180, 220, 275, 270];
      var shySplit = splits.shy || [446, 372];
      var winkSplit = splits.wink || [468, 382];
      var happySplit = splits.happy || [468, 382];
      var happyMidY = splits.happyMidY != null ? splits.happyMidY : 420;
      var happyPivotL = eyeL.happyPivot || [325, 395];
      var happyPivotR = eyeR.happyPivot || [550, 340];

    var closedGateL = smoothstep(0.22, 0.03, openL);
    var closedGateR = smoothstep(0.22, 0.03, openR);
    var hwSumL = wHappy + wWink;
    var happyShareL = hwSumL > 0.001 ? (wHappy / Math.max(1, hwSumL)) : 0;
    var winkShareL = hwSumL > 0.001 ? (wWink / Math.max(1, hwSumL)) : 0;
    var exprClosedCoverL = smoothstep(0.22, 0.82, hwSumL);
    var exprClosedCoverR = smoothstep(0.22, 0.82, wHappy);

    if (E.blink) {
      var blinkL = closedGateL * (1 - exprClosedCoverL);
      var blinkR = closedGateR * (1 - exprClosedCoverR);
      if (blinkL > 0.01) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(blinkClipL[0], blinkClipL[1], blinkClipL[2], blinkClipL[3]);
        ctx.clip();
        ctx.globalAlpha = blinkL;
        ctx.drawImage(E.blink.img, E.blink.x, E.blink.y, E.blink.w, E.blink.h);
        ctx.restore();
      }
      if (blinkR > 0.01) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(blinkClipR[0], blinkClipR[1], blinkClipR[2], blinkClipR[3]);
        ctx.clip();
        ctx.globalAlpha = blinkR;
        ctx.drawImage(E.blink.img, E.blink.x, E.blink.y, E.blink.w, E.blink.h);
        ctx.restore();
      }
    }

    // 4d. Normalized Non-Colliding Expression Overlays (brows, cheeks, closed crescent/wink lashes!)
    // Optional animated neutral eyebrows layer (fades cleanly out when shy/surprised/happy brows take over!)
    if (L.brow_neutral) {
      var hideBrow = Math.max(wShy, wSurp, rig.hideBrowOnHappy ? wHappy : 0);
      var browNeutA = 1 - smoothstep(0.08, 0.72, hideBrow);
      if (browNeutA > 0.01) {
        ctx.save();
        ctx.globalAlpha = browNeutA;
        ctx.translate(0, -gy * 2.2 + breath * -0.8);
        ctx.drawImage(L.brow_neutral.img, L.brow_neutral.x, L.brow_neutral.y, L.brow_neutral.w, L.brow_neutral.h);
        ctx.restore();
      }
    }

    var wShyBlush = clamp(this.shyBlushSpring.v, 0, 1);
    var blushSum = wShyBlush + wHappy + wWink;
    var blushScale = blushSum > 1 ? 1 / blushSum : 1;

    // - SHY: fast nervous brows/lower-eye gloss (wShy) + separate slow lingering cheek blush (wShyBlush)!
    if ((wShy > 0.008 || wShyBlush > 0.008) && E.shy) {
      var sx0 = E.shy.x, sy0 = E.shy.y, sx1 = E.shy.x + E.shy.w, sy1 = E.shy.y + E.shy.h;
      var sSplitLY = shySplit[0], sSplitRY = shySplit[1];
      if (wShy > 0.008) {
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(sx0, sy0);
        ctx.lineTo(sx1, sy0);
        ctx.lineTo(sx1, sSplitRY);
        ctx.lineTo(sx0, sSplitLY);
        ctx.closePath();
        ctx.clip();
        ctx.globalAlpha = smoothstep(0, 1, wShy);
        ctx.drawImage(E.shy.img, E.shy.x, E.shy.y, E.shy.w, E.shy.h);
        ctx.restore();
      }
      if (wShyBlush > 0.008) {
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(sx0, sSplitLY);
        ctx.lineTo(sx1, sSplitRY);
        ctx.lineTo(sx1, sy1);
        ctx.lineTo(sx0, sy1);
        ctx.closePath();
        ctx.clip();
        ctx.globalAlpha = smoothstep(0, 1, wShyBlush) * blushScale;
        ctx.drawImage(E.shy.img, E.shy.x, E.shy.y, E.shy.w, E.shy.h);
        ctx.restore();
      }
    }

    // - WINK: normalized blush lower half + normalized left closed wink lash!
    if (wWink > 0.008 && E.wink) {
      var winkLowerA = smoothstep(0.06, 0.78, wWink) * blushScale;
      var winkEyeA = closedGateL * exprClosedCoverL * winkShareL;
      var wx0 = E.wink.x, wy0 = E.wink.y, wx1 = E.wink.x + E.wink.w, wy1 = E.wink.y + E.wink.h;
      var splitLY = winkSplit[0], splitRY = winkSplit[1];
      if (winkLowerA > 0.01) {
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(wx0, splitLY);
        ctx.lineTo(wx1, splitRY);
        ctx.lineTo(wx1, wy1);
        ctx.lineTo(wx0, wy1);
        ctx.closePath();
        ctx.clip();
        ctx.globalAlpha = winkLowerA;
        ctx.drawImage(E.wink.img, E.wink.x, E.wink.y, E.wink.w, E.wink.h);
        ctx.restore();
      }
      if (winkEyeA > 0.01) {
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(wx0, wy0);
        ctx.lineTo(wx1, wy0);
        ctx.lineTo(wx1, splitRY);
        ctx.lineTo(wx0, splitLY);
        ctx.closePath();
        ctx.clip();
        ctx.globalAlpha = winkEyeA;
        var wcy = eyeL.pivot ? eyeL.pivot[1] : eyeL.center[1];
        ctx.translate(0, wcy);
        ctx.scale(1, lerp(0.92, 1.0, winkEyeA));
        ctx.translate(0, -wcy);
        ctx.drawImage(E.wink.img, E.wink.x, E.wink.y, E.wink.w, E.wink.h);
        ctx.restore();
      }
    }

    // - SURPRISED: raised brows ONLY (wide tracking eyes are driven live by _drawDeformEye!)
    if (wSurp > 0.008 && E.surprised) {
      var surpA = smoothstep(0.05, 0.82, wSurp) * (1 - smoothstep(0.35, 0.85, wShy));
      if (surpA > 0.01) {
        ctx.save();
        ctx.globalAlpha = surpA;
        ctx.translate(0, -2.5 * surpA);
        ctx.drawImage(E.surprised.img, E.surprised.x, E.surprised.y, E.surprised.w, E.surprised.h);
        ctx.restore();
      }
    }

    // - HAPPY: normalized blush cheeks + per-eye normalized closed crescent smiling eyes!
    if (wHappy > 0.008 && E.happy) {
      var happyFaceA = smoothstep(0.06, 0.78, wHappy) * blushScale;
      var happyEyeLA = closedGateL * exprClosedCoverL * happyShareL;
      var happyEyeRA = closedGateR * exprClosedCoverR;
      var cheekLift = -2.0 * happyFaceA;
      var hx0 = E.happy.x, hy0 = E.happy.y, hx1 = E.happy.x + E.happy.w, hy1 = E.happy.y + E.happy.h;
      var hSplitLY = happySplit[0], hSplitRY = happySplit[1];
      if (happyFaceA > 0.01) {
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(hx0, hSplitLY);
        ctx.lineTo(hx1, hSplitRY);
        ctx.lineTo(hx1, hy1);
        ctx.lineTo(hx0, hy1);
        ctx.closePath();
        ctx.clip();
        ctx.globalAlpha = happyFaceA;
        ctx.translate(0, cheekLift);
        ctx.drawImage(E.happy.img, E.happy.x, E.happy.y, E.happy.w, E.happy.h);
        ctx.restore();
      }
      // Left crescent smiling eye (hand-offs smoothly with wink on left eye!)
      if (happyEyeLA > 0.01) {
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(hx0, hy0);
        ctx.lineTo(eyeSplitX, hy0);
        ctx.lineTo(eyeSplitX, happyMidY);
        ctx.lineTo(hx0, hSplitLY);
        ctx.closePath();
        ctx.clip();
        ctx.globalAlpha = happyEyeLA;
        ctx.translate(happyPivotL[0], happyPivotL[1] + cheekLift * 0.5);
        ctx.scale(1, lerp(0.92, 1.0, happyEyeLA));
        ctx.translate(-happyPivotL[0], -happyPivotL[1]);
        ctx.drawImage(E.happy.img, E.happy.x, E.happy.y, E.happy.w, E.happy.h);
        ctx.restore();
      }
      // Right crescent smiling eye (opens independently when switching happy -> wink!)
      if (happyEyeRA > 0.01) {
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(eyeSplitX, hy0);
        ctx.lineTo(hx1, hy0);
        ctx.lineTo(hx1, hSplitRY);
        ctx.lineTo(eyeSplitX, happyMidY);
        ctx.closePath();
        ctx.clip();
        ctx.globalAlpha = happyEyeRA;
        ctx.translate(happyPivotR[0], happyPivotR[1] + cheekLift * 0.5);
        ctx.scale(1, lerp(0.92, 1.0, happyEyeRA));
        ctx.translate(-happyPivotR[0], -happyPivotR[1]);
        ctx.drawImage(E.happy.img, E.happy.x, E.happy.y, E.happy.w, E.happy.h);
        ctx.restore();
      }
    }

    // 4e. True Live2D Deforming Mouth Rig (ParamMouthOpenY + smooth closed-pass mouth form!)
    if (L.mouth_closed) {
      var mRig = rig.mouthRig || {
        pivot: [498, 513],
        happyPivot: [496, 510],
        surprisedPivot: [506, 505],
        angle: -0.27,
      };
      var mOpen = clamp(this.mouthOpen.v, 0, 1.08);
      var mAng = mRig.angle != null ? mRig.angle : -0.27;
      var closedA = smoothstep(0.14, 0.02, mOpen);

      // Normalized closed lip form (neutral / shy / wink sum === 1.0!)
      if (closedA > 0.01) {
        var rawShyM = smoothstep(0.1, 0.85, wShy);
        var rawWinkM = smoothstep(0.1, 0.85, wWink);
        var cmSum = rawShyM + rawWinkM;
        var cmScale = cmSum > 1 ? 1 / cmSum : 1;
        var shyM = rawShyM * cmScale;
        var winkM = rawWinkM * cmScale;
        var neutM = clamp(1 - shyM - winkM, 0, 1);
        var mp = mRig.pivot;
        var closeShiftY = -mOpen * (mRig.closeShiftScale != null ? mRig.closeShiftScale : 16);

        ctx.save();
        ctx.translate(mp[0], mp[1] + closeShiftY);
        ctx.rotate(mAng);
        ctx.scale(1 - shyM * 0.05 + winkM * 0.04, 1 - mOpen * 0.65);
        ctx.rotate(-mAng);
        ctx.translate(-mp[0], -mp[1]);

        if (neutM > 0.01) {
          ctx.globalAlpha = closedA * neutM;
          ctx.drawImage(L.mouth_closed.img, L.mouth_closed.x, L.mouth_closed.y, L.mouth_closed.w, L.mouth_closed.h);
        }
        if (shyM > 0.01 && L.mouth_shy) {
          ctx.globalAlpha = closedA * shyM;
          ctx.drawImage(L.mouth_shy.img, L.mouth_shy.x, L.mouth_shy.y, L.mouth_shy.w, L.mouth_shy.h);
        }
        if (winkM > 0.01 && L.mouth_wink) {
          ctx.globalAlpha = closedA * winkM;
          ctx.drawImage(L.mouth_wink.img, L.mouth_wink.x, L.mouth_wink.y, L.mouth_wink.w, L.mouth_wink.h);
        }
        ctx.restore();
      }

      // Open mouth form locked to this.activeOpenMouth (only swaps while closed -> ZERO 1-frame snap!)
      if (mOpen > 0.02) {
        var openA = smoothstep(0.02, 0.14, mOpen);
        var useHappy = this.activeOpenMouth === "happy" && L.mouth_happy;
        var isSoftBreath = this.activeOpenMouth === "breath";
        var mLayer = useHappy ? L.mouth_happy : L.mouth_surprised;
        if (mLayer) {
          var piv = useHappy ? mRig.happyPivot : mRig.surprisedPivot;
          var alignT = smoothstep(0.0, 0.45, mOpen);
          var startOffY = useHappy
            ? (mRig.happyStartOffY != null ? mRig.happyStartOffY : 7.5)
            : (mRig.surprisedStartOffY != null ? mRig.surprisedStartOffY : 12.5);
          var dyAlign = lerp(startOffY, 0, alignT);
          var sx = useHappy
            ? lerp(0.84, 1.0, mOpen)
            : isSoftBreath
              ? lerp(0.62, 0.78, mOpen)
              : lerp(0.74, 1.02, mOpen);
          var sy = lerp(0.06, 1.0, mOpen);

          ctx.save();
          ctx.globalAlpha = openA;
          ctx.translate(piv[0], piv[1] + dyAlign);
          ctx.rotate(mAng);
          ctx.scale(sx, sy);
          ctx.rotate(-mAng);
          ctx.translate(-piv[0], -piv[1]);
          ctx.drawImage(mLayer.img, mLayer.x, mLayer.y, mLayer.w, mLayer.h);
          ctx.restore();
        }
      }
    }
    } // end deform vs patch expression mode

    if (L.hair_front) {
      var fPx = mot.frontParallaxX != null ? mot.frontParallaxX : 2.2;
      var fPy = mot.frontParallaxY != null ? mot.frontParallaxY : 1.4;
      ctx.save();
      if (!phys.frontRootRange) ctx.translate(ax * fPx, ay * fPy);
      drawSwayMesh(ctx, L.hair_front, {
        slices: 18,
        rootRange: phys.frontRootRange,
        offsetX: ax * fPx,
        offsetY: ay * fPy,
        swayX: this.hairFrontSway.v,
        swayY: (breath * 2.2 - gust * 2.4 + ornBounceY * 0.15) * frontSwayY,
        waveAmp: frontWave * (0.78 + 0.25 * gust),
        wavePhase: this.time * 2.35 + 0.4,
        power: phys.frontPower != null ? phys.frontPower : 1.75,
        anchorTop: true,
      });
      ctx.restore();
    }

    // Optional foreground side-framing hair locks inside Head Group (draping OVER cheeks/ear/collar, UNDER mobcap!)
    if (rig.hairSidesInHead) {
      if (L.hair_left) {
        ctx.save();
        drawSwayMesh(ctx, L.hair_left, {
          slices: 20,
          meshBounds: L.hair_left_detail,
          swayX: this.hairLeftSway.v,
          swayY: (breathSlow * 3.6 - gust * 2.8) * leftSwayY,
          waveAmp: leftWave * (0.75 + 0.3 * gust),
          wavePhase: this.time * 1.9 + 0.9,
          power: phys.leftPower != null ? phys.leftPower : 2.1,
          anchorTop: true,
        });
        ctx.restore();
      }
      if (L.hair_right) {
        ctx.save();
        drawSwayMesh(ctx, L.hair_right, {
          slices: 20,
          swayX: this.hairRightSway.v,
          swayY: (breathSlow * 3.4 - gust * 2.6) * rightSwayY,
          waveAmp: rightWave * (0.75 + 0.3 * gust),
          wavePhase: this.time * 1.85 + 2.25,
          power: phys.rightPower != null ? phys.rightPower : 2.1,
          anchorTop: true,
        });
        ctx.restore();
      }
    }

    // Foreground headwear / ornament (headband, hat brim + gripping hand, mobcap + moon crest)
    var ornament = L.headband || L.hat || L.ornament;
    if (ornament) {
      ctx.save();
      var oTx = ax * (phys.ornamentParallaxX != null ? phys.ornamentParallaxX : 3.8);
      var oTy = ay * (phys.ornamentParallaxY != null ? phys.ornamentParallaxY : 2.4) + ornBounceY;
      if (rig.ornamentPivot && rig.ornamentTilt) {
        var opx = rig.ornamentPivot[0];
        var opy = rig.ornamentPivot[1];
        ctx.translate(opx + oTx, opy + oTy * 0.45);
        ctx.rotate(ornBounceY * rig.ornamentTilt);
        ctx.translate(-opx, -opy);
      } else {
        ctx.translate(oTx, oTy);
      }
      ctx.drawImage(ornament.img, ornament.x, ornament.y, ornament.w, ornament.h);
      ctx.restore();
    }

    // Optional foreground braid/side-lock attached to head group (e.g. Marisa's golden braid over forearm!)
    if (L.hair_right && rig.hairRightInHead) {
      ctx.save();
      drawSwayMesh(ctx, L.hair_right, {
        slices: 20,
        swayX: this.hairRightSway.v,
        swayY: breathSlow * 3.2 - gust * 2.4,
        waveAmp: rightWave * (0.75 + 0.3 * gust),
        wavePhase: this.time * 1.85 + 2.1,
        power: phys.rightPower != null ? phys.rightPower : 1.7,
        anchorTop: true,
      });
      ctx.restore();
    }

    ctx.restore(); // end Head Group

    // LAYER 5: Foreground particles & character magic FX
    if (this.fx && this.fxEnabled) {
      this.fx.drawFront(ctx, this.time);
      this.fx.drawGestures(ctx, h);
    }

    ctx.restore();
  };

  AvatarL2DController.prototype.getState = function () {
    return {
      character: this.characterId,
      ready: !!(this.loaded && !this.canvas.hidden && !this.reducedMotion),
      lockedExpression: this.lockedExpr,
      activeExpression: this.lockedExpr || this.tempExpr || "neutral",
      fxEnabled: this.fxEnabled,
      gaze: { x: +this.gazeX.v.toFixed(3), y: +this.gazeY.v.toFixed(3) },
      angle: {
        x: +this.angleX.v.toFixed(3),
        y: +this.angleY.v.toFixed(3),
        z: +this.angleZ.v.toFixed(3),
      },
      blink: +this.blinkVal.toFixed(3),
      eyeOpen: { l: +this.eyeOpenL.toFixed(3), r: +this.eyeOpenR.toFixed(3) },
      mouthOpen: +this.mouthOpen.v.toFixed(3),
      canvasSize: this.canvas ? [this.canvas.width, this.canvas.height] : [0, 0],
    };
  };

  AvatarL2DController.prototype.destroy = function () {
    this.destroyed = true;
    this._deactivateRig();
    window.removeEventListener("pointermove", this._onPointerMove);
    document.removeEventListener("pointerleave", this._onPointerLeave);
    if (this.media) {
      this.media.removeEventListener("pointerdown", this._onPointerDown);
      this.media.removeEventListener("click", this._onClickAvatar);
    }
    document.removeEventListener("visibilitychange", this._onVisibility);
    window.removeEventListener("resize", this._onResize);
    if (this._motionQuery && this._motionQuery.removeEventListener) {
      this._motionQuery.removeEventListener("change", this._onMotionChange);
    }
    if (this._charObserver) this._charObserver.disconnect();
    if (this._io) this._io.disconnect();
    if (this._ro) this._ro.disconnect();
    if (this.canvas && this.canvas.parentNode) this.canvas.remove();
  };

  function mount() {
    if (activeInstance) {
      activeInstance.destroy();
      activeInstance = null;
    }
    var container = document.querySelector(".profile_box .author__avatar");
    if (!container) return;
    activeInstance = new AvatarL2DController(container);
  }

  function unmount() {
    if (activeInstance) {
      activeInstance.destroy();
      activeInstance = null;
    }
  }

  document.addEventListener("site:before-content-replace", unmount);
  document.addEventListener("site:content-updated", mount);

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", mount, { once: true });
  } else {
    mount();
  }

  scope.SiteAvatarL2D = {
    getState: function () {
      return activeInstance ? activeInstance.getState() : null;
    },
    setExpression: function (id, lock) {
      if (activeInstance) activeInstance.setExpression(id, lock);
    },
    triggerPat: function () {
      if (activeInstance) activeInstance.triggerPat();
    },
    triggerBreath: function (strength) {
      if (activeInstance) activeInstance.triggerBreath(strength);
    },
    toggleFX: function () {
      if (activeInstance) activeInstance.toggleFX();
    },
    setGaze: function (x, y) {
      if (activeInstance) activeInstance.setGaze(x, y);
    },
  };
})(window);
