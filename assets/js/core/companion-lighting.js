/* Room lights and face-tracked depth of field share one portrait render pass. */
(function () {
  "use strict";
  // Each source has a center on the cropped 16:9 painting, a radius and a
  // distance in front of the portrait (both in room heights). Sky exposure
  // describes how much the source responds to the time and weather.
  var scenes = {
    alice: {
      ambient: [.46, .49, .55], rim: [.24, .44, .72],
      key:    { position: [.10, .18, .93, .31], color: [.74, 1.18, 1.82], sky: 1 }, // tall left window
      fill:   { position: [.925, .46, .64, .19], color: [1.66, .86, .30], sky: 0 }, // shaded work lamp
      bounce: { position: [.39, 1.08, .53, .19], color: [.44, .28, .62], sky: .70 }, // violet rug
      shoulders: ["Sleeve", "Sleeve2"],
    },
    marisa: {
      ambient: [.53, .47, .43], rim: [.87, .49, .16],
      key:    { position: [.055, .53, .86, .22], color: [2.02, 1.13, .36], sky: 0 }, // left brass lantern
      fill:   { position: [.82, .19, .60, .20], color: [.42, .78, 1.29], sky: 1 }, // opposite window
      bounce: { position: [.29, 1.02, .54, .24], color: [.80, .42, .16], sky: .10 }, // warm wood
      shoulders: ["Shoulder", "Shoulder2"],
    },
    patchouli: {
      ambient: [.50, .46, .54], rim: [.47, .52, .84],
      key:    { position: [.50, -.065, .80, .19], color: [.82, .99, 1.59], sky: .95 }, // high arched window
      fill:   { position: [.17, .56, .57, .20], color: [1.51, .72, .25], sky: 0 }, // left-hand candles
      bounce: { position: [.94, .62, .65, .17], color: [1.04, .37, 1.30], sky: 0 }, // crystal on the right desk
      shoulders: ["D_PSD1_42", "D_PSD1_43"],
    },
  };
  // Each rig swaps one drawable per hand when it changes its gesture. Patchouli's
  // exported drawable names carry no anatomy; pair them using their Cubism parts.
  var hands = {
    alice: [["hand1", "hand2", "hand3", "hand4", "hand5", "hand6", "hand7"],
      ["hand8", "hand9", "hand10", "hand11", "hand12", "hand13", "hand14"]],
    marisa: [["Hand01", "Hand02", "Hand03", "Hand04", "Hand05", "Hand06", "Hand07"],
      ["Hand15", "Hand16", "Hand17", "Hand18", "Hand19", "Hand20", "Hand21"]],
    patchouli: [["D_PSD1_81", "D_PSD1_90", "D_PSD1_96", "D_PSD1_97", "D_PSD1_98", "D_PSD1_99", "D_PSD1_100"],
      ["D_PSD1_34", "D_PSD1_35", "D_PSD1_36", "D_PSD1_37", "D_PSD1_38", "D_PSD1_39", "D_PSD1_40"]],
  };
  // PIXI's filter quad covers the output frame. Map its four vertices to the
  // room and portrait once, keeping those transforms out of the fragment budget.
  var vertex = [
    "precision highp float;",
    "attribute vec2 aVertexPosition;",
    "uniform mat3 projectionMatrix;",
    "uniform vec4 inputSize, outputFrame, uViewToScene;",
    "varying vec2 vTextureCoord, vPixel, vRoomUV, vRoomSize, vTexel;",
    "void main(void) {",
    "  vec2 extent = max(outputFrame.zw, vec2(0.0));",
    "  vPixel = outputFrame.xy + aVertexPosition * extent;",
    "  gl_Position = vec4((projectionMatrix * vec3(vPixel, 1.0)).xy, 0.0, 1.0);",
    "  vTexel = inputSize.zw;",
    "  vTextureCoord = aVertexPosition * (extent * vTexel);",
    "  vRoomUV = aVertexPosition * uViewToScene.xy + uViewToScene.zw;",
    "  vRoomSize = extent / max(uViewToScene.xy, vec2(.001));",
    "}",
  ].join("\n");
  var fragment = [
    "precision highp float;",
    "varying vec2 vTextureCoord, vPixel, vRoomUV, vRoomSize, vTexel;",
    "uniform sampler2D uSampler;",
    "uniform vec3 uAmbient, uKey, uFill, uBounce;",
    "uniform vec4 uKeyPosition, uFillPosition, uBouncePosition;",
    "uniform vec2 uHeadAxis;",
    "uniform vec4 uBust, uDoll;",
    "uniform vec3 uRim;",
    "uniform float uStrength;",
    "uniform vec4 uFocusEllipse, inputClamp;",
    "uniform float uLensRadius, uFocusPlane;",
    "uniform vec4 uHandA, uHandB;",
    "vec4 lensTap(vec2 delta) {",
    "  return texture2D(uSampler, clamp(vTextureCoord + delta, inputClamp.xy, inputClamp.zw));",
    "}",
    "vec4 lensPair(vec2 offset) { return lensTap(offset) + lensTap(-offset); }",
    // Smooth surface directions for the painted volumes. Outside an ellipse
    // the normal remains grazing, so the silhouette never becomes a hard band.
    "vec3 curvedNormal(vec2 p) {",
    "  return normalize(vec3(p, max(.28, 1.0 - .62 * dot(p,p))));",
    "}",
    "vec3 portraitNormal(vec2 pixel) {",
    "  vec2 delta = pixel - uFocusEllipse.xy;",
    "  vec2 down = vec2(-uHeadAxis.y, uHeadAxis.x);",
    "  vec2 headUV = vec2(dot(delta, uHeadAxis), dot(delta, down)) / uFocusEllipse.zw;",
    "  vec3 head = curvedNormal((headUV + vec2(0., .43)) / vec2(1.24, 1.48));",
    "  head.xy = head.x * uHeadAxis + head.y * down;",
    "  vec3 bust = curvedNormal((pixel - uBust.xy) / uBust.zw);",
    "  float headWeight = 1.0 - smoothstep(.52, 1.22, headUV.y);",
    "  vec3 normal = normalize(mix(bust, head, headWeight));",
    // Shanghai has a separate moving silhouette to the right of Alice.
    "  if (uDoll.z > 0.0) {",
    "    vec2 doll = (pixel - uDoll.xy) / uDoll.zw;",
    "    float mask = (1.0 - smoothstep(1.05, 1.75, length(doll)))",
    "               * smoothstep(.92, 1.48, length(headUV));",
    "    normal = normalize(mix(normal, curvedNormal(doll), mask));",
    "  }",
    "  return normal;",
    "}",
    // XY distance is measured on the painting (in equal units on both axes).
    // Radius controls reach, while the surface facing controls which cheek or
    // fold can receive the same source even at nearly the same room position.
    "float roomLight(vec4 lamp, vec2 uv, vec3 normal) {",
    "  vec2 offset = (lamp.xy - uv) * vec2(1.77778, 1.);",
    "  float radius2 = lamp.z * lamp.z;",
    "  float falloff = radius2 / (radius2 + dot(offset, offset));",
    "  float facing = dot(normal, normalize(vec3(offset, lamp.w)));",
    "  return falloff * smoothstep(-.18, .94, facing);",
    "}",
    "void main(void) {",
    "  vec4 source = texture2D(uSampler, vTextureCoord);",
    "  float alpha = source.a;",
    "  if (alpha == 0.0 || (uStrength == 0.0 && uLensRadius == 0.0)) {",
    "    gl_FragColor = source;",
    "    return;",
    "  }",
    "  vec2 pixel = vPixel;",
    "  vec2 faceUV = (pixel - uFocusEllipse.xy) / uFocusEllipse.zw;",
    "  float distanceFromFace = length(faceUV);",
    // A layered depth approximation on the 2D rig. The body falls gently away
    // from subject focus; near focus follows the actual hands and the lower sleeves.
    "  if (uLensRadius > 0.0) {",
    "    float defocus = smoothstep(1.15, 2.15, distanceFromFace);",
    "    if (uFocusPlane != 0.0) {",
    "      float a = length((pixel - uHandA.xy) / uHandA.zw);",
    "      float b = length((pixel - uHandB.xy) / uHandB.zw);",
    "      float hands = 1.0 - smoothstep(0.92, 1.82, min(a, b));",
    "      float sleeves = 0.68 * smoothstep(1.45, 3.30, faceUV.y);",
    "      float front = max(hands, sleeves) * smoothstep(0.62, 1.15, distanceFromFace);",
    "      defocus = uFocusPlane < 0.0 ? 2.35 * (1.0 - front) : 3.05 + 0.95 * front;",
    "    }",
    "    float radius = min(6.0, uLensRadius * defocus);",
    "    if (radius > 0.08) {",
    "      vec2 r = radius * vTexel;",
    // Symmetric pairs distributed over the aperture disk keep the blur centered.
    // Only the wider manual defocus needs the interleaved second set of samples.
    // Average premultiplied colors so pale fringes do not pull in black.
    "      vec4 sum = source;",
    "      sum += lensPair(r * vec2(0.337, 0.000));",
    "      sum += lensPair(r * vec2(0.192, 0.493));",
    "      sum += lensPair(r * vec2(-0.493, 0.451));",
    "      sum += lensPair(r * vec2(-0.702, -0.347));",
    "      sum += lensPair(r * vec2(0.077, -0.880));",
    "      sum += lensPair(r * vec2(0.934, -0.272));",
    "      float weight = 13.0;",
    "      if (uFocusPlane != 0.0 && radius > 1.8) {",
    "        vec4 wide = lensPair(r * vec2(0.209, 0.134));",
    "        wide += lensPair(r * vec2(-0.095, 0.468));",
    "        wide += lensPair(r * vec2(-0.619, 0.107));",
    "        wide += lensPair(r * vec2(-0.386, -0.642));",
    "        wide += lensPair(r * vec2(0.522, -0.675));",
    "        wide += lensPair(r * vec2(0.907, 0.268));",
    "        float blend = smoothstep(1.8, 2.3, radius);",
    "        sum += wide * blend;",
    "        weight += 12.0 * blend;",
    "      }",
    "      source = sum / weight;",
    "    }",
    "  }",
    // Alpha stays at the center texel even where the aperture softens colors.
    "  vec3 base = source.rgb / max(source.a, 0.0001);",
    "  if (uStrength == 0.0) {",
    "    gl_FragColor = vec4(base * alpha, alpha);",
    "    return;",
    "  }",
    "  vec2 uv = vRoomUV;",
    "  vec3 normal = portraitNormal(pixel);",
    "  float key = roomLight(uKeyPosition, uv, normal);",
    "  float fill = roomLight(uFillPosition, uv, normal);",
    "  float bounce = roomLight(uBouncePosition, uv, normal);",
    "  vec3 illumination = uAmbient + uKey * key + uFill * fill + uBounce * bounce;",
    // Retain detail in white fabric and keep the brightest part of the face
    // readable, while allowing the two sides of the face to take different light.
    "  float face = 1.0 - smoothstep(.30, .92, distanceFromFace);",
    "  illumination = mix(illumination, vec3(1.), .12 * face);",
    "  vec3 linear = base * base;",
    "  vec3 extra = linear * max(illumination - 1.0, vec3(0.0));",
    "  vec3 lit = linear * min(illumination, vec3(1.0))",
    "           + (1.0 - linear) * extra / (1.0 + extra);",
    // Meter the painted portrait slightly below the room, retaining its rim highlights.
    "  lit *= .89;",
    "  vec2 toKey = uKeyPosition.xy - uv;",
    "  vec2 roomSize = vRoomSize;",
    "  vec2 direction = toKey * roomSize;",
    "  float width = clamp(min(roomSize.x, roomSize.y) * 0.008, 1.4, 4.5);",
    "  vec2 stepUV = direction / max(length(direction), 1.0) * width * vTexel;",
    "  float edge = max(0.0, alpha - lensTap(stepUV).a);",
    "  if (edge > 0.01) {",
    "    float lip = max(0.0, alpha - lensTap(stepUV * 0.42).a);",
    "    float rimReach = uKeyPosition.z / (uKeyPosition.z + length(toKey * vec2(1.77778, 1.)));",
    "    float reflection = (0.30 * edge + 0.70 * lip) * rimReach;",
    "    lit += uRim * reflection * (0.24 + 0.76 * base) * (1.0 - clamp(lit, 0.0, 1.0));",
    "  }",
    "  vec3 color = sqrt(clamp(mix(linear, lit, uStrength), 0.0, 1.0));",
    "  gl_FragColor = vec4(color * alpha, alpha);",
    "}",
  ].join("\n");

  window.CompanionLighting = {
    create: function (app, widget) {
      var sceneLight = widget.querySelector(".vn-scene-light");
      var filter = new window.PIXI.Filter(vertex, fragment, {
        uAmbient: scenes.alice.ambient.slice(),
        uKey: scenes.alice.key.color.slice(),
        uFill: scenes.alice.fill.color.slice(),
        uBounce: scenes.alice.bounce.color.slice(),
        uKeyPosition: scenes.alice.key.position.slice(),
        uFillPosition: scenes.alice.fill.position.slice(),
        uBouncePosition: scenes.alice.bounce.position.slice(),
        uHeadAxis: [1, 0],
        uBust: [0, 0, 1, 1],
        uDoll: [0, 0, 0, 1],
        uRim: scenes.alice.rim.slice(),
        uStrength: 0.75,
        uViewToScene: [1, 1, 0, 0],
        uFocusEllipse: [0, 0, 1, 1],
        uLensRadius: 0,
        uFocusPlane: 0,
        uHandA: [-10000, -10000, 1, 1],
        uHandB: [-10000, -10000, 1, 1],
      });
      filter.padding = 0;
      // Bound the extra render pass to the visible close-up, not the full rig.
      app.stage.filterArea = app.renderer.screen;
      app.stage.filters = [filter];
      var subject = null, eyesAndMouth = [], handMeshes = [], shoulders = [], dollHead = -1, bounds = {};
      var points = [new window.PIXI.Point(), new window.PIXI.Point(), new window.PIXI.Point()];
      function trackSubject(model, character) {
        subject = null;
        filter.uniforms.uDoll[2] = 0;
        filter.uniforms.uLensRadius = 0;
        if (!model) return;
        var meshes = window.CompanionReactions.faceMeshes[character];
        if (!meshes) return;
        eyesAndMouth = meshes.map(function (name) { return model.internalModel.getDrawableIndex(name); });
        if (eyesAndMouth.every(function (index) { return index >= 0; })) {
          subject = model;
          shoulders = scenes[character].shoulders.map(function (name) { return model.internalModel.getDrawableIndex(name); });
          dollHead = character === "alice" ? model.internalModel.getDrawableIndex("DollHead") : -1;
          handMeshes = (hands[character] || [[], []]).map(function (names) {
            return names.map(function (name) { return model.internalModel.getDrawableIndex(name); })
              .filter(function (index) { return index >= 0; });
          });
        }
      }
      function project(point, x, y) {
        point.set(x, y);
        subject.internalModel.localTransform.apply(point, point);
        subject.worldTransform.apply(point, point);
      }
      function meshCenter(index, point) {
        subject.internalModel.getDrawableBounds(index, bounds);
        project(point, bounds.x + bounds.width / 2, bounds.y + bounds.height / 2);
      }
      function trackSurfaces(focus, separation) {
        var torso = filter.uniforms.uBust;
        torso[0] = focus[0]; torso[1] = focus[1] + 2.9 * separation;
        torso[2] = 2.1 * separation; torso[3] = 2.35 * separation;
        if (shoulders[0] >= 0 && shoulders[1] >= 0) {
          meshCenter(shoulders[0], points[0]);
          meshCenter(shoulders[1], points[1]);
          torso[0] = (points[0].x + points[1].x) / 2;
          torso[1] = (points[0].y + points[1].y) / 2 + separation;
          torso[2] = Math.max(1.65 * separation, .97 * Math.abs(points[1].x - points[0].x));
        }
        if (dollHead >= 0) {
          var doll = filter.uniforms.uDoll;
          if (subject.internalModel.coreModel.getDrawableOpacity(dollHead) < .02) {
            doll[2] = 0;
            return;
          }
          subject.internalModel.getDrawableBounds(dollHead, bounds);
          project(points[0], bounds.x, bounds.y);
          project(points[1], bounds.x + bounds.width, bounds.y + bounds.height);
          doll[0] = (points[0].x + points[1].x) / 2;
          doll[1] = points[0].y + (points[1].y - points[0].y) * .72;
          doll[2] = Math.max(1, Math.abs(points[1].x - points[0].x) * .70);
          doll[3] = Math.max(1, Math.abs(points[1].y - points[0].y));
        }
      }
      function trackHand(indices, ellipse, faceWidth) {
        var internal = subject.internalModel, opacitySum = 0;
        var cx = 0, cy = 0, rx = 0, ry = 0;
        for (var i = 0; i < indices.length; i++) {
          var alpha = internal.coreModel.getDrawableOpacity(indices[i]);
          if (alpha < .02) continue;
          internal.getDrawableBounds(indices[i], bounds);
          project(points[0], bounds.x, bounds.y);
          project(points[1], bounds.x + bounds.width, bounds.y + bounds.height);
          cx += alpha * (points[0].x + points[1].x) / 2;
          cy += alpha * (points[0].y + points[1].y) / 2;
          rx += alpha * Math.abs(points[1].x - points[0].x) * .64;
          ry += alpha * Math.abs(points[1].y - points[0].y) * .70;
          opacitySum += alpha;
        }
        ellipse[0] = opacitySum ? cx / opacitySum : -10000;
        ellipse[1] = opacitySum ? cy / opacitySum : -10000;
        ellipse[2] = Math.max(faceWidth * .30, opacitySum ? rx / opacitySum : 1);
        ellipse[3] = Math.max(faceWidth * .34, opacitySum ? ry / opacitySum : 1);
      }
      // Track the deformed meshes after Cubism has applied its current pose.
      filter.apply = function (manager, input, output, clearMode) {
        if (subject && (filter.uniforms.uLensRadius > 0 || filter.uniforms.uStrength > 0)) {
          for (var i = 0; i < points.length; i++) meshCenter(eyesAndMouth[i], points[i]);
          var left = points[0], right = points[1], mouth = points[2];
          var eyeX = (left.x + right.x) / 2, eyeY = (left.y + right.y) / 2;
          var separation = Math.max(4, Math.hypot(right.x - left.x, right.y - left.y));
          var focus = filter.uniforms.uFocusEllipse;
          focus[0] = eyeX + (mouth.x - eyeX) * .28;
          focus[1] = eyeY + (mouth.y - eyeY) * .36;
          focus[2] = separation * 1.13;
          focus[3] = Math.max(separation * 1.12, Math.abs(mouth.y - eyeY) * 1.25);
          if (filter.uniforms.uStrength > 0) {
            // Keep the horizontal axis pointing to screen right on all three rigs.
            var sign = right.x >= left.x ? 1 : -1;
            var axis = filter.uniforms.uHeadAxis;
            axis[0] = sign * (right.x - left.x) / separation;
            axis[1] = sign * (right.y - left.y) / separation;
            trackSurfaces(focus, separation);
          }
          if (filter.uniforms.uFocusPlane !== 0 && filter.uniforms.uLensRadius > 0) {
            trackHand(handMeshes[0], filter.uniforms.uHandA, focus[2]);
            trackHand(handMeshes[1], filter.uniforms.uHandB, focus[2]);
          }
        }
        manager.applyFilter(this, input, output, clearMode);
      };
      function setAperture(opening) {
        // Radius in screen CSS pixels, independent of the backing store's DPR.
        var maxRadius = Math.min(1.55, Math.max(.8, app.screen.height / 325));
        filter.uniforms.uLensRadius = subject ? opening * maxRadius : 0;
      }
      function updateView() {
        filter.resolution = app.renderer.resolution;
        if (sceneLight.offsetWidth && sceneLight.offsetHeight) {
          var mapping = filter.uniforms.uViewToScene;
          mapping[0] = app.screen.width / sceneLight.offsetWidth;
          mapping[1] = app.screen.height / sceneLight.offsetHeight;
          mapping[2] = -sceneLight.offsetLeft / sceneLight.offsetWidth;
          mapping[3] = -sceneLight.offsetTop / sceneLight.offsetHeight;
        }
      }
      function sync() {
        updateView();
        var scene = scenes[widget.dataset.vnCharacter] || scenes.alice;
        var plane = widget.dataset.lensFocusMode === "manual" && widget.dataset.lensFocusPlane;
        filter.uniforms.uFocusPlane = plane === "near" ? -1 : plane === "far" ? 1 : 0;
        var night = widget.dataset.sceneTime === "night";
        var weather = widget.dataset.sceneWeather;
        var overcast = { cloud: .32, rain: .65, storm: 1, snow: .5 }[weather] || 0;
        var amount = Number(widget.dataset.sceneLightStrength);
        // Keep the same render target when disabled so edge antialiasing stays
        // identical; zero strength is an exact color pass-through.
        filter.uniforms.uStrength =
          widget.dataset.sceneLighting === "false"
            ? 0
            : Number.isFinite(amount)
              ? Math.max(0, Math.min(100, amount)) / 100
              : 0.75;
        filter.uniforms.uAmbient = scene.ambient.map(function (value, i) {
          var sky = 1 + overcast * [-.13, -.06, .06][i];
          return value * sky * (night ? [.79, .84, .92][i] : 1);
        });
        var skyLoss = 1 - (night ? .63 : 1) * (1 - .42 * overcast);
        function tint(light) {
          return light.color.map(function (value) { return value * (1 - light.sky * skyLoss); });
        }
        filter.uniforms.uKey = tint(scene.key);
        filter.uniforms.uFill = tint(scene.fill);
        filter.uniforms.uBounce = tint(scene.bounce);
        filter.uniforms.uRim = scene.rim.map(function (value) { return value * (1 - scene.key.sky * skyLoss); });
        filter.uniforms.uKeyPosition = scene.key.position;
        filter.uniforms.uFillPosition = scene.fill.position;
        filter.uniforms.uBouncePosition = scene.bounce.position;
      }
      sync.updateView = updateView;
      sync.trackSubject = trackSubject;
      sync.setAperture = setAperture;
      return sync;
    },
  };
})();
