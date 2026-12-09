/* The Playground page's Live2D stage: loads and frames the chosen character,
   follows the pointer, and lays the workspace out for the viewport. Only the
   dedicated /playground/ page loads it; other pages carry the radio dock. */
(function () {
  if (document.body.dataset.playgroundStandalone !== "true") return;
  var icon = window.SiteAssets.icon;
  var PIXI_URL =
    "https://cdn.jsdelivr.net/npm/pixi.js@6.5.10/dist/browser/pixi.min.js";
  var CUBISM_CORE_URL =
    "https://cubism.live2d.com/sdk-web/cubismcore/live2dcubismcore.min.js";
  var LIVE2D_DISPLAY_URL =
    "https://cdn.jsdelivr.net/npm/pixi-live2d-display@0.4.0/dist/cubism4.min.js";
  var DEFAULT_EXPRESSION_MOTION_IDS = [
    "01",
    "02",
    "03",
    "04",
    "05",
    "06",
    "07",
    "08",
  ];
  var CHARACTER_INTERACTIONS = {
    alice: [
      {
        text: "数は多いに越した事は無い。大は小を兼ねるのよ！",
        source: "東方緋想天",
        poseId: "5",
        expressionMotionId: "02",
        effect: "surprise",
        moods: ["confident", "cheerful"],
      },
      {
        text: "そろそろ、究極の人形が完成しそうよ。",
        source: "東方非想天則",
        poseId: "4",
        expressionMotionId: "07",
        effect: "sparkle",
        moods: ["reflective", "confident", "mysterious"],
      },
      {
        text: "人形が気になるの？ ふふっ、触ってみる？",
        source: "東方LostWord",
        poseId: "5",
        expressionMotionId: "02",
        effect: "music",
        moods: ["cheerful", "curious"],
      },
      {
        text: "少し部屋の片付けでもしたらどう？ 地震が来たら埋もれても知らないわよ？",
        source: "東方緋想天",
        poseId: "3",
        expressionMotionId: "03",
        effect: "sigh",
        moods: ["cautious", "irritable"],
      },
      {
        text: "何体まで同時に操っても大丈夫かしら？",
        source: "東方緋想天",
        poseId: "4",
        expressionMotionId: "01",
        effect: "question",
        moods: ["curious", "reflective"],
      },
      {
        text: "人形の巨大化！ インパクトはありそうだから検討してみるかなぁ。",
        source: "東方緋想天",
        poseId: "5",
        expressionMotionId: "07",
        effect: "idea",
        moods: ["cheerful", "curious"],
      },
    ],
    marisa: [
      {
        text: "イメージトレーニングは百戦百一勝！",
        source: "東方緋想天",
        poseId: "4",
        expressionMotionId: "07",
        effect: "music",
        moods: ["confident", "cheerful"],
      },
      {
        text: "今年は森にも陽の光が差して暑いな。",
        source: "東方非想天則",
        poseId: "5",
        expressionMotionId: "04",
        effect: "sweat",
        moods: ["irritable", "quiet"],
        weatherPhases: ["clear", "heat"],
      },
      {
        text: "帰ったぜー。疲れたー。寝るー。おやすみー。",
        source: "東方LostWord",
        poseId: "3",
        expressionMotionId: "08",
        effect: "sigh",
        moods: ["sleepy", "quiet"],
      },
      {
        text: "じゃあな。神社が壊れて元気がないんじゃないか？",
        source: "東方緋想天",
        poseId: "2",
        expressionMotionId: "02",
        effect: "none",
        moods: ["mischievous", "confident"],
      },
      {
        text: "人形の首を沢山吊そうぜ。そうしたら晴れるに違いない。",
        source: "東方緋想天",
        poseId: "4",
        expressionMotionId: "07",
        effect: "music",
        moods: ["mischievous", "cheerful", "mysterious"],
        weatherPhases: ["cloud", "rain", "storm"],
      },
      {
        text: "耐水性に優れた本もあるんだな。それなら風呂の中でも読めそうだぜ。",
        source: "東方緋想天",
        poseId: "5",
        expressionMotionId: "06",
        effect: "surprise",
        moods: ["curious", "mischievous"],
        weatherPhases: ["rain", "storm"],
      },
    ],
    patchouli: [
      {
        text: "どんな天気でも家の中に居れば関係ないけどね。",
        source: "東方緋想天",
        poseId: "4",
        expressionMotionId: "01",
        effect: "none",
        moods: ["quiet", "detached"],
      },
      {
        text: "魔法の本質は万物の根源を調べること。",
        source: "東方非想天則",
        poseId: "3",
        expressionMotionId: "01",
        effect: "none",
        moods: ["curious", "reflective", "mysterious"],
      },
      {
        text: "また一つ、新たな知識を吸収することができたわ。",
        source: "東方LostWord",
        poseId: "2",
        expressionMotionId: "02",
        effect: "idea",
        moods: ["cheerful", "quiet"],
      },
      {
        text: "最近、また鼠の被害が増えているわ。",
        source: "東方非想天則",
        poseId: "2",
        expressionMotionId: "05",
        effect: "anger",
        moods: ["irritable", "cautious"],
      },
      {
        text: "人形を操っているのは魔法の糸だろうけど、沢山操るのは普通に器用よね。",
        source: "東方非想天則",
        poseId: "3",
        expressionMotionId: "01",
        effect: "none",
        moods: ["curious", "reflective"],
      },
      {
        text: "雲一つ無い快晴は、時として生物に害を為す。日光は避けられない有害な物の一つね。",
        source: "東方緋想天",
        poseId: "2",
        expressionMotionId: "03",
        effect: "none",
        moods: ["cautious", "reflective"],
        weatherPhases: ["clear", "heat"],
      },
    ],
  };
  var companionWidget = null;
  var stageObserver = null,
    stageFrame = 0;
  var stageInView = !("IntersectionObserver" in window);
  var stageNearView = true;
  var resizeTimer = 0;
  var focusFrame = 0;
  var lastPointerPosition = null;
  var application = null;
  var syncModelLighting = null;
  var sceneCamera = null;
  var pendingDirection = null;
  var currentModel = null;
  var currentCharacterId = "";
  var currentPoseId = "1";
  var modelLoadGeneration = 0;
  var performanceController = null;
  var partOpacityModel = null;
  var partOpacityHandler = null;
  var poseParameterHandler = null;
  var poseParameterValues = {};
  var partOpacityActiveState = null;
  var partOpacityStateCache = {};
  var partOpacityRequestGeneration = 0;
  var interactionMotionManager = null;
  var interactionMotionFinishHandler = null;
  var interactionMotionGeneration = 0;
  var interactionMotionPending = false;
  var requestedPoseId = "1";
  var companionGameActive = false;
  function prefersReducedMotion() {
    return Boolean(
      window.matchMedia &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches
    );
  }

  var theme = window.SiteCharacterTheme;
  // Minimize (site/window-chrome.js) folds the Playground into the taskbar:
  // it then rests like a hidden tab.
  function minimized() {
    return document.documentElement.classList.contains("is-window-minimized");
  }
  function getCharacter(characterId) {
    return theme.get(characterId);
  }
  function getSelectedCharacterId() {
    return theme.selected();
  }

  function placeCompanion(widget) {
    var host = document.querySelector(".playground-host");
    if (widget.parentNode !== host) host.appendChild(widget);
  }
  // Part of the layout pass (applyResponsiveSize), so the available height
  // never runs ahead of the sizes it goes with.
  function fitToViewport(widget) {
    widget.style.left = widget.style.top = "0px";
    widget.style.right = widget.style.bottom = "auto";
    widget.style.maxHeight = "none";
    widget.style.setProperty("--vn-available-height", innerHeight + "px");
  }

  function windowControl(iconName, label) {
    return icon(iconName) + "<span>" + label + "</span>";
  }

  function toggleFullscreen() {
    var action = document.fullscreenElement
      ? document.exitFullscreen()
      : document.documentElement.requestFullscreen();
    if (action && action.catch)
      action.catch(function () {
        /* The viewport layout remains usable if the browser declines. */
      });
  }

  function ensureCompanionShell(widget) {
    var content = widget.querySelector("[data-companion-content]");
    if (content) return content;
    widget.classList.add("classic-companion");
    widget.setAttribute("role", "region");
    widget.setAttribute("aria-labelledby", "companion-title");
    widget.innerHTML = [
      '<div class="playground-surface">',
      '<div class="companion-titlebar" data-companion-titlebar lang="ja">',
      '<h1 id="companion-title" class="companion-title"><span data-companion-name lang="en">Playground</span></h1>',
      '<div class="companion-controls" role="group" aria-label="ウィンドウ操作">',
      '<a class="companion-page-link" data-full-navigation data-playground-home title="ホームへ戻る"></a>',
      '<button type="button" data-companion-maximize aria-pressed="false"></button>',
      // Minimize folds the page into the taskbar (site/window-chrome.js).
      '<button type="button" class="classic-caption-button" data-window-minimize aria-label="最小化" title="最小化"><svg viewBox="0 0 10 9" width="10" height="9" aria-hidden="true" shape-rendering="crispEdges"><path d="M2 7h6v1h-6zM2 8h6v1h-6z"/></svg></button>',
      "</div></div>",
      '<div id="companion-content" data-companion-content>',
      '<div class="companion-stage" data-companion-stage><div class="vn-room" aria-hidden="true"><div class="vn-room-aperture"></div></div><span class="companion-load-status" role="status">少女祈祷中…</span></div>',
      '<div class="companion-conversation" data-companion-conversation><p class="companion-prompt">……</p></div>',
      '<div class="companion-footer" data-companion-footer></div>',
      "</div></div>",
    ].join("");
    widget.addEventListener("pointerdown", interruptIdle, { passive: true, capture: true });
    widget.addEventListener("keydown", interruptIdle, true);
    var home = widget.querySelector("[data-playground-home]");
    home.href = window.SiteAssets.url("/");
    home.innerHTML = windowControl("home", "ホーム");
    var fullscreen = widget.querySelector("[data-companion-maximize]");
    fullscreen.hidden = !document.fullscreenEnabled;
    fullscreen.addEventListener("click", toggleFullscreen);
    document.addEventListener("fullscreenchange", applyResponsiveSize);
    return widget.querySelector("[data-companion-content]");
  }

  function ensureInteractionUI(widget) {
    return window.SiteCompanion.mount(widget, {
      originals: CHARACTER_INTERACTIONS,
      perform: animateInteraction,
      restScene: function () {
        stopLipSync();
        animateInteraction({ expressionMotionId: "01", poseId: "1", effect: "none" });
        focusModelAtRest(false);
      },
      stopSpeaking: stopLipSync,
      speak: function (glyph, interval, phones) {
        if (
          performanceController &&
          currentCharacterId === getSelectedCharacterId()
        )
          performanceController.speak(glyph, interval, phones);
      },
      select: selectCharacter,
      lighting: function () {
        if (syncModelLighting) syncModelLighting();
      },
      retry: function () {
        window.SiteCompanion.setReady("loading");
        window.__sitePixiLibraryPromise = null;
        window.__siteCubismCoreLibraryPromise = null;
        window.__siteLive2DDisplayLibraryPromise = null;
        initLive2D();
      },
    });
  }

  function ensureWidget() {
    if (!document.body) return null;

    var widget = document.getElementById("live2d-widget") || companionWidget;
    if (!widget) {
      widget = document.createElement("div");
      widget.id = "live2d-widget";
      widget.className = "live2d-widget-container";
      document.body.appendChild(widget);
    }
    companionWidget = widget;
    placeCompanion(widget);
    widget.removeAttribute("aria-hidden");
    ensureCompanionShell(widget);
    var stage = widget.querySelector("[data-companion-stage]");

    var canvas = document.getElementById("live2dcanvas");
    if (!canvas) {
      canvas = document.createElement("canvas");
      canvas.id = "live2dcanvas";
      stage.appendChild(canvas);
    } else if (canvas.parentNode !== stage) {
      stage.appendChild(canvas);
    }
    canvas.setAttribute("aria-hidden", "true");

    var interaction = ensureInteractionUI(widget);
    return {
      widget: widget,
      canvas: canvas,
      trigger: interaction.trigger,
      dialogue: interaction.dialogue,
    };
  }

  function fitCurrentModel() {
    if (!application || !currentModel) return;
    var display = application.renderer.screen;
    var stage = companionWidget.querySelector("[data-companion-stage]");
    var light = stage.querySelector(".vn-scene-light");
    var guide = companionWidget.querySelector(".vn-actor-area");
    if (!guide || !guide.clientWidth || !guide.clientHeight || !light.offsetHeight) return;
    // The guide and stage resize together, one frame before PIXI on rotation.
    var below = guide.clientHeight < stage.clientHeight;
    var cheekRoom = guide.clientWidth - stage.clientWidth / 2;
    var cameras = {
      alice: { crop: .46, top: .13, eyes: .46, verticalFit: 1.48 },
      marisa: { crop: .48, top: .09, eyes: .56, verticalFit: 1.38 },
      patchouli: { crop: .46, top: .13, eyes: .46, verticalFit: 1.48 },
    };
    var camera = cameras[currentCharacterId] || cameras.alice;
    var centerX = display.width / 2;
    // Bottom menus need extra headroom for Marisa's hat. At the side, reserve
    // 17.5% of the shot height for a turning cheek on the reply side.
    var verticalFit = camera.verticalFit;
    var limit = below ? guide.clientHeight * verticalFit : cheekRoom / .175;
    var shotHeight = Math.min(light.offsetHeight, limit);
    var modelHeight = Math.max(1, currentModel.height / currentModel.scale.y);
    var scale = shotHeight / (modelHeight * camera.crop);
    currentModel.anchor.set(0.5, 0);
    var top = light.offsetTop - modelHeight * scale * camera.top;
    var eyeLine = light.offsetTop + shotHeight * camera.eyes;
    sceneCamera.frame(currentModel, currentCharacterId, centerX, top, scale, eyeLine);
    if (syncModelLighting) syncModelLighting.updateView();
    if (performanceController) performanceController.refreshReaction();
  }

  function applyPointerFocus() {
    focusFrame = 0;
    if (
      !application ||
      !currentModel ||
      companionGameActive ||
      prefersReducedMotion()
    )
      return;
    var elements = ensureWidget();
    if (!elements || !lastPointerPosition) return;
    // Preserve page-wide SDK following. Only the dialogue rectangle is excluded.
    var dialogue = elements.widget.querySelector(
      "[data-companion-conversation]"
    );
    var blocked = dialogue.getBoundingClientRect();
    var pointer = lastPointerPosition;
    if (
      blocked.width &&
      blocked.height &&
      pointer.x >= blocked.left &&
      pointer.x <= blocked.right &&
      pointer.y >= blocked.top &&
      pointer.y <= blocked.bottom
    ) {
      focusModelAtRest(false);
      return;
    }
    var rect = elements.canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    currentModel.focus(
      ((pointer.x - rect.left) / rect.width) *
        application.renderer.screen.width,
      ((pointer.y - rect.top) / rect.height) *
        application.renderer.screen.height
    );
  }

  function schedulePointerFocus() {
    if (focusFrame || prefersReducedMotion()) return;
    focusFrame = requestAnimationFrame(applyPointerFocus);
  }

  function focusModelAtRest(instant) {
    if (currentModel)
      currentModel.internalModel.focusController.focus(0, 0, Boolean(instant));
  }

  function interruptIdle() {
    if (performanceController && performanceController.interruptIdle) performanceController.interruptIdle();
  }

  // The WebGL ticker only runs while someone can see the stage: scrolled out of
  // view, hidden or replaced by the arcade, the model holds its pose.
  // Far off-screen counts only after the model has loaded and drawn once, and
  // the margin lets the pose resume before the stage scrolls back into view.
  function syncRenderLoop() {
    if (!application) return;
    var suspended = companionGameActive || document.hidden || minimized();
    var parked = !stageNearView && currentModel && companionWidget &&
      !companionWidget.classList.contains("is-loading");
    if (suspended || parked) {
      interruptIdle();
      if (!suspended && application.ticker.started) application.render();
      application.stop();
    } else application.start();
  }

  function syncCameraActivity() {
    syncRenderLoop();
    if (!sceneCamera || !companionWidget) return;
    var amount = Number(companionWidget.dataset.sceneLightStrength || 75) / 100;
    var optics = Boolean(currentModel && currentModel.visible && stageInView &&
      !document.hidden && !minimized() && !companionGameActive &&
      companionWidget.dataset.sceneLighting !== "false" && amount > 0 &&
      !companionWidget.matches(".is-loading, .has-live2d-error, .has-vn-panel"));
    var active = optics && !prefersReducedMotion();
    sceneCamera.setActive(active, amount, optics);
  }

  function canIdle() {
    return stageInView && !document.hidden && !minimized() && !companionGameActive &&
      currentModel.visible && companionWidget.dataset.dialogueState !== "typing" &&
      !companionWidget.matches(".is-loading, .has-live2d-error, .has-vn-panel, .is-dragging, .is-resizing");
  }

  function releasePointerFocus() {
    lastPointerPosition = null;
    focusModelAtRest(false);
  }

  function bindFocusEvents() {
    if (window.__siteLive2DFocusBound) return;
    window.__siteLive2DFocusBound = true;
    window.addEventListener(
      "pointermove",
      function (event) {
        if (event.pointerType === "touch") return;
        interruptIdle();
        lastPointerPosition = { x: event.clientX, y: event.clientY };
        schedulePointerFocus();
      },
      { passive: true }
    );
    document.documentElement.addEventListener("mouseleave", releasePointerFocus);
    window.addEventListener("blur", releasePointerFocus);
    window.addEventListener("scroll", schedulePointerFocus, {
      passive: true,
      capture: true,
    });
    window
      .matchMedia("(prefers-reduced-motion: reduce)")
      .addEventListener("change", function () {
        interruptIdle();
        lastPointerPosition = null;
        focusModelAtRest(true);
      });
  }

  function syncStageRenderer() {
    stageFrame = 0;
    if (!companionWidget) return;
    if (!application) return;
    var stage = companionWidget.querySelector("[data-companion-stage]");
    var width = stage.clientWidth,
      height = stage.clientHeight;
    if (!width || !height) return;
    var resolution = Math.min(
      3,
      (window.devicePixelRatio || 1) *
        (Number(companionWidget.dataset.playgroundScale) || 1)
    );
    if (
      application.view.width !== Math.round(width * resolution) ||
      application.view.height !== Math.round(height * resolution) ||
      application.renderer.resolution !== resolution
    ) {
      application.renderer.resolution = resolution;
      application.renderer.resize(width, height);
      fitCurrentModel();
      schedulePointerFocus();
    }
  }

  function applyResponsiveSize() {
    var elements = ensureWidget();
    if (!elements) return false;
    var widget = elements.widget;
    var width = innerWidth, height = innerHeight;
    var layout;
    if (width >= 640 && height < 590) layout = "landscape";
    // A small landscape screen (e.g. 900x600) still fits the side rail beside the scene.
    else layout = width >= 840 && width >= height * 1.2 ? "wide" : "compact";
    // Choose the initial receiver state once so resizing preserves the reader's choice.
    if (!widget.dataset.playgroundLayout) {
      var receiver = widget.querySelector(".pg-radio");
      if (receiver) receiver.open = layout === "wide";
    }
    widget.dataset.playgroundLayout = layout;
    widget.classList.add("is-sized");
    // Huge desktop viewports add scene space rather than magnifying every control.
    var scale = Math.max(1, Math.min(1.4, width / 1600, height / 980));
    widget.dataset.playgroundScale = String(scale);
    widget.style.setProperty("--playground-scale", scale);
    // Reserve normal wrapped lines; branch commands have their own scene area.
    widget.style.setProperty("--vn-dialogue-height", Math.max(132, Math.min(158, height / scale - 508)) + "px");
    widget.style.setProperty("--vn-width", width + "px");
    widget.style.height = height + "px";
    var stage = widget.querySelector("[data-companion-stage]");
    var maximize = widget.querySelector("[data-companion-maximize]");
    var expanded = Boolean(document.fullscreenElement);
    var expandLabel = expanded ? "全画面を終了" : "全画面";
    if (maximize.textContent !== expandLabel) {
      maximize.setAttribute("aria-pressed", String(expanded));
      maximize.title = expandLabel;
      maximize.innerHTML = windowControl(expanded ? "exit-fullscreen" : "fullscreen", expandLabel);
    }
    if (!stageObserver) {
      stageObserver = new ResizeObserver(function () {
        if (!stageFrame) stageFrame = requestAnimationFrame(syncStageRenderer);
      });
      stageObserver.observe(stage);
      // The safe inset also changes at layout breakpoints with a fixed canvas.
      new ResizeObserver(fitCurrentModel).observe(widget.querySelector(".vn-actor-area"));
      if ("IntersectionObserver" in window) {
        new IntersectionObserver(function (entries) {
          stageInView = entries[entries.length - 1].isIntersecting;
          if (!stageInView) interruptIdle();
          syncCameraActivity();
        }).observe(stage);
        new IntersectionObserver(function (entries) {
          stageNearView = entries[entries.length - 1].isIntersecting;
          syncRenderLoop();
        }, { rootMargin: "50% 0px" }).observe(stage);
      }
      var main = widget.querySelector(".vn-main-view");
      stageObserver.observe(main);
      Array.prototype.forEach.call(main.children, function (child) {
        stageObserver.observe(child);
      });
    }
    elements.trigger.hidden = false;
    window.SiteCompanion.setVisible(!minimized());
    syncRenderLoop();
    syncCameraActivity();
    fitToViewport(widget);
    syncStageRenderer();
    return true;
  }

  function scheduleResponsiveSync() {
    if (resizeTimer) window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(function () {
      applyResponsiveSize();
      if (!application) initLive2D();
    }, 80);
  }

  function bindResponsiveEvents() {
    if (window.__siteLive2DResponsiveBound) return;
    window.__siteLive2DResponsiveBound = true;
    window.addEventListener("resize", scheduleResponsiveSync);
    window.addEventListener("orientationchange", scheduleResponsiveSync);
  }

  function loadScriptOnce(cacheKey, source, isReady) {
    if (isReady()) return Promise.resolve();
    if (window[cacheKey]) return window[cacheKey];

    window[cacheKey] = new Promise(function (resolve, reject) {
      var existing = document.querySelector('script[src="' + source + '"]');
      if (existing) existing.remove();

      var script = document.createElement("script");
      script.src = source;
      script.async = true;
      script.crossOrigin = "anonymous";
      var deadline = window.setTimeout(function () {
        script.remove();
        window[cacheKey] = null;
        reject(new Error("Library timeout"));
      }, 20000);
      script.onload = function () {
        clearTimeout(deadline);
        resolve();
      };
      script.onerror = function () {
        clearTimeout(deadline);
        script.remove();
        window[cacheKey] = null;
        reject(new Error("Library unavailable"));
      };
      document.head.appendChild(script);
    });

    return window[cacheKey];
  }

  function loadLibraries() {
    return loadScriptOnce("__sitePixiLibraryPromise", PIXI_URL, function () {
      return Boolean(window.PIXI && window.PIXI.Application);
    })
      .then(function () {
        return loadScriptOnce(
          "__siteCubismCoreLibraryPromise",
          CUBISM_CORE_URL,
          function () {
            return Boolean(window.Live2DCubismCore);
          }
        );
      })
      .then(function () {
        return loadScriptOnce(
          "__siteLive2DDisplayLibraryPromise",
          LIVE2D_DISPLAY_URL,
          function () {
            return Boolean(
              window.PIXI &&
                window.PIXI.live2d &&
                window.PIXI.live2d.Live2DModel
            );
          }
        );
      });
  }

  function ensureApplication() {
    if (application) return application;

    var elements = ensureWidget();
    var stage = elements.widget.querySelector("[data-companion-stage]");
    application = new window.PIXI.Application({
      view: elements.canvas,
      width: Math.max(1, stage.clientWidth),
      height: Math.max(1, stage.clientHeight),
      antialias: true,
      // CSS fits the view to the stage, including fractional sizes under zoom.
      autoDensity: false,
      backgroundAlpha: 0,
      resolution: Math.min(window.devicePixelRatio || 1, 2),
    });

    new MutationObserver(syncCameraActivity).observe(elements.widget, {
      attributes: true,
      attributeFilter: ["class", "data-scene-lighting", "data-scene-light-strength"]
    });
    window.matchMedia("(prefers-reduced-motion: reduce)").addEventListener("change", syncCameraActivity);
    syncModelLighting = window.CompanionLighting.create(
      application,
      elements.widget
    );
    syncModelLighting();
    sceneCamera = window.CompanionCamera.create(application, elements.widget.querySelector("[data-companion-stage]"), syncModelLighting);
    // Fit the first frame even when a branch opened before PIXI was ready.
    syncStageRenderer();

    return application;
  }

  function stopPerformance() {
    if (performanceController) performanceController.destroy();
    performanceController = null;
  }

  function isExpressionParameter(parameterId) {
    if (parameterId.indexOf("ParamEyeBall") === 0) return false;
    return (
      parameterId.indexOf("ParamEye") === 0 ||
      parameterId.indexOf("ParamBrow") === 0 ||
      parameterId.indexOf("ParamMouth") === 0 ||
      parameterId === "ParamCheek"
    );
  }

  function motionDefinitionForId(model, motionId) {
    var settings = model.internalModel.settings;
    var motions = (settings.motions && settings.motions[""]) || [];
    var pattern = new RegExp("_" + motionId + "\\.motion3\\.json$");

    for (var i = 0; i < motions.length; i += 1) {
      if (pattern.test(motions[i].File)) return motions[i];
    }
    return null;
  }

  function resolvedMotionUrl(model, motionDefinition) {
    var file = motionDefinition.File;
    if (/^https?:\/\//i.test(file)) return file;
    return model.internalModel.settings.resolveURL(file);
  }

  function loadExpressionState(model, motionId) {
    var definition = motionDefinitionForId(model, motionId);
    if (!definition) return Promise.reject(new Error("Expression not found"));

    return fetch(resolvedMotionUrl(model, definition), {
      credentials: "omit",
      mode: "cors",
    })
      .then(function (response) {
        if (!response.ok) throw new Error("Expression request failed");
        return response.json();
      })
      .then(function (motion) {
        var values = {};
        var curves = motion.Curves || [];
        for (var i = 0; i < curves.length; i += 1) {
          var curve = curves[i];
          if (
            curve.Target === "Parameter" &&
            isExpressionParameter(curve.Id) &&
            curve.Segments &&
            curve.Segments.length > 1
          ) {
            values[curve.Id] = Number(curve.Segments[1]);
          }
        }
        return values;
      });
  }

  function startPerformance(model, character) {
    var motionIds =
      character.expressionMotionIds || DEFAULT_EXPRESSION_MOTION_IDS;
    return Promise.all(
      motionIds.map(function (motionId) {
        // One unavailable face must not disable every other face and articulation.
        return loadExpressionState(model, motionId).catch(function () {
          return {};
        });
      })
    ).then(function (states) {
      if (model !== currentModel) return;
      var expressions = {};
      motionIds.forEach(function (id, index) {
        expressions[id] = states[index];
      });
      stopPerformance();
      performanceController = window.CompanionPerformance.create(
        model,
        character.id,
        companionWidget,
        expressions,
        {
          reducedMotion: prefersReducedMotion,
          renderer: application.renderer,
          canIdle: canIdle,
          releaseIdleGaze: releasePointerFocus,
        }
      );
    });
  }

  function stopLipSync() {
    if (performanceController) performanceController.stopSpeaking();
  }

  function stopPartOpacityGuard() {
    if (
      partOpacityModel &&
      partOpacityHandler &&
      partOpacityModel.internalModel &&
      typeof partOpacityModel.internalModel.off === "function"
    ) {
      partOpacityModel.internalModel.off(
        "beforeModelUpdate",
        partOpacityHandler
      );
      partOpacityModel.internalModel.off(
        "afterMotionUpdate",
        poseParameterHandler
      );
    }
    partOpacityModel = null;
    partOpacityHandler = null;
    poseParameterHandler = null;
    poseParameterValues = {};
    partOpacityActiveState = null;
    partOpacityStateCache = {};
    partOpacityRequestGeneration += 1;
  }

  function evaluatePartOpacityCurve(segments, time) {
    var previousTime = Number(segments[0]) || 0;
    var previousValue = Number(segments[1]) || 0;
    var cursor = 2;

    while (cursor < segments.length) {
      var segmentType = Number(segments[cursor]);
      cursor += 1;

      if (segmentType === 0) {
        var linearTime = Number(segments[cursor]);
        var linearValue = Number(segments[cursor + 1]);
        cursor += 2;
        if (time < linearTime) {
          var linearProgress =
            (time - previousTime) / Math.max(0.0001, linearTime - previousTime);
          return previousValue + (linearValue - previousValue) * linearProgress;
        }
        previousTime = linearTime;
        previousValue = linearValue;
      } else if (segmentType === 1) {
        var controlValue1 = Number(segments[cursor + 1]);
        var controlValue2 = Number(segments[cursor + 3]);
        var bezierTime = Number(segments[cursor + 4]);
        var bezierValue = Number(segments[cursor + 5]);
        cursor += 6;
        if (time < bezierTime) {
          var bezierProgress =
            (time - previousTime) / Math.max(0.0001, bezierTime - previousTime);
          var inverseProgress = 1 - bezierProgress;
          return (
            inverseProgress *
              inverseProgress *
              inverseProgress *
              previousValue +
            3 *
              inverseProgress *
              inverseProgress *
              bezierProgress *
              controlValue1 +
            3 *
              inverseProgress *
              bezierProgress *
              bezierProgress *
              controlValue2 +
            bezierProgress * bezierProgress * bezierProgress * bezierValue
          );
        }
        previousTime = bezierTime;
        previousValue = bezierValue;
      } else if (segmentType === 2 || segmentType === 3) {
        var steppedTime = Number(segments[cursor]);
        var steppedValue = Number(segments[cursor + 1]);
        cursor += 2;
        if (time < steppedTime) {
          return segmentType === 2 ? previousValue : steppedValue;
        }
        previousTime = steppedTime;
        previousValue = steppedValue;
      } else {
        break;
      }
    }

    return previousValue;
  }

  function startPartOpacityGuard(model) {
    stopPartOpacityGuard();
    partOpacityModel = model;
    poseParameterHandler = function () {
      if (model !== currentModel || !partOpacityActiveState) return;
      var core = model.internalModel.coreModel;
      var frozen = typeof partOpacityActiveState.frozenTime === "number";
      poseParameterValues = {};
      Object.keys(partOpacityActiveState.staticParameters).forEach(
        function (id) {
          if (frozen) {
            // Restore the held pose before Cubism saves its motion baseline.
            core.setParameterValueById(
              id,
              partOpacityActiveState.staticParameters[id]
            );
          }
          // Capture the authored pose before SDK focus, breath and physics add
          // their offsets. Moving and held poses share the same overlay below.
          poseParameterValues[id] = core.getParameterValueById(id);
        }
      );
    };
    model.internalModel.on("afterMotionUpdate", poseParameterHandler);
    partOpacityHandler = function () {
      if (
        !partOpacityModel ||
        partOpacityModel !== currentModel ||
        !partOpacityActiveState
      ) {
        return;
      }

      if (partOpacityActiveState.startedAt === null) {
        partOpacityActiveState.startedAt = model.elapsedTime;
      }
      var elapsed =
        (model.elapsedTime - partOpacityActiveState.startedAt) / 1000;
      var duration = Math.max(0.001, partOpacityActiveState.duration);
      var motionTime = partOpacityActiveState.loop
        ? elapsed % duration
        : Math.min(elapsed, duration);
      if (typeof partOpacityActiveState.frozenTime === "number") {
        motionTime = partOpacityActiveState.frozenTime;
      }
      // Use the same bounded gaze throughout motion and rest. Switching from
      // the SDK's 30-degree gaze/breath offsets to these small offsets only at
      // the end of a motion caused a visible head snap.
      var core = partOpacityModel.internalModel.coreModel;
      var focus = partOpacityModel.internalModel.focusController;
      var reducedMotion = prefersReducedMotion();
      Object.keys(poseParameterValues).forEach(function (id) {
        var value = poseParameterValues[id];
        if (!reducedMotion) {
          if (id === "ParamAngleX") value += focus.x * 8;
          if (id === "ParamAngleY") value += focus.y * 5;
          if (id === "ParamBodyAngleX") value += focus.x * 2;
        }
        core.setParameterValueById(id, value);
      });
      var visibleParts = [];

      partOpacityActiveState.curves.forEach(function (curve) {
        var opacity = evaluatePartOpacityCurve(curve.segments, motionTime);
        partOpacityModel.internalModel.coreModel.setPartOpacityById(
          curve.id,
          opacity
        );
        if (opacity > 0.5) visibleParts.push(curve.id);
      });

      var elements = ensureWidget();
      if (elements) {
        var visiblePartValue = visibleParts.join(",");
        if (
          elements.widget.getAttribute("data-live2d-visible-hand-parts") !==
          visiblePartValue
        ) {
          elements.widget.setAttribute(
            "data-live2d-visible-hand-parts",
            visiblePartValue
          );
        }
      }
    };
    model.internalModel.on("beforeModelUpdate", partOpacityHandler);
  }

  function loadPartOpacityState(model, motionId) {
    if (partOpacityStateCache[motionId]) {
      return partOpacityStateCache[motionId];
    }

    var definition = motionDefinitionForId(model, motionId);
    if (!definition) return Promise.resolve({ duration: 1, curves: [] });

    partOpacityStateCache[motionId] = fetch(
      resolvedMotionUrl(model, definition),
      { credentials: "omit", mode: "cors" }
    )
      .then(function (response) {
        if (!response.ok) throw new Error("Motion request failed");
        return response.json();
      })
      .then(function (motion) {
        var curves = [];
        var staticParameters = {};
        (motion.Curves || []).forEach(function (curve) {
          if (
            curve.Target === "PartOpacity" &&
            curve.Segments &&
            curve.Segments.length > 1
          ) {
            curves.push({ id: curve.Id, segments: curve.Segments });
          }
          if (
            curve.Target === "Parameter" &&
            !isExpressionParameter(curve.Id) &&
            curve.Id.indexOf("ParamEyeBall") !== 0 &&
            curve.Segments &&
            curve.Segments.length > 1
          ) {
            staticParameters[curve.Id] = Number(curve.Segments[1]);
          }
        });
        return {
          duration: Number(motion.Meta && motion.Meta.Duration) || 1,
          curves: curves,
          staticParameters: staticParameters,
        };
      })
      .catch(function () {
        return { duration: 1, curves: [], staticParameters: {} };
      });

    return partOpacityStateCache[motionId];
  }

  function activatePartOpacityState(model, state, shouldLoop, frozenTime) {
    if (!model || model !== currentModel) return;
    partOpacityActiveState = {
      curves: state.curves || [],
      duration: state.duration || 1,
      loop: shouldLoop !== false,
      startedAt: null,
      frozenTime: typeof frozenTime === "number" ? frozenTime : null,
      staticParameters: state.staticParameters || {},
    };
  }

  function applyStaticPose(model, poseId) {
    if (!model || model !== currentModel) {
      return Promise.resolve(false);
    }

    var requestGeneration = ++partOpacityRequestGeneration;
    return loadPartOpacityState(model, poseId + poseId).then(function (state) {
      if (
        requestGeneration !== partOpacityRequestGeneration ||
        model !== currentModel
      ) {
        return false;
      }

      model.internalModel.motionManager.stopAllMotions();
      var coreModel = model.internalModel.coreModel;
      Object.keys(state.staticParameters || {}).forEach(function (parameterId) {
        coreModel.setParameterValueById(
          parameterId,
          state.staticParameters[parameterId]
        );
      });
      (state.curves || []).forEach(function (curve) {
        coreModel.setPartOpacityById(
          curve.id,
          evaluatePartOpacityCurve(curve.segments, 0)
        );
      });
      activatePartOpacityState(model, state, false, 0);
      currentPoseId = poseId;
      companionWidget.setAttribute("data-live2d-pose-id", poseId);
      companionWidget.setAttribute("data-live2d-motion-id", "static");
      companionWidget.setAttribute("data-live2d-resting", "true");
      return true;
    });
  }

  function motionIndexForId(model, motionId) {
    if (!model || !model.internalModel) return -1;
    var settings = model.internalModel.settings;
    var motions = (settings.motions && settings.motions[""]) || [];
    var pattern = new RegExp("_" + motionId + "\\.motion3\\.json$");

    for (var i = 0; i < motions.length; i += 1) {
      if (pattern.test(motions[i].File)) return i;
    }
    return -1;
  }

  function playMotionById(model, motionId, shouldLoop) {
    if (!model || model !== currentModel) {
      return Promise.resolve(false);
    }

    var motionIndex = motionIndexForId(model, motionId);
    if (motionIndex < 0) return Promise.resolve(false);
    var requestGeneration = ++partOpacityRequestGeneration;
    var motionManager = model.internalModel.motionManager;

    var elements = ensureWidget();
    if (elements) {
      elements.widget.setAttribute("data-live2d-motion-id", motionId);
      elements.widget.removeAttribute("data-live2d-resting");
    }

    return Promise.all([
      loadPartOpacityState(model, motionId),
      motionManager.loadMotion("", motionIndex),
    ])
      .then(function (loadedResources) {
        if (
          requestGeneration !== partOpacityRequestGeneration ||
          model !== currentModel
        ) {
          return false;
        }
        var loadedMotion = loadedResources[1];
        if (loadedMotion) {
          if (typeof loadedMotion.setIsLoop === "function") {
            loadedMotion.setIsLoop(shouldLoop !== false);
          }
          if (typeof loadedMotion.setFadeInTime === "function") {
            loadedMotion.setFadeInTime(0);
          }
          if (typeof loadedMotion.setFadeOutTime === "function") {
            loadedMotion.setFadeOutTime(0);
          }
        }
        return model.motion("", motionIndex, 3).then(function (started) {
          if (
            requestGeneration !== partOpacityRequestGeneration ||
            model !== currentModel
          ) {
            return false;
          }
          if (started)
            activatePartOpacityState(model, loadedResources[0], shouldLoop);
          return started;
        });
      })
      .catch(function () {
        return false;
      });
  }

  function preloadPoseMotions(model, poseId) {
    if (!model || model !== currentModel) return;
    var motionManager = model.internalModel.motionManager;
    for (var targetPose = 1; targetPose <= 5; targetPose += 1) {
      loadPartOpacityState(model, String(targetPose) + String(targetPose));
      if (String(targetPose) === poseId) continue;
      var motionIndex = motionIndexForId(model, poseId + String(targetPose));
      if (motionIndex < 0) continue;
      motionManager.loadMotion("", motionIndex).catch(function () {
        // Interaction motions are optional; load on demand if preloading fails.
      });
      loadPartOpacityState(model, poseId + String(targetPose));
    }
  }

  function clearMotionFinishListener() {
    if (interactionMotionManager && interactionMotionFinishHandler) {
      interactionMotionManager.off(
        "motionFinish",
        interactionMotionFinishHandler
      );
    }
    interactionMotionManager = null;
    interactionMotionFinishHandler = null;
  }

  function clearInteractionMotion() {
    interactionMotionGeneration += 1;
    interactionMotionPending = false;
    requestedPoseId = "1";
    clearMotionFinishListener();
  }

  function updateInteractionUI(character) {
    if (character) window.SiteCompanion.setCharacter(character.id);
  }

  function animateInteraction(interaction) {
    var selected = getSelectedCharacterId();
    if (!currentModel || currentCharacterId !== selected) {
      // A branch may open before the first rig is ready. Keep only the newest
      // line for that actor, without replaying text, audio or a previous reply.
      pendingDirection = { character: selected, line: interaction };
      return;
    }
    pendingDirection = performanceController ? null : { character: selected, line: interaction };
    if (sceneCamera) {
      // A topic can close its panel and start a line before the class observer runs.
      syncCameraActivity();
      sceneCamera.line(interaction);
    }
    if (performanceController) performanceController.perform(interaction);
    requestedPoseId = /^[1-5]$/.test(interaction.poseId)
      ? interaction.poseId
      : "1";
    companionWidget.setAttribute("data-live2d-requested-pose", requestedPoseId);
    moveToRequestedPose();
  }

  function moveToRequestedPose() {
    // Finish the current transition, then take the latest queued pose. Rapid
    // next/topic clicks never drop the newest line or stack obsolete motions.
    if (
      interactionMotionPending ||
      !currentModel ||
      currentPoseId === requestedPoseId
    )
      return;
    var model = currentModel,
      targetPose = requestedPoseId;
    var motionGeneration = ++interactionMotionGeneration;
    interactionMotionPending = true;
    function isCurrent() {
      return (
        motionGeneration === interactionMotionGeneration &&
        model === currentModel
      );
    }
    function settle() {
      if (!isCurrent()) return;
      clearMotionFinishListener();
      applyStaticPose(model, targetPose).then(function () {
        if (!isCurrent()) return;
        interactionMotionPending = false;
        preloadPoseMotions(model, targetPose);
        moveToRequestedPose();
      });
    }
    if (prefersReducedMotion()) {
      settle();
      return;
    }
    playMotionById(model, currentPoseId + targetPose, false).then(
      function (started) {
        if (!isCurrent()) return;
        if (!started) settle();
        else {
          // Follow Cubism's rendered timeline, including paused/slow frames,
          // rather than cutting off the animation with a wall-clock timeout.
          interactionMotionManager = model.internalModel.motionManager;
          interactionMotionFinishHandler = settle;
          interactionMotionManager.once("motionFinish", settle);
        }
      }
    );
  }

  function destroyCurrentModel() {
    if (!currentModel) return;
    sceneCamera.release();
    clearInteractionMotion();
    stopLipSync();
    stopPerformance();
    stopPartOpacityGuard();
    if (application && currentModel.parent) {
      application.stage.removeChild(currentModel);
    }
    currentModel.destroy({ children: true, texture: true, baseTexture: true });
    currentModel = null;
    currentCharacterId = "";
    currentPoseId = "1";
  }

  function loadCharacter(characterId) {
    var character = getCharacter(characterId) || getCharacter(getSelectedCharacterId());
    if (!character) return Promise.resolve();
    var generation = ++modelLoadGeneration;
    var elements = ensureWidget();
    if (currentModel && currentCharacterId === character.id) {
      currentModel.visible = true;
      fitCurrentModel();
      updateInteractionUI(character);
      window.SiteCompanion.setReady("ready");
      return Promise.resolve(currentModel);
    }

    window.SiteCompanion.setReady("loading");
    if (currentModel) currentModel.visible = false;

    var deadline = setTimeout(function () {
      if (generation === modelLoadGeneration)
        window.SiteCompanion.setReady("error");
    }, 25000);
    return window.PIXI.live2d.Live2DModel.from(character.modelPath, {
      autoInteract: false,
      motionPreload: window.PIXI.live2d.MotionPreloadStrategy.NONE,
    })
      .then(function (model) {
        clearTimeout(deadline);
        if (generation !== modelLoadGeneration) {
          // Texture.fromURL caches by URL. A newer load of the same character
          // may already be using these textures; discard only the stale rig.
          model.destroy({ children: true, texture: false, baseTexture: false });
          return null;
        }

        destroyCurrentModel();
        currentModel = model;
        currentCharacterId = character.id;
        currentPoseId = "1";
        application.stage.addChild(model);
        fitCurrentModel();
        if (lastPointerPosition) {
          schedulePointerFocus();
        } else {
          focusModelAtRest(true);
        }
        startPartOpacityGuard(model);
        var restPoseReady = applyStaticPose(model, "1");
        preloadPoseMotions(model, "1");
        var expressionReady = startPerformance(model, character).catch(
          function () {
            // Keep the model usable if optional expression data fails to load.
          }
        );
        elements.widget.setAttribute("data-live2d-character", character.id);
        updateInteractionUI(character);
        return Promise.all([restPoseReady, expressionReady]).then(function () {
          if (model !== currentModel || generation !== modelLoadGeneration)
            return null;
          if (pendingDirection && pendingDirection.character === character.id) {
            animateInteraction(pendingDirection.line);
            pendingDirection = null;
          }
          window.SiteCompanion.setReady("ready");
          return model;
        });
      })
      .catch(function (error) {
        clearTimeout(deadline);
        // PIXI retains a rejected ImageResource promise. Evict only the failed
        // image so retry can fetch it, even after switching away and back.
        var image = error && error.event && error.event.target;
        var texture = image && window.PIXI.utils.TextureCache[image.src];
        if (
          texture &&
          !texture.baseTexture.valid &&
          texture.baseTexture.resource.source === image
        ) {
          texture.destroy(true);
        }
        if (generation === modelLoadGeneration) {
          window.SiteCompanion.setReady("error");
        }
        // A stale request must never mark the currently selected model as failed.
        // Current failures have already been rendered above; do not rethrow them
        // into an earlier initLive2D promise chain.
        return null;
      });
  }

  // The cast buttons choose through the shared theme (site/character-theme.js),
  // which repaints the page; the model follows on "site:character-change".
  function selectCharacter(characterId, origin) {
    theme.select(characterId, origin);
  }

  function showCharacter(characterId) {
    var character = getCharacter(characterId);
    if (!character || !companionWidget) return;
    if (
      currentModel &&
      currentCharacterId === character.id &&
      !companionWidget.classList.contains("is-loading")
    )
      return;
    var selectionGeneration = ++modelLoadGeneration;
    window.SiteCompanion.setCharacter(character.id);
    clearInteractionMotion();
    stopLipSync();
    window.SiteCompanion.setReady("loading");
    if (currentModel) currentModel.visible = false;
    loadLibraries()
      .then(function () {
        if (selectionGeneration !== modelLoadGeneration) return null;
        ensureApplication();
        return loadCharacter(character.id);
      })
      .catch(function () {
        if (selectionGeneration === modelLoadGeneration)
          window.SiteCompanion.setReady("error");
      });
  }

  function initLive2D() {
    bindResponsiveEvents();
    bindFocusEvents();
    applyResponsiveSize();
    window.SiteCompanion.setCharacter(getSelectedCharacterId());
    if (!currentModel) window.SiteCompanion.setReady("loading");
    var libraryGeneration = modelLoadGeneration;
    loadLibraries()
      .then(function () {
        if (libraryGeneration !== modelLoadGeneration) return null;
        ensureApplication();
        applyResponsiveSize();
        return loadCharacter(getSelectedCharacterId());
      })
      .catch(function () {
        if (libraryGeneration !== modelLoadGeneration) return;
        if (ensureWidget()) window.SiteCompanion.setReady("error");
        // Live2D is decorative; do not block the page if it fails.
      });
  }

  document.addEventListener("visibilitychange", applyResponsiveSize);
  var wasMinimized = minimized();
  new MutationObserver(function () {
    if (minimized() === wasMinimized) return;
    wasMinimized = minimized();
    if (wasMinimized) interruptIdle();
    applyResponsiveSize();
  }).observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
  document.addEventListener("site:companion-game", function (event) {
    companionGameActive = event.detail.active;
    applyResponsiveSize();
  });
  document.addEventListener("site:character-change", function (event) {
    showCharacter(event.detail.id);
  });

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initLive2D);
  } else {
    initLive2D();
  }
})();
