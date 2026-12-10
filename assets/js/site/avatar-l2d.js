/* Interactive 2.5D Live2D-style layered avatar renderer for the profile portrait.
 * Self-contained and completely independent of the companion Live2D window.
 * Driven purely by pointer tracking, hover/pat/cheek/flick gestures, breathing & auto-blink.
 * Keeps .author__avatar-link hit-testing, click-to-preview, and no-JS/reduced-motion fallbacks intact.
 */
(function (scope) {
  "use strict";

  var SUPPORTED_RIGS = {
    alice: {
      enabled: true,
      basePath: "/assets/images/avatar-l2d/alice/",
      fxProfile: "alice",
    },
    marisa: {
      enabled: true,
      basePath: "/assets/images/avatar-l2d/marisa/",
      fxProfile: "marisa",
    },
    patchouli: {
      enabled: true,
      basePath: "/assets/images/avatar-l2d/patchouli/",
      fxProfile: "patchouli",
    },
  };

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

  var rigCache = {};

  function loadCharacterRig(characterId) {
    var spec = SUPPORTED_RIGS[characterId];
    if (!spec || !spec.enabled) return Promise.resolve(null);
    if (rigCache[characterId]) return rigCache[characterId];

    var base = assetUrl(spec.basePath);
    rigCache[characterId] = fetch(base + "rig.json", { cache: "no-cache" })
      .then(function (res) {
        if (!res.ok) return null;
        return res.json();
      })
      .then(function (rig) {
        if (!rig) return null;
        var ver = rig.version ? "?v=" + encodeURIComponent(rig.version) : "";
        var entries = [];
        Object.keys(rig.layers || {}).forEach(function (key) {
          entries.push({ group: "layers", key: key, meta: rig.layers[key] });
        });
        Object.keys(rig.expressions || {}).forEach(function (key) {
          entries.push({ group: "expressions", key: key, meta: rig.expressions[key] });
        });
        return Promise.all(
          entries.map(function (item) {
            return loadImage(base + item.meta.file + ver).then(function (img) {
              return { group: item.group, key: item.key, img: img, meta: item.meta };
            });
          })
        ).then(function (loaded) {
          var images = { layers: {}, expressions: {} };
          loaded.forEach(function (item) {
            images[item.group][item.key] = {
              img: item.img,
              x: item.meta.x,
              y: item.meta.y,
              w: item.meta.w,
              h: item.meta.h,
            };
          });
          return { id: characterId, spec: spec, rig: rig, images: images };
        });
      })
      .catch(function () {
        return null;
      });
    return rigCache[characterId];
  }

  /* ------------------------------------------------------------------ *
   * Per-Character Ambient & Interactive Particle FX                    *
   *  - alice:     winter snow crystals + puppeteer azure/gold threads  *
   *  - marisa:    sunlit forest dappled motes + golden 5-pt stardust   *
   *  - patchouli: arcane library light dust + seven-element moon glow  *
   * ------------------------------------------------------------------ */
  var PATCHOULI_ELEMENTS = [
    "#ff9aa2", // fire
    "#9ed8ff", // water
    "#a8e6b8", // wood
    "#ffe599", // metal
    "#e5c185", // earth
    "#fff2b2", // sun
    "#d2b8ff", // moon
  ];

  function createFXSystem(profile) {
    var backParticles = [];
    var frontParticles = [];
    var bursts = [];
    var ribbons = [];
    var breathPuffs = [];
    var breathStreams = [];

    function seedAmbient(list, count, isFront) {
      list.length = 0;
      for (var i = 0; i < count; i++) {
        var isMarisa = profile === "marisa";
        var isPatch = profile === "patchouli";
        list.push({
          x: Math.random() * 800,
          y: Math.random() * 800,
          r: isFront ? 1.8 + Math.random() * 3.4 : 2.6 + Math.random() * 6.5,
          vx: isPatch
            ? (Math.random() - 0.5) * 8
            : (isFront ? -14 : -8) - Math.random() * 12,
          vy: isPatch
            ? -6 - Math.random() * 11
            : isMarisa
              ? 8 + Math.random() * 14
              : (isFront ? 22 : 12) + Math.random() * 20,
          phase: Math.random() * Math.PI * 2,
          alpha: isFront ? 0.28 + Math.random() * 0.45 : 0.16 + Math.random() * 0.28,
          sparkle: Math.random() < (isMarisa ? 0.5 : 0.35),
          colorIdx: i % PATCHOULI_ELEMENTS.length,
        });
      }
    }

    seedAmbient(backParticles, 22, false);
    seedAmbient(frontParticles, 16, true);

    function spawnBurst(kind, cx, cy) {
      var count = kind === "happy" ? 16 : kind === "wink" ? 13 : kind === "surprised" ? 14 : 10;
      for (var i = 0; i < count; i++) {
        var ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.45;
        var spd = 45 + Math.random() * 115;
        var shape = "spark";
        if (kind === "happy") {
          shape =
            profile === "marisa"
              ? i % 3 === 0
                ? "star5"
                : "star"
              : i % 3 === 0
                ? "heart"
                : "star";
        } else if (kind === "shy") {
          shape = i % 2 === 0 ? "petal" : "dot";
        } else if (kind === "wink") {
          shape = profile === "marisa" ? "star5" : i % 2 === 0 ? "star" : "diamond";
        } else if (kind === "surprised") {
          shape = "shard";
        }

        bursts.push({
          kind: kind,
          shape: shape,
          x: cx + (Math.random() - 0.5) * 44,
          y: cy + (Math.random() - 0.5) * 34,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - (kind === "happy" ? 45 : 15),
          size: 5 + Math.random() * 9,
          rot: Math.random() * Math.PI * 2,
          vrot: (Math.random() - 0.5) * 4.5,
          colorIdx: i % PATCHOULI_ELEMENTS.length,
          life: 0,
          maxLife: 0.75 + Math.random() * 0.65,
        });
      }

      if (kind === "surprised") {
        bursts.push({
          kind: "surprised",
          shape: "bang",
          x: 210,
          y: 135,
          vx: -14,
          vy: -26,
          size: 32,
          rot: -0.22,
          vrot: 0,
          colorIdx: 0,
          life: 0,
          maxLife: 0.95,
        });
      }

      if (kind === "wink" || kind === "happy") {
        ribbons.push({
          kind: kind,
          cx: cx,
          cy: cy,
          life: 0,
          maxLife: 1.05,
          seed: Math.random() * 6.28,
        });
      }
    }

    function spawnBreath(strength) {
      if (profile !== "alice") return;
      var s = strength || 1.0;
      breathStreams.push({
        elapsed: 0,
        duration: 0.44 + 0.12 * s,
        accum: 0,
        rate: 13 * s,
        strength: s,
      });
    }

    function emitBreathWisp(mx, my, headRot, strength, progress) {
      var dirAngle = -0.26 + headRot * 0.85 + (Math.random() - 0.5) * 0.32;
      var spd = (62 + Math.random() * 38) * (0.88 + 0.32 * (1 - progress)) * strength;
      var isLead = progress < 0.55;
      breathPuffs.push({
        x: mx + 6 + (Math.random() - 0.5) * 7,
        y: my - 2 + (Math.random() - 0.5) * 5,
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

    function update(dt, time, windX, exprState, mouthPose) {
      var stepList = function (list, mult) {
        for (var i = 0; i < list.length; i++) {
          var p = list[i];
          p.x += (p.vx + windX * mult + Math.sin(time * 1.4 + p.phase) * 9) * dt;
          p.y += p.vy * dt;
          if (p.y > 820) {
            p.y = -20;
            p.x = Math.random() * 820;
          } else if (p.y < -25) {
            p.y = 815;
            p.x = Math.random() * 820;
          }
          if (p.x < -30) p.x = 830;
          if (p.x > 830) p.x = -30;
        }
      };
      stepList(backParticles, 26);
      stepList(frontParticles, 48);

      if (exprState.happy > 0.65 && Math.random() < dt * 3.5) {
        bursts.push({
          kind: "happy",
          shape: profile === "marisa" ? "star5" : Math.random() < 0.4 ? "heart" : "star",
          x: 190 + Math.random() * 420,
          y: 230 + Math.random() * 240,
          vx: (Math.random() - 0.5) * 24,
          vy: -38 - Math.random() * 32,
          size: 5 + Math.random() * 6,
          rot: 0,
          vrot: (Math.random() - 0.5) * 2.5,
          colorIdx: Math.floor(Math.random() * PATCHOULI_ELEMENTS.length),
          life: 0,
          maxLife: 1.15,
        });
      } else if (exprState.shy > 0.65 && Math.random() < dt * 2.4) {
        bursts.push({
          kind: "shy",
          shape: "petal",
          x: 240 + Math.random() * 340,
          y: 350 + Math.random() * 180,
          vx: (Math.random() - 0.5) * 18,
          vy: -22 - Math.random() * 20,
          size: 4 + Math.random() * 5,
          rot: Math.random() * 6,
          vrot: 1.8,
          colorIdx: 0,
          life: 0,
          maxLife: 1.2,
        });
      }

      for (var i = bursts.length - 1; i >= 0; i--) {
        var b = bursts[i];
        b.life += dt;
        if (b.life >= b.maxLife) {
          bursts.splice(i, 1);
          continue;
        }
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.vx *= Math.pow(0.28, dt);
        b.vy *= Math.pow(0.45, dt);
        if (b.shape !== "bang") b.vy += 18 * dt;
        b.rot += b.vrot * dt;
      }

      for (var j = ribbons.length - 1; j >= 0; j--) {
        ribbons[j].life += dt;
        if (ribbons[j].life >= ribbons[j].maxLife) ribbons.splice(j, 1);
      }

      // Advance Alice's cold-breath vapor streams & billowing mist wisps
      if (mouthPose) {
        for (var sIdx = breathStreams.length - 1; sIdx >= 0; sIdx--) {
          var st = breathStreams[sIdx];
          st.elapsed += dt;
          st.accum += dt * st.rate;
          var prog = clamp(st.elapsed / st.duration, 0, 1);
          while (st.accum >= 1 && st.elapsed <= st.duration + dt) {
            st.accum -= 1;
            emitBreathWisp(mouthPose.x, mouthPose.y, mouthPose.rot, st.strength, prog);
          }
          if (st.elapsed >= st.duration) breathStreams.splice(sIdx, 1);
        }
      }

      for (var pIdx = breathPuffs.length - 1; pIdx >= 0; pIdx--) {
        var pf = breathPuffs[pIdx];
        pf.life += dt;
        if (pf.life >= pf.maxLife) {
          breathPuffs.splice(pIdx, 1);
          continue;
        }
        var u = pf.life / pf.maxLife;
        // Air drag slows initial exhale velocity while warm vapor rises & curls with winter breeze
        var drag = Math.pow(0.22, dt);
        pf.vx *= drag;
        pf.vy = pf.vy * Math.pow(0.45, dt) - (28 + 16 * u) * dt;
        pf.x += (pf.vx + windX * 15 + Math.sin(time * 2.1 + pf.phase) * 11) * dt;
        pf.y += pf.vy * dt;
        pf.rot += pf.vrot * dt;
      }
    }

    function drawStar(ctx, x, y, r, rot, color, alpha, points) {
      var pts = points || 4;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rot);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = color;
      ctx.beginPath();
      for (var i = 0; i < pts * 2; i++) {
        var rad = i % 2 === 0 ? r : r * (pts === 5 ? 0.44 : 0.28);
        var a = (i * Math.PI) / pts - Math.PI / 2;
        var px = Math.cos(a) * rad;
        var py = Math.sin(a) * rad;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    function drawHeart(ctx, x, y, r, color, alpha) {
      ctx.save();
      ctx.translate(x, y);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(0, r * 0.35);
      ctx.bezierCurveTo(-r * 0.85, -r * 0.35, -r * 0.9, r * 0.65, 0, r * 1.1);
      ctx.bezierCurveTo(r * 0.9, r * 0.65, r * 0.85, -r * 0.35, 0, r * 0.35);
      ctx.fill();
      ctx.restore();
    }

    function drawBack(ctx, time, parallaxX, parallaxY) {
      ctx.save();
      for (var i = 0; i < backParticles.length; i++) {
        var p = backParticles[i];
        var px = p.x + parallaxX;
        var py = p.y + parallaxY;
        var tw = 0.65 + 0.35 * Math.sin(time * 2.3 + p.phase);
        var grad = ctx.createRadialGradient(px, py, 0, px, py, p.r * 2.1);
        if (profile === "marisa") {
          grad.addColorStop(0, "rgba(255,248,214," + (p.alpha * tw).toFixed(3) + ")");
          grad.addColorStop(0.55, "rgba(255,222,140," + (p.alpha * 0.52 * tw).toFixed(3) + ")");
          grad.addColorStop(1, "rgba(255,222,140,0)");
        } else if (profile === "patchouli") {
          grad.addColorStop(0, "rgba(246,238,255," + (p.alpha * tw).toFixed(3) + ")");
          grad.addColorStop(0.55, "rgba(205,181,233," + (p.alpha * 0.55 * tw).toFixed(3) + ")");
          grad.addColorStop(1, "rgba(205,181,233,0)");
        } else {
          grad.addColorStop(0, "rgba(255,255,255," + (p.alpha * tw).toFixed(3) + ")");
          grad.addColorStop(0.55, "rgba(182,222,255," + (p.alpha * 0.55 * tw).toFixed(3) + ")");
          grad.addColorStop(1, "rgba(182,222,255,0)");
        }
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(px, py, p.r * 2.1, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    function drawFront(ctx, time, exprState, hoverGlow) {
      ctx.save();

      if (exprState.happy > 0.04) {
        var hg = ctx.createRadialGradient(340, 440, 40, 340, 440, 460);
        hg.addColorStop(0, "rgba(255, 226, 174, " + (0.14 * exprState.happy).toFixed(3) + ")");
        hg.addColorStop(0.6, "rgba(255, 188, 165, " + (0.06 * exprState.happy).toFixed(3) + ")");
        hg.addColorStop(1, "rgba(255, 226, 174, 0)");
        ctx.globalCompositeOperation = "screen";
        ctx.fillStyle = hg;
        ctx.fillRect(0, 0, 800, 800);
        ctx.globalCompositeOperation = "source-over";
      }

      if (exprState.shy > 0.04) {
        var sg = ctx.createRadialGradient(430, 450, 30, 430, 450, 430);
        sg.addColorStop(0, "rgba(255, 148, 174, " + (0.11 * exprState.shy).toFixed(3) + ")");
        sg.addColorStop(1, "rgba(255, 148, 174, 0)");
        ctx.globalCompositeOperation = "screen";
        ctx.fillStyle = sg;
        ctx.fillRect(0, 0, 800, 800);
        ctx.globalCompositeOperation = "source-over";
      }

      // Character-signature hover aura / filaments
      if (hoverGlow > 0.03) {
        ctx.save();
        ctx.globalCompositeOperation = "screen";
        ctx.lineWidth = 1.6;
        for (var t = 0; t < 2; t++) {
          var offset = t * 1.9;
          var alpha = hoverGlow * (0.18 + 0.08 * Math.sin(time * 3 + offset));
          var grad = ctx.createLinearGradient(80, 120 + t * 240, 740, 560 - t * 140);
          if (profile === "marisa") {
            grad.addColorStop(0, "rgba(255,220,130,0)");
            grad.addColorStop(0.5, "rgba(255,235,165," + alpha.toFixed(3) + ")");
            grad.addColorStop(1, "rgba(255,220,130,0)");
          } else if (profile === "patchouli") {
            grad.addColorStop(0, "rgba(205,181,233,0)");
            grad.addColorStop(0.5, "rgba(225,205,255," + alpha.toFixed(3) + ")");
            grad.addColorStop(1, "rgba(255,224,160,0)");
          } else {
            grad.addColorStop(0, "rgba(169,204,233,0)");
            grad.addColorStop(0.45, "rgba(255,232,175," + alpha.toFixed(3) + ")");
            grad.addColorStop(0.65, "rgba(169,215,255," + alpha.toFixed(3) + ")");
            grad.addColorStop(1, "rgba(169,204,233,0)");
          }
          ctx.strokeStyle = grad;
          ctx.beginPath();
          var y0 = 150 + t * 440;
          ctx.moveTo(60, y0);
          ctx.bezierCurveTo(
            260,
            y0 - 65 + Math.sin(time * 2.2 + offset) * 28,
            540,
            y0 + 55 + Math.cos(time * 1.9 + offset) * 26,
            760,
            y0 - 40
          );
          ctx.stroke();
        }
        ctx.restore();
      }

      for (var r = 0; r < ribbons.length; r++) {
        var rb = ribbons[r];
        var prog = rb.life / rb.maxLife;
        var a = Math.sin(prog * Math.PI) * 0.72;
        ctx.save();
        ctx.globalCompositeOperation = "screen";
        ctx.strokeStyle =
          profile === "marisa"
            ? "rgba(255, 228, 138, " + a.toFixed(3) + ")"
            : profile === "patchouli"
              ? "rgba(214, 186, 255, " + a.toFixed(3) + ")"
              : rb.kind === "wink"
                ? "rgba(162, 218, 255, " + a.toFixed(3) + ")"
                : "rgba(255, 224, 152, " + a.toFixed(3) + ")";
        ctx.lineWidth = 2.6 * (1 - prog * 0.4);
        ctx.beginPath();
        var span = 75 + prog * 155;
        ctx.arc(rb.cx, rb.cy, span, rb.seed + prog * 1.4, rb.seed + prog * 1.4 + 1.55);
        ctx.stroke();
        ctx.restore();
      }

      // Alice winter cold-breath vapor (soft multi-lobe curling mist rising from lips)
      if (breathPuffs.length > 0) {
        ctx.save();
        for (var bi = 0; bi < breathPuffs.length; bi++) {
          var pf = breathPuffs[bi];
          var bu = pf.life / pf.maxLife;
          var fadeIn = bu < 0.14 ? bu / 0.14 : 1;
          var fadeOut = Math.pow(1 - clamp((bu - 0.14) / 0.86, 0, 1), 1.55);
          var ba = pf.peakAlpha * fadeIn * fadeOut;
          if (ba < 0.004) continue;

          // Smooth ease-out expansion as breath mixes into chilly winter air
          var grow = 1 - Math.pow(1 - bu, 2.1);
          var rad = lerp(pf.r0, pf.r1, grow);

          ctx.save();
          ctx.translate(pf.x, pf.y);
          ctx.rotate(pf.rot);
          ctx.scale(pf.aspectX, pf.aspectY);

          // Primary silky white-ice mist lobe (light, gossamer translucency)
          var g1 = ctx.createRadialGradient(0, 0, rad * 0.06, 0, 0, rad);
          g1.addColorStop(0, "rgba(255, 255, 255, " + (ba * 0.82).toFixed(3) + ")");
          g1.addColorStop(0.42, "rgba(236, 247, 255, " + (ba * 0.48).toFixed(3) + ")");
          g1.addColorStop(0.76, "rgba(210, 232, 252, " + (ba * 0.14).toFixed(3) + ")");
          g1.addColorStop(1, "rgba(205, 230, 252, 0)");
          ctx.fillStyle = g1;
          ctx.beginPath();
          ctx.arc(0, 0, rad, 0, Math.PI * 2);
          ctx.fill();

          // Offset secondary wisp lobe for organic anime curl silhouette
          var ox = pf.lobeOx * rad;
          var oy = pf.lobeOy * rad;
          var r2 = rad * pf.lobeScale;
          var g2 = ctx.createRadialGradient(ox, oy, r2 * 0.05, ox, oy, r2);
          g2.addColorStop(0, "rgba(255, 255, 255, " + (ba * 0.55).toFixed(3) + ")");
          g2.addColorStop(0.55, "rgba(224, 242, 255, " + (ba * 0.22).toFixed(3) + ")");
          g2.addColorStop(1, "rgba(212, 236, 255, 0)");
          ctx.fillStyle = g2;
          ctx.beginPath();
          ctx.arc(ox, oy, r2, 0, Math.PI * 2);
          ctx.fill();

          ctx.restore();
        }
        ctx.restore();
      }

      // Foreground ambient crystals / stardust / elemental motes
      for (var i = 0; i < frontParticles.length; i++) {
        var p = frontParticles[i];
        var tw = 0.55 + 0.45 * Math.sin(time * 3.1 + p.phase);
        var fgCol =
          profile === "marisa"
            ? "#fff1b8"
            : profile === "patchouli"
              ? PATCHOULI_ELEMENTS[p.colorIdx]
              : "#eef7ff";
        if (p.sparkle) {
          drawStar(
            ctx,
            p.x,
            p.y,
            p.r * 2.2,
            time * 0.7 + p.phase,
            fgCol,
            p.alpha * tw,
            profile === "marisa" ? 5 : 4
          );
        } else {
          ctx.globalAlpha = p.alpha * tw;
          ctx.fillStyle = fgCol;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      for (var k = 0; k < bursts.length; k++) {
        var b = bursts[k];
        var u = b.life / b.maxLife;
        var fade = u < 0.18 ? u / 0.18 : 1 - (u - 0.18) / 0.82;
        if (b.shape === "star" || b.shape === "star5") {
          var col =
            profile === "patchouli"
              ? PATCHOULI_ELEMENTS[b.colorIdx]
              : profile === "marisa"
                ? "#ffe48a"
                : b.kind === "wink"
                  ? "#a9dcff"
                  : "#ffe69c";
          drawStar(
            ctx,
            b.x,
            b.y,
            b.size * (0.7 + 0.5 * fade),
            b.rot,
            col,
            fade * 0.92,
            b.shape === "star5" ? 5 : 4
          );
        } else if (b.shape === "heart") {
          drawHeart(ctx, b.x, b.y, b.size * 0.9, "#ff9bb5", fade * 0.86);
        } else if (b.shape === "petal") {
          ctx.save();
          ctx.translate(b.x, b.y);
          ctx.rotate(b.rot);
          ctx.globalAlpha = fade * 0.78;
          ctx.fillStyle = "#ffadc4";
          ctx.beginPath();
          ctx.ellipse(0, 0, b.size * 0.8, b.size * 0.42, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        } else if (b.shape === "diamond" || b.shape === "shard") {
          drawStar(
            ctx,
            b.x,
            b.y,
            b.size * 0.95,
            b.rot,
            b.shape === "shard" ? "#cceaff" : "#fff1b8",
            fade * 0.9,
            4
          );
        } else if (b.shape === "dot") {
          ctx.globalAlpha = fade * 0.7;
          ctx.fillStyle = "#ffc6d6";
          ctx.beginPath();
          ctx.arc(b.x, b.y, b.size * 0.45, 0, Math.PI * 2);
          ctx.fill();
        } else if (b.shape === "bang") {
          ctx.save();
          ctx.translate(b.x, b.y);
          ctx.rotate(b.rot);
          var pop = u < 0.15 ? 0.5 + (u / 0.15) * 0.65 : 1.0;
          ctx.scale(pop, pop);
          ctx.globalAlpha = fade * 0.95;
          ctx.fillStyle = "#fff8dc";
          ctx.strokeStyle = profile === "marisa" ? "#c27a2c" : profile === "patchouli" ? "#7e57a8" : "#b44961";
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.roundRect(-6, -24, 12, 28, 5);
          ctx.fill();
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(0, 14, 6, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        }
      }

      ctx.restore();
    }

    return {
      profile: profile,
      spawnBurst: spawnBurst,
      spawnBreath: spawnBreath,
      update: update,
      drawBack: drawBack,
      drawFront: drawFront,
    };
  }

  /* ------------------------------------------------------------------ *
   * Strip Mesh Deformer for Smooth Hair / Braid / Ribbon Sway          *
   * ------------------------------------------------------------------ */
  function drawSwayMesh(ctx, layer, opts) {
    if (!layer || !layer.img) return;
    var img = layer.img;
    var slices = opts.slices || 16;
    var sw = img.naturalWidth || img.width;
    var sh = img.naturalHeight || img.height;
    var sliceSrcH = sh / slices;
    var sliceDstH = layer.h / slices;
    var swayX = opts.swayX || 0;
    var swayY = opts.swayY || 0;
    var waveAmp = opts.waveAmp || 0;
    var wavePhase = opts.wavePhase || 0;
    var power = opts.power || 1.65;
    var anchorTop = opts.anchorTop !== false;

    for (var i = 0; i < slices; i++) {
      var t0 = i / slices;
      var t = anchorTop ? t0 : 1 - t0;
      var bend = Math.pow(t, power);
      var dx = swayX * bend + Math.sin(wavePhase + t * 2.5) * waveAmp * bend;
      var dy = swayY * bend;
      var sy = i * sliceSrcH;
      var shClip = Math.min(sh - sy, sliceSrcH + 1.2);
      var dstY = layer.y + i * sliceDstH + dy;
      var dstH = sliceDstH + 0.85;
      ctx.drawImage(img, 0, sy, sw, shClip, layer.x + dx, dstY, layer.w, dstH);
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
    this.loadToken = 0;
    this.loaded = null;
    this.fx = null;
    this.fxEnabled = true;

    this.rafId = 0;
    this.lastTs = 0;
    this.time = 0;
    this.inView = true;
    this.reducedMotion = false;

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
    this.breathExhaleUntil = 0;
    this.lockedExpr = null;
    this.tempExpr = null;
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

    this._initDOM();
    this._bindEvents();
    this._updateReducedMotion();
    this.syncCharacter();
  }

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
      if (e.pointerType === "touch") return;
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
      self.lastLocalX = null;
    };
    this._onClickAvatar = function (e) {
      if (!self.loaded || self.reducedMotion) return;
      var link = e.target && e.target.closest ? e.target.closest(".author__avatar-link") : null;
      if (link && self.media.contains(link)) {
        self.ornamentBounce.vel += 16;
        if (self.fx && self.fxEnabled) self.fx.spawnBurst("wink", 400, 380);
      }
    };
    this._onVisibility = function () {
      if (document.hidden) self._stopLoop();
      else self._maybeStartLoop();
    };
    this._onResize = function () {
      self._resizeCanvas();
    };

    window.addEventListener("pointermove", this._onPointerMove, { passive: true });
    document.addEventListener("pointerleave", this._onPointerLeave, { passive: true });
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
      attributeFilter: ["data-live2d-character", "class"],
    });

    if ("IntersectionObserver" in window) {
      this._io = new IntersectionObserver(
        function (entries) {
          self.inView = entries.some(function (en) {
            return en.isIntersecting;
          });
          if (self.inView) self._maybeStartLoop();
          else self._stopLoop();
        },
        { threshold: 0.05 }
      );
      this._io.observe(this.media);
    }

    if ("ResizeObserver" in window) {
      this._ro = new ResizeObserver(function () {
        self._resizeCanvas();
      });
      this._ro.observe(this.media);
    }
  };

  AvatarL2DController.prototype._updateReducedMotion = function () {
    this.reducedMotion = !!(this._motionQuery && this._motionQuery.matches);
    if (this.reducedMotion) {
      this._stopLoop();
      if (this.canvas) this.canvas.hidden = true;
      this.media.classList.remove("is-l2d-ready");
    } else if (this.loaded && this.loaded.id === this.characterId) {
      this._activateRig();
    } else {
      this.syncCharacter();
    }
  };

  AvatarL2DController.prototype.syncCharacter = function () {
    if (this.destroyed) return;
    var next = document.documentElement.getAttribute("data-live2d-character") || "alice";
    if (next === this.characterId && this.loaded && this.loaded.id === next) {
      this._maybeStartLoop();
      return;
    }

    this.characterId = next;
    this.lockedExpr = null;
    this.tempExpr = null;
    this.loadToken += 1;
    var token = this.loadToken;

    if (!SUPPORTED_RIGS[next] || !SUPPORTED_RIGS[next].enabled || this.reducedMotion) {
      this._deactivateRig();
      return;
    }

    var self = this;
    loadCharacterRig(next)
      .then(function (data) {
        if (self.destroyed || token !== self.loadToken) return;
        if (!data) {
          self._deactivateRig();
          return;
        }
        self.loaded = data;
        self.fx = createFXSystem(data.spec.fxProfile);
        self._activateRig();
      })
      .catch(function () {
        if (self.destroyed || token !== self.loadToken) return;
        self._deactivateRig();
      });
  };

  AvatarL2DController.prototype._activateRig = function () {
    if (!this.loaded || this.reducedMotion) return;
    this._resizeCanvas();
    this.canvas.hidden = false;
    this.media.classList.add("is-l2d-ready");
    this.render();
    this._maybeStartLoop();
  };

  AvatarL2DController.prototype._deactivateRig = function () {
    this._stopLoop();
    this.loaded = null;
    if (this.canvas) this.canvas.hidden = true;
    this.media.classList.remove("is-l2d-ready");
  };

  AvatarL2DController.prototype._resizeCanvas = function () {
    if (!this.canvas || !this.media) return;
    var rect = this.media.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    var scale = Math.max(1.5, Math.min(window.devicePixelRatio || 1, 2));
    var size = Math.max(200, Math.min(640, Math.round(Math.max(rect.width, rect.height) * scale)));
    if (this.canvas.width !== size || this.canvas.height !== size) {
      this.canvas.width = size;
      this.canvas.height = size;
      if (this.loaded) this.render();
    }
  };

  AvatarL2DController.prototype._handlePointer = function (clientX, clientY) {
    if (!this.loaded || this.reducedMotion || !this.media) return;
    var rect = this.media.getBoundingClientRect();
    if (!rect.width || !rect.height) return;

    var now = performance.now();
    this.lastPointerTime = now;
    this.manualGazeOverride = null;

    var cx = rect.left + rect.width * 0.52;
    var cy = rect.top + rect.height * 0.46;
    var span = Math.max(260, Math.min(window.innerWidth * 0.42, 520));
    var nx = clamp((clientX - cx) / span, -1, 1);
    var ny = clamp((clientY - cy) / span, -1, 1);

    var gx = Math.sign(nx) * Math.pow(Math.abs(nx), 0.78);
    var gy = Math.sign(ny) * Math.pow(Math.abs(ny), 0.82);

    this.gazeX.target = gx;
    this.gazeY.target = gy;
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
      this.lastLocalX = null;
      this.cheekHoverSec = Math.max(0, this.cheekHoverSec - 0.15);
      this.ornamentHoverSec = Math.max(0, this.ornamentHoverSec - 0.15);
      this.mouthHoverSec = Math.max(0, this.mouthHoverSec - 0.15);
      return;
    }

    var lx = ((clientX - rect.left) / rect.width) * 800;
    var ly = ((clientY - rect.top) / rect.height) * 800;
    var zones = this.loaded.rig.zones || {};
    var ornamentZone = zones.headband || zones.hat || zones.moon;

    var inZone = function (z) {
      return z && lx >= z.x && lx <= z.x + z.w && ly >= z.y && ly <= z.y + z.h;
    };

    var speed = 0;
    if (this.lastLocalX !== null && now - this.lastLocalT > 4 && now - this.lastLocalT < 160) {
      var dist = Math.hypot(lx - this.lastLocalX, ly - this.lastLocalY);
      speed = dist / ((now - this.lastLocalT) / 1000);
    }

    // 1. Headpat stroke gesture (stroking back and forth across hair/crown)
    if (inZone(zones.headpat) || inZone(ornamentZone)) {
      if (this.lastPatX !== null) {
        var dx = lx - this.lastPatX;
        if (Math.abs(dx) > 9) {
          var dir = dx > 0 ? 1 : -1;
          this.hairFrontSway.vel += dx * 0.45;
          this.ornamentBounce.vel += Math.abs(dx) * 0.16;
          if (this.lastPatDir && dir !== this.lastPatDir) {
            this.patEnergy += 1.05;
          } else {
            this.patEnergy += 0.24;
          }
          this.lastPatDir = dir;
          this.lastPatX = lx;
        }
      } else {
        this.lastPatX = lx;
      }

      if (this.patEnergy >= 2.0 && now > this.patCooldownUntil) {
        this.patEnergy = 0;
        this.patCooldownUntil = now + 2400;
        this.triggerPat(lx, ly);
      }
    } else {
      this.lastPatX = null;
    }

    // 2. Brisk flick across headband / hat / moon ornament -> playful wink + sparkle
    if (
      inZone(ornamentZone) &&
      speed > 850 &&
      now > this.gestureCooldownUntil &&
      !this.lockedExpr
    ) {
      this.gestureCooldownUntil = now + 2200;
      this.ornamentBounce.vel += 26;
      this.hairFrontSway.vel += (lx - (this.lastLocalX || lx)) * 0.9;
      this.hairRightSway.vel += (lx - (this.lastLocalX || lx)) * 0.65;
      this._triggerTempExpression("wink", 2200, lx, ly);
    }

    // 3. Sudden quick dart onto eyes -> cute startled 'surprised'
    if (
      inZone(zones.eyes) &&
      speed > 1550 &&
      now > this.gestureCooldownUntil &&
      !this.lockedExpr
    ) {
      this.gestureCooldownUntil = now + 2600;
      this.patBounce.vel -= 18;
      this.angleY.vel -= 3.8;
      this._triggerTempExpression("surprised", 1800, 410, 340);
    }

    // 4. Gentle dwell zones (cheeks -> shy blush; ornament -> playful wink; mouth -> cold sigh)
    this._overCheek = inZone(zones.cheek_left) || inZone(zones.cheek_right);
    this._overOrnament = inZone(ornamentZone);
    this._overMouth = inZone(zones.mouth);

    this.lastLocalX = lx;
    this.lastLocalY = ly;
    this.lastLocalT = now;
  };

  AvatarL2DController.prototype._triggerTempExpression = function (id, durationMs, bx, by) {
    this.tempExpr = id;
    this.tempExprUntil = performance.now() + (durationMs || 2300);
    if (this.fx && this.fxEnabled) {
      this.fx.spawnBurst(id, bx || 400, by || 380);
      if (id === "surprised") this.triggerBreath(1.18);
      else if (id === "shy") this.triggerBreath(0.92);
      else if (id === "happy") this.triggerBreath(0.88);
    }
  };

  AvatarL2DController.prototype.triggerBreath = function (strength) {
    if (this.fx && this.fxEnabled && this.fx.spawnBreath) {
      var s = strength || 1.0;
      this.fx.spawnBreath(s);
      this.breathExhaleUntil = Math.max(this.breathExhaleUntil, this.time + 0.46 + 0.12 * s);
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
    var breath = Math.sin(this.time * 1.55);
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
    if (lock === false) {
      this._triggerTempExpression(id, 2400, 400, 380);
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
        var bx = id === "wink" ? 318 : id === "surprised" ? 410 : 400;
        var by = id === "wink" ? 396 : id === "happy" ? 360 : 410;
        this.fx.spawnBurst(id, bx, by);
      }
    }
    if (this.loaded && !this.rafId) this.render();
  };

  AvatarL2DController.prototype.triggerPat = function (bx, by) {
    this.patBounce.vel += 28;
    this.ornamentBounce.vel += 24;
    this.hairFrontSway.vel += (Math.random() > 0.5 ? 1 : -1) * 32;
    this.hairLeftSway.vel += 18;
    this.hairRightSway.vel -= 18;
    this.angleZ.vel += 2.6;
    if (!this.lockedExpr) {
      this._triggerTempExpression("happy", 2500, bx || 380, by || 250);
    } else if (this.fx && this.fxEnabled) {
      this.fx.spawnBurst("happy", bx || 380, by || 250);
    }
  };

  AvatarL2DController.prototype.toggleFX = function () {
    this.fxEnabled = !this.fxEnabled;
    if (this.fxEnabled && this.fx) {
      this.fx.spawnBurst("happy", 400, 340);
    }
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
    if (
      this.destroyed ||
      this.reducedMotion ||
      !this.loaded ||
      !this.inView ||
      document.hidden
    ) {
      return;
    }
    if (this.rafId) return;
    this.lastTs = performance.now();
    var self = this;
    var tick = function (ts) {
      if (self.destroyed) return;
      self.rafId = 0;
      var dt = Math.min(0.05, Math.max(0.001, (ts - self.lastTs) / 1000));
      self.lastTs = ts;
      self.step(dt, ts);
      self.render();
      if (
        !self.destroyed &&
        !self.reducedMotion &&
        self.loaded &&
        self.inView &&
        !document.hidden
      ) {
        self.rafId = requestAnimationFrame(tick);
      }
    };
    this.rafId = requestAnimationFrame(tick);
  };

  AvatarL2DController.prototype._stopLoop = function () {
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = 0;
    }
  };

  AvatarL2DController.prototype.step = function (dt, now) {
    this.time += dt;

    if (this.tempExpr && now >= this.tempExprUntil) {
      this.tempExpr = null;
    }

    // Cheek hover dwell -> shy blush (holds smoothly while hovering, melts out gently on leave)
    if (this.pointerInside && this._overCheek && !this.lockedExpr) {
      this.cheekHoverSec += dt;
      if (this.tempExpr === "shy") {
        this.tempExprUntil = Math.max(this.tempExprUntil, now + 950);
      } else if (this.cheekHoverSec > 0.5 && now > this.gestureCooldownUntil) {
        this.gestureCooldownUntil = now + 2200;
        this._triggerTempExpression("shy", 2200, 415, 455);
      }
    } else {
      this.cheekHoverSec = Math.max(0, this.cheekHoverSec - dt * 1.8);
    }

    // Headband/hat/moon ornament hover dwell -> playful wink (holds smoothly while hovering)
    if (this.pointerInside && this._overOrnament && !this.lockedExpr) {
      this.ornamentHoverSec += dt;
      if (this.tempExpr === "wink") {
        this.tempExprUntil = Math.max(this.tempExprUntil, now + 850);
      } else if (this.ornamentHoverSec > 0.7 && now > this.gestureCooldownUntil) {
        this.gestureCooldownUntil = now + 2400;
        this.ornamentBounce.vel += 18;
        this._triggerTempExpression("wink", 2000, 320, 385);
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

      if (idleSec > 5.0 || this.lastPointerTime === 0) {
        this.nextIdleLookIn -= dt;
        if (this.nextIdleLookIn <= 0) {
          this.nextIdleLookIn = 2.6 + Math.random() * 3.4;
          this.idleLookX = (Math.random() - 0.5) * 0.55;
          this.idleLookY = (Math.random() - 0.5) * 0.35;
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
    stepSpring(this.angleX, dt);
    stepSpring(this.angleY, dt);
    stepSpring(this.angleZ, dt);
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

    // Block regular auto-blinking whenever any expression is active or transitioning!
    if (exprBusy) {
      this.blinkVal = lerp(this.blinkVal, 0, Math.min(1, dt * 16));
      if (this.blinkVal < 0.005) this.blinkVal = 0;
      this.blinkPhase = "open";
      this.doubleBlinkQueued = false;
      this.nextBlinkIn = Math.max(this.nextBlinkIn, 1.4 + Math.random() * 1.4);
    } else {
      if (this.blinkPhase === "open") {
        this.nextBlinkIn -= dt;
        if (this.nextBlinkIn <= 0) {
          this.blinkPhase = "closing";
          this.blinkTimer = 0;
          this.doubleBlinkQueued = Math.random() < 0.2;
        }
      } else if (this.blinkPhase === "closing") {
        this.blinkTimer += dt;
        var tc = clamp(this.blinkTimer / 0.088, 0, 1);
        this.blinkVal = tc * tc;
        if (this.blinkTimer >= 0.088) {
          this.blinkPhase = "hold";
          this.blinkTimer = 0;
        }
      } else if (this.blinkPhase === "hold") {
        this.blinkTimer += dt;
        this.blinkVal = 1;
        if (this.blinkTimer >= 0.042) {
          this.blinkPhase = "opening";
          this.blinkTimer = 0;
        }
      } else if (this.blinkPhase === "opening") {
        this.blinkTimer += dt;
        var to = clamp(this.blinkTimer / 0.165, 0, 1);
        this.blinkVal = Math.pow(1 - to, 2.4);
        if (this.blinkTimer >= 0.165) {
          this.blinkVal = 0;
          this.blinkPhase = "open";
          if (this.doubleBlinkQueued) {
            this.doubleBlinkQueued = false;
            this.nextBlinkIn = 0.14;
          } else {
            this.nextBlinkIn = 2.6 + Math.random() * 3.4;
          }
        }
      }
    }

    // Unified continuous Live2D eye openness (neutral=1.0, shy=0.72, surprised=1.18, happy/wink=0.0)
    var exprOpenL = clamp(1 - Math.max(wHappy * 1.18, wWink * 1.18, wShy * 0.28) + wSurp * 0.18, 0, 1.18);
    var exprOpenR = clamp(1 - Math.max(wHappy * 1.18, wShy * 0.28) + wSurp * 0.18, 0, 1.18);
    this.eyeOpenL = exprOpenL * (1 - this.blinkVal);
    this.eyeOpenR = exprOpenR * (1 - this.blinkVal);

    // Sync Alice's winter cold-breath vapor to her breathing exhale cycle
    var breathWave = Math.sin(this.time * 1.55);
    if (this.fx && this.fxEnabled && this.fx.spawnBreath) {
      var exhaling = this.prevBreath >= 0.35 && breathWave < 0.35;
      if (this.time >= this.nextBreathAt && (exhaling || this.time > this.nextBreathAt + 1.8)) {
        var bStr = 0.92 + Math.random() * 0.24;
        this.fx.spawnBreath(bStr);
        this.breathExhaleUntil = Math.max(this.breathExhaleUntil, this.time + 0.48);
        this.nextBreathAt = this.time + (Math.random() < 0.72 ? 3.4 : 6.4);
      }
      if (this.pointerInside && this._overMouth) {
        this.mouthHoverSec += dt;
        if (this.mouthHoverSec > 0.45 && this.time >= this.nextBreathAt - 2.0) {
          this.mouthHoverSec = 0;
          this.fx.spawnBreath(1.1);
          this.breathExhaleUntil = Math.max(this.breathExhaleUntil, this.time + 0.52);
          this.nextBreathAt = this.time + 3.2;
        }
      } else {
        this.mouthHoverSec = Math.max(0, this.mouthHoverSec - dt * 2.0);
      }
      this.fx.update(dt, this.time, breeze, this.exprWeights, this._getMouthPose());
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
    irisAlpha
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

    var pivotX = (eyeCfg.pivot ? eyeCfg.pivot[0] : eyeCfg.center[0]);
    var pivotY = (eyeCfg.pivot ? eyeCfg.pivot[1] : eyeCfg.center[1]);
    var ang = eyeCfg.angle || 0;
    var px = pivotX - bx;
    var py = pivotY - by;
    var alpha = irisAlpha == null ? 1 : clamp(irisAlpha, 0, 1);

    // 1. Draw opaque eyeball white (sclera)
    ec.drawImage(sclLayer.img, sclLayer.x - bx, sclLayer.y - by, sclLayer.w, sclLayer.h);

    // 2. Draw ROUND undistorted moving iris + dedicated corneal highlight layer!
    if (alpha > 0.01) {
      var pushY = (1 - clamp(ov, 0, 1)) * 3.5;
      var wSurp = this.exprWeights.surprised;
      var wShy = this.exprWeights.shy;
      var wHappy = this.exprWeights.happy;
      var irisScale = 1 - wSurp * 0.09 + wShy * 0.025;
      var icx = eyeCfg.center[0] - bx + dx;
      var icy = eyeCfg.center[1] - by + dy + pushY;

      ec.save();
      ec.globalAlpha = alpha;
      ec.translate(icx, icy);
      ec.scale(irisScale, irisScale);
      ec.translate(-icx, -icy);
      ec.drawImage(
        irisLayer.img,
        irisLayer.x - bx + dx,
        irisLayer.y - by + dy + pushY,
        irisLayer.w,
        irisLayer.h
      );
      ec.restore();

      // 2a. Translucent lower-iris caustic glow ("水灵灵" backlit anime jewel-eye effect!)
      var causticCol = (this.loaded && this.loaded.rig && this.loaded.rig.eyeCausticColor) || "rgba(155,228,255,";
      var causticA =
        (0.24 + 0.08 * Math.sin(this.time * 2.8) + 0.14 * this.hoverGlow + 0.14 * wShy + 0.16 * wSurp) *
        clamp(ov, 0, 1);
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

      // 2b. Dedicated independent iris specular highlight layer (3D corneal parallax + watery spring jiggle!)
      if (hlLayer) {
        var tremble = (wShy * 0.85 + wSurp * 1.15) * Math.sin(this.time * 17.5);
        var specOx = clamp(this.eyeSpecX.v * 0.72, -3.2, 3.2) + Math.sin(this.time * 2.4) * 0.45 + tremble * 0.55;
        var specOy = clamp(this.eyeSpecY.v * 0.72, -3.2, 3.2) + Math.cos(this.time * 2.1) * 0.4 + tremble * 0.45;
        // Cornea sits slightly in front of iris -> ~0.86x gaze shift + lively micro-jiggle
        var hdx = dx * 0.86 + specOx;
        var hdy = dy * 0.86 + pushY * 0.86 + specOy;
        var hScale = 1.02 + 0.04 * Math.sin(this.time * 3.6) + this.hoverGlow * 0.05 + wShy * 0.07 + wSurp * 0.08;
        var hcx = eyeCfg.center[0] - bx + hdx;
        var hcy = eyeCfg.center[1] - by + hdy;

        ec.save();
        // Full 1.0 crisp luminance for the artist-painted corneal catchlight!
        ec.globalAlpha = alpha;
        ec.translate(hcx, hcy);
        ec.scale(hScale, hScale);
        ec.translate(-hcx, -hcy);
        ec.drawImage(
          hlLayer.img,
          hlLayer.x - bx + hdx,
          hlLayer.y - by + hdy,
          hlLayer.w,
          hlLayer.h
        );
        // Always-on glossy additive sparkle bloom + extra watery gleam on hover / shy / surprised!
        var boost = clamp(
          0.34 + 0.12 * Math.sin(this.time * 3.4) + this.hoverGlow * 0.28 + wShy * 0.34 + wSurp * 0.42 + wHappy * 0.18,
          0,
          0.85
        );
        ec.globalCompositeOperation = "screen";
        ec.globalAlpha = alpha * boost;
        ec.drawImage(
          hlLayer.img,
          hlLayer.x - bx + hdx,
          hlLayer.y - by + hdy,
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

    // 4. Lower eyelashes stay anchored cleanly along bottom rim
    if (llLayer) {
      var lowA = smoothstep(0.08, 0.42, ov);
      if (lowA > 0.01) {
        ctx.save();
        ctx.globalAlpha = lowA;
        ctx.drawImage(llLayer.img, llLayer.x, llLayer.y, llLayer.w, llLayer.h);
        ctx.restore();
      }
    }

    // 5. Real artist-painted upper eyelashes glide down smoothly right along the shrinking top rim!
    if (ulLayer) {
      var ulA = smoothstep(0.02, 0.22, ov);
      if (ulA > 0.01) {
        var ulSy = 0.42 + 0.58 * ov;
        var ulDy = (1 - ov) * (eyeCfg.lashDrop || 42) * 0.54;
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
    var breathSlow = Math.sin(this.time * 1.55 - 0.55);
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
    ctx.scale(1.045, 1.045);
    ctx.translate(-400, -400);

    // LAYER 0: Background (inverse 2.5D parallax)
    ctx.save();
    var bgPx = -ax * 13;
    var bgPy = -ay * 9 + breath * 1.5;
    ctx.translate(400 + bgPx, 400 + bgPy);
    ctx.scale(1.06, 1.06);
    ctx.drawImage(L.bg.img, -400, -400, 800, 800);
    ctx.restore();

    if (this.fx && this.fxEnabled) {
      this.fx.drawBack(ctx, this.time, bgPx * 0.65, bgPy * 0.65);
    }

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
    var ug = gx * gCos + gy * gSin;
    var vg = -gx * gSin + gy * gCos;
    var uxL = ug >= 0 ? ug * eyeL.rangeRight : ug * eyeL.rangeLeft;
    var vyL = vg >= 0 ? vg * eyeL.rangeDown : vg * eyeL.rangeUp;
    var uxR = ug >= 0 ? ug * eyeR.rangeRight : ug * eyeR.rangeLeft;
    var vyR = vg >= 0 ? vg * eyeR.rangeDown : vg * eyeR.rangeUp;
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
      // Alice v1 clean full-patch expression crossfade mode:
      //  - Open eyes stay crisp at full openness (1.0) with live 3D gaze & corneal highlights
      //  - Artist-painted full face/eye/brow/mouth expression & blink patches crossfade smoothly
      //    under swaying hair_front -> ZERO upper-lid shadow residue, ZERO double brows, ZERO lash bleed!
      if (wHappy < 0.96 && wSurp < 0.96) {
        if (wWink < 0.94) {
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
            1,
            1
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
          1,
          1
        );
      }

      if (L.mouth_closed) {
        ctx.drawImage(L.mouth_closed.img, L.mouth_closed.x, L.mouth_closed.y, L.mouth_closed.w, L.mouth_closed.h);
      }

      var patchOrder = ["shy", "wink", "surprised", "happy"];
      for (var pi = 0; pi < patchOrder.length; pi++) {
        var pk = patchOrder[pi];
        var pw = this.exprWeights[pk];
        if (pw > 0.008 && E[pk]) {
          ctx.save();
          ctx.globalAlpha = smoothstep(0, 1, pw);
          ctx.drawImage(E[pk].img, E[pk].x, E[pk].y, E[pk].w, E[pk].h);
          ctx.restore();
        }
      }

      if (this.blinkVal > 0.01 && E.blink && wHappy < 0.7 && wSurp < 0.7) {
        ctx.save();
        ctx.globalAlpha = smoothstep(0, 1, this.blinkVal) * (1 - Math.max(wHappy, wSurp));
        if (wWink > 0.25) {
          ctx.beginPath();
          ctx.rect(blinkClipR[0], blinkClipR[1], blinkClipR[2], blinkClipR[3]);
          ctx.clip();
        }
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

    // 4f. Optional cast bang shadow layer (glides softly across forehead, brows & upper eyes beneath swaying bangs!)
    if (L.hair_front_shadow) {
      var hs = rig.hairShadow || {};
      var hsBlend = hs.blend || "multiply";
      var hsAlpha = hs.alpha != null ? hs.alpha : 0.92;
      var hsPx = hs.parallaxX != null ? hs.parallaxX : 0.7;
      var hsPy = hs.parallaxY != null ? hs.parallaxY : 0.5;
      var hsOx = hs.offsetX != null ? hs.offsetX : 0;
      var hsOy = hs.offsetY != null ? hs.offsetY : 0;
      var hsSway = hs.swayScale != null ? hs.swayScale : 0.9;
      ctx.save();
      ctx.globalCompositeOperation = hsBlend;
      ctx.globalAlpha = hsAlpha;
      ctx.translate(ax * hsPx + hsOx, ay * hsPy + hsOy);
      drawSwayMesh(ctx, L.hair_front_shadow, {
        slices: 18,
        swayX: this.hairFrontSway.v * hsSway,
        swayY: (breath * 2.2 - gust * 2.4 + ornBounceY * 0.15) * hsSway,
        waveAmp: frontWave * (0.78 + 0.25 * gust) * hsSway,
        wavePhase: this.time * 2.35 + 0.4,
        power: phys.frontPower != null ? phys.frontPower : 1.75,
        anchorTop: true,
      });
      ctx.restore();
    }

    if (L.hair_front) {
      var fPx = mot.frontParallaxX != null ? mot.frontParallaxX : 2.2;
      var fPy = mot.frontParallaxY != null ? mot.frontParallaxY : 1.4;
      ctx.save();
      ctx.translate(ax * fPx, ay * fPy);
      drawSwayMesh(ctx, L.hair_front, {
        slices: 18,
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
      this.fx.drawFront(ctx, this.time, this.exprWeights, this.hoverGlow);
    }

    ctx.restore();
  };

  AvatarL2DController.prototype.getState = function () {
    return {
      character: this.characterId,
      ready: !!(this.loaded && !this.reducedMotion),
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
    this._stopLoop();
    window.removeEventListener("pointermove", this._onPointerMove);
    document.removeEventListener("pointerleave", this._onPointerLeave);
    if (this.media) this.media.removeEventListener("click", this._onClickAvatar);
    document.removeEventListener("visibilitychange", this._onVisibility);
    window.removeEventListener("resize", this._onResize);
    if (this._motionQuery && this._motionQuery.removeEventListener) {
      this._motionQuery.removeEventListener("change", this._onMotionChange);
    }
    if (this._charObserver) this._charObserver.disconnect();
    if (this._io) this._io.disconnect();
    if (this._ro) this._ro.disconnect();
    if (this.canvas && this.canvas.parentNode) this.canvas.remove();
    if (this.media) this.media.classList.remove("is-l2d-ready");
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
