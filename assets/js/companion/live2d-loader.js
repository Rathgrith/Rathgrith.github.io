(function () {
  var standalone = document.body.dataset.playgroundStandalone === "true";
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
  var preferenceStorageKey = "site-live2d-enabled";
  var characterStorageKey = "site-live2d-character";
  var companionWidget = null;
  var readingShortcut = null;
  var companionMinimized = false;
  var companionVisibilityChosen = false;
  var companionPosition = null;
  var companionSize = null,
    companionMaximized = false,
    restoredWindow = null;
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
  var fallbackCharacters = [
    {
      id: "marisa",
      name: "Marisa",
      expressionMotionIds: DEFAULT_EXPRESSION_MOTION_IDS.slice(),
      modelPath:
        "https://raw.githubusercontent.com/n0099/TouhouCannonBall-Live2d-Models/main/Marisa/object_live2d_002_101.asset.model3.json",
    },
    {
      id: "alice",
      name: "Alice",
      expressionMotionIds: DEFAULT_EXPRESSION_MOTION_IDS.slice(),
      modelPath:
        "https://raw.githubusercontent.com/n0099/TouhouCannonBall-Live2d-Models/main/Alice/object_live2d_014_101.asset.model3.json",
    },
    {
      id: "patchouli",
      name: "Patchouli",
      expressionMotionIds: DEFAULT_EXPRESSION_MOTION_IDS.slice(),
      modelPath:
        "https://raw.githubusercontent.com/n0099/TouhouCannonBall-Live2d-Models/main/Patchouli/object_live2d_008_101.asset.model3.json",
    },
  ];

  function isPreferenceEnabled() {
    if (standalone) return true;
    var attr = document.documentElement.getAttribute("data-live2d-enabled");
    if (attr === "true") return true;
    if (attr === "false") return false;

    try {
      var stored = localStorage.getItem(preferenceStorageKey);
      if (stored === "true") return true;
      if (stored === "false") return false;
    } catch (e) {
      // Ignore storage failures.
    }

    return true;
  }

  function isPageDisabled() {
    return Boolean(
      document.body &&
        document.body.getAttribute("data-disable-live2d") === "true"
    );
  }

  function prefersReducedMotion() {
    return Boolean(
      window.matchMedia &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches
    );
  }

  function shouldDisableLive2D() {
    return isPageDisabled() || !isPreferenceEnabled();
  }

  function shouldRenderLive2D() {
    return !shouldDisableLive2D() && !companionMinimized && !isToolsOnly();
  }

  // Docked in a page, the embedded Playground shows only its tools (radio,
  // arcade, weather): no character, dialogue or model download. Its large
  // window (Maximize, or the Playground tab) brings the character in.
  // localStorage "site-companion-stage" = "open" keeps the character docked.
  function isToolsOnly() {
    if (standalone || companionMaximized) return false;
    try {
      return localStorage.getItem("site-companion-stage") !== "open";
    } catch (e) {
      return true;
    }
  }

  function syncVisibilityClass() {
    if (!document.body) return;
    document.body.classList.toggle("live2d-is-hidden", shouldDisableLive2D());
  }

  function getCharacters() {
    var configured =
      window.__siteLive2DConfig && window.__siteLive2DConfig.characters;
    if (configured && configured.length) return configured;
    return fallbackCharacters;
  }

  function getCharacter(characterId) {
    var characters = getCharacters();
    for (var i = 0; i < characters.length; i += 1) {
      if (characters[i].id === characterId) return characters[i];
    }
    return null;
  }

  function getDefaultCharacterId() {
    var configured =
      window.__siteLive2DConfig && window.__siteLive2DConfig.defaultCharacter;
    if (configured && getCharacter(configured)) return configured;
    if (getCharacter("alice")) return "alice";
    return getCharacters()[0].id;
  }

  var selectedCharacterPreference = "";

  function getSelectedCharacterId() {
    if (getCharacter(selectedCharacterPreference))
      return selectedCharacterPreference;
    var stored = "";
    try {
      stored = localStorage.getItem(characterStorageKey) || "";
    } catch (e) {
      // Ignore storage failures.
    }

    return getCharacter(stored) ? stored : getDefaultCharacterId();
  }

  function persistSelectedCharacter(characterId) {
    selectedCharacterPreference = characterId;
    try {
      localStorage.setItem(characterStorageKey, characterId);
    } catch (e) {
      // Ignore storage failures.
    }
  }

  function syncProfilePortrait(characterId) {
    document.querySelectorAll(".author__avatar-link").forEach(function (link) {
      var template = link.querySelector("template");
      if (!template) return;
      var image = link.querySelector(":scope > img");
      if (link.dataset.avatarCharacter === characterId) {
        if (!image) link.appendChild(template.content.cloneNode(true));
      } else if (image) {
        image.remove();
      }
    });
  }

  // A palette chosen from a masthead button opens from that button as a soft
  // iris (motion.css). Other callers, reduced motion and older browsers swap at once.
  function withThemeIris(origin, apply) {
    var root = document.documentElement;
    if (
      !origin || !document.startViewTransition || document.hidden ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
      root.hasAttribute("data-theme-iris")
    ) {
      apply();
      pickFeedback(origin);
      return;
    }
    var box = origin.getBoundingClientRect();
    var x = box.left + box.width / 2, y = box.top + box.height / 2;
    var radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    root.style.setProperty("--theme-iris-x", Math.round(x) + "px");
    root.style.setProperty("--theme-iris-y", Math.round(y) + "px");
    root.style.setProperty("--theme-iris-r", Math.ceil(radius) + "px");
    // ~0.8s across a laptop screen, up to 1s for a far corner of a large one.
    root.style.setProperty("--theme-iris-duration", Math.round(Math.min(1000, Math.max(650, 560 + radius * 0.25))) + "ms");
    root.setAttribute("data-theme-iris", "");
    var transition;
    try {
      // Hold the snapshot until the new portrait can paint (at most 400ms), so the
      // portrait opens with its palette instead of popping in afterwards.
      transition = document.startViewTransition(function () {
        apply();
        return portraitReady(400);
      });
    } catch (error) {
      root.removeAttribute("data-theme-iris");
      apply();
      return;
    }
    transition.finished.finally(function () {
      root.removeAttribute("data-theme-iris");
      pickFeedback(origin);
    });
  }
  function portraitImage(characterId) {
    var link = document.querySelector('.author__avatar-link[data-avatar-character="' + characterId + '"]');
    return link && link.querySelector(":scope > img");
  }
  function portraitReady(limit) {
    var image = portraitImage(document.documentElement.getAttribute("data-live2d-character"));
    if (!image || (image.complete && image.naturalWidth) || !image.decode) return Promise.resolve();
    return Promise.race([
      image.decode().catch(function () {}),
      new Promise(function (resolve) { setTimeout(resolve, limit); }),
    ]);
  }
  // Warm the portrait a visitor is about to choose.
  function preloadPortrait(characterId) {
    var link = document.querySelector('.author__avatar-link[data-avatar-character="' + characterId + '"]');
    var template = link && link.querySelector("template");
    var image = template && template.content.querySelector("img");
    if (!image || link.dataset.portraitWarm) return;
    link.dataset.portraitWarm = "true";
    var copy = image.cloneNode(true);
    if (copy.decode) copy.decode().catch(function () {});
  }
  function pickFeedback(origin) {
    if (!origin || !origin.classList.contains("classic-theme-button")) return;
    origin.classList.remove("is-picked");
    void origin.offsetWidth;
    origin.classList.add("is-picked");
    origin.addEventListener("animationend", function () {
      origin.classList.remove("is-picked");
    }, { once: true });
  }

  function syncCharacterTheme(characterId, origin) {
    var character =
      getCharacter(characterId) || getCharacter(getDefaultCharacterId());
    if (!character) return;
    withThemeIris(origin, function () { applyCharacterTheme(character); });
  }
  function applyCharacterTheme(character) {
    document.documentElement.setAttribute(
      "data-live2d-character",
      character.id
    );
    syncProfilePortrait(character.id);
    Array.prototype.forEach.call(
      document.querySelectorAll("[data-classic-character]"),
      function (button) {
        button.setAttribute(
          "aria-pressed",
          button.getAttribute("data-classic-character") === character.id
            ? "true"
            : "false"
        );
      }
    );
  }

  function getCompanionDock() {
    if (companionPosition || companionSize) return null;
    return document.querySelector(
      window.innerWidth >= 1000
        ? "[data-companion-dock]"
        : "[data-companion-mobile-dock]"
    );
  }

  function placeCompanion(widget) {
    var dock = getCompanionDock();
    var parent = standalone
      ? document.querySelector(".playground-host")
      : dock || document.body;
    if (widget.parentNode !== parent) {
      var previousDock = widget.parentElement;
      if (previousDock && previousDock.hasAttribute("popover") && previousDock.matches(":popover-open"))
        previousDock.hidePopover();
      var focused = widget.contains(document.activeElement)
        ? document.activeElement
        : null;
      parent.appendChild(widget);
      if (focused) focused.focus({ preventScroll: true });
    }
    widget.classList.toggle("is-docked", Boolean(dock));
  }

  function getDisplayConfig() {
    var dock = getCompanionDock();
    var width = dock
      ? Math.max(220, Math.floor(dock.getBoundingClientRect().width) - 12)
      : Math.min(342, Math.max(260, window.innerWidth - 26));
    return {
      width: width,
      height: dock
        ? Math.round(Math.max(width / 2.25, Math.min(300, width * 0.78)))
        : Math.max(170, Math.min(260, Math.round(window.innerHeight * 0.31))),
    };
  }

  function constrainCompanionPosition(widget) {
    placeCompanion(widget);
    if (standalone) {
      widget.style.left = widget.style.top = "0px";
      widget.style.right = widget.style.bottom = "auto";
      widget.style.maxHeight = "none";
      widget.style.setProperty("--vn-available-height", innerHeight + "px");
      return;
    }
    if (widget.classList.contains("is-docked")) {
      widget.style.left =
        widget.style.top =
        widget.style.right =
        widget.style.bottom =
          "auto";
      // A docked window participates in the page's flow. Dialogue choices and
      // auxiliary panels can grow naturally; only the arcade needs a height budget.
      var arcadeHeight = Math.max(540, getDisplayConfig().height + 340);
      widget.style.maxHeight = "none";
      widget.style.setProperty("--vn-available-height", arcadeHeight + "px");
      return;
    }
    if (!companionPosition) {
      var top = Math.max(12, Math.min(160, window.innerHeight - 710));
      widget.style.left = "auto";
      widget.style.top = companionMinimized ? "auto" : top + "px";
      widget.style.right = "12px";
      widget.style.bottom = companionMinimized ? "16px" : "auto";
      var available = companionMinimized
        ? window.innerHeight - 24
        : window.innerHeight - top - 16;
      widget.style.maxHeight = available + "px";
      widget.style.setProperty("--vn-available-height", available + "px");
      return;
    }
    var bounds = widget.getBoundingClientRect();
    // Stay above a taskbar pinned to the bottom of the screen.
    var taskbar = document.querySelector(".classic-taskbar");
    var taskbarHeight = taskbar && getComputedStyle(taskbar).position === "fixed" ? taskbar.offsetHeight : 0;
    var floor = window.innerHeight - 8 - taskbarHeight;
    companionPosition.x = Math.max(
      8,
      Math.min(companionPosition.x, window.innerWidth - bounds.width - 8)
    );
    companionPosition.y = Math.max(
      8,
      Math.min(companionPosition.y, floor - bounds.height)
    );
    widget.style.left = companionPosition.x + "px";
    widget.style.top = companionPosition.y + "px";
    widget.style.right = "auto";
    widget.style.bottom = "auto";
    var available = floor - companionPosition.y;
    widget.style.maxHeight = available + "px";
    widget.style.setProperty("--vn-available-height", available + "px");
  }

  function windowControl(iconName, label) {
    return icon(iconName) + "<span>" + label + "</span>";
  }

  function renderCompanionVisibility(widget) {
    var state = companionMinimized ? "true" : "false";
    if (widget.getAttribute("data-companion-minimized") === state) return;
    widget.setAttribute("data-companion-minimized", state);
    widget.classList.toggle("is-minimized", companionMinimized);
    widget.querySelector("[data-companion-content]").hidden =
      companionMinimized;
    var button = widget.querySelector("[data-companion-minimize]");
    button.setAttribute("aria-expanded", companionMinimized ? "false" : "true");
    button.title = companionMinimized ? "Expand Playground" : "Minimize Playground";
    button.innerHTML = companionMinimized
      ? windowControl("expand", "Expand")
      : windowControl("minimize", "Minimize");
    document.dispatchEvent(new CustomEvent("site:companion-window"));
  }

  function setCompanionMinimized(minimized) {
    companionVisibilityChosen = true;
    companionMinimized = minimized;
    var elements = ensureWidget();
    if (!elements) return;
    renderCompanionVisibility(elements.widget);
    window.SiteCompanion.setVisible(!minimized && isPreferenceEnabled());
    applyResponsiveSize();
    if (
      !minimized &&
      (!currentModel || currentCharacterId !== getSelectedCharacterId())
    )
      initLive2D();
  }

  function resetCompanionPosition() {
    companionSize = null;
    companionMaximized = false;
    restoredWindow = null;
    companionPosition = null;
    applyResponsiveSize();
  }
  function focusDockedWindow(widget) {
    var title = widget.querySelector("[data-companion-titlebar]");
    var bounds = title.getBoundingClientRect();
    if (readingShortcut && innerWidth < 1000 && widget.closest("[data-companion-mobile-dock]") &&
        (bounds.bottom <= 0 || bounds.top >= innerHeight) &&
        document.querySelector(".classic-toolbar").getBoundingClientRect().bottom <= 0) {
      readingShortcut.hidden = false;
      readingShortcut.focus({ preventScroll: true });
    } else title.focus({ preventScroll: true });
  }

  function toggleCompanionMaximized() {
    if (standalone) {
      var action = document.fullscreenElement
        ? document.exitFullscreen()
        : document.documentElement.requestFullscreen();
      if (action && action.catch)
        action.catch(function () {
          /* The viewport layout remains usable if the browser declines. */
        });
      return;
    }
    if (companionMaximized) {
      companionPosition = restoredWindow.position;
      companionSize = restoredWindow.size;
      companionMaximized = false;
      restoredWindow = null;
    } else {
      restoredWindow = {
        position: companionPosition && Object.assign({}, companionPosition),
        size: companionSize && Object.assign({}, companionSize),
      };
      companionMaximized = true;
      companionSize = maximumCompanionSize();
      companionPosition = {
        x: (innerWidth - companionSize.width) / 2,
        y: (innerHeight - companionSize.height) / 2,
      };
    }
    setCompanionMinimized(false);
    document.dispatchEvent(new CustomEvent("site:companion-window"));
  }

  // The desktop shell (site/window-chrome.js) opens the embedded Playground as
  // a large window on the desktop instead of navigating to its own page.
  window.SiteCompanionWindow = {
    available: function () {
      return Boolean(companionWidget) && !standalone && !document.body.hasAttribute("data-disable-live2d");
    },
    isMaximized: function () {
      return companionMaximized;
    },
    setMaximized: function (maximized) {
      if (Boolean(maximized) !== companionMaximized) toggleCompanionMaximized();
    },
  };

  function maximumCompanionSize() {
    if (standalone) return { width: innerWidth, height: innerHeight };
    // A reading/game window, not a fullscreen surface. Small screens keep the
    // available space; desktop leaves the homepage visible around the window.
    if (innerWidth < 1000)
      return { width: innerWidth - 16, height: innerHeight - 16 };
    return {
      width: Math.round(
        Math.min(innerWidth - 16, Math.max(620, innerWidth * 0.75))
      ),
      height: Math.round(
        Math.min(innerHeight - 16, Math.max(540, innerHeight * 0.75))
      ),
    };
  }

  function ensureCompanionShell(widget) {
    var content = widget.querySelector("[data-companion-content]");
    if (content) return content;
    widget.classList.add("classic-companion");
    widget.setAttribute("role", "region");
    widget.setAttribute("aria-labelledby", "companion-title");
    var titleTag = standalone ? "h1" : "span";
    widget.innerHTML = [
      '<div class="playground-surface">',
      '<div class="companion-titlebar" data-companion-titlebar tabindex="0" lang="' +
        (standalone ? "ja" : "en") +
        '" title="Drag or use the arrow keys to move. Double-click or press Home to dock.">',
      '<' + titleTag + ' id="companion-title" class="companion-title"><span data-companion-name lang="en">Playground</span></' + titleTag + '>',
      '<div class="companion-controls" role="group" aria-label="' +
        (standalone ? "ウィンドウ操作" : "Window controls") +
        '">',
      '<button type="button" data-companion-reset-position title="Return Playground to the page dock">' +
        windowControl("dock", "Dock") +
        "</button>",
      '<button type="button" data-companion-maximize aria-pressed="false"></button>',
      '<button type="button" data-companion-minimize aria-expanded="true" aria-controls="companion-content"></button>',
      '<button type="button" data-companion-close title="Close Playground">' +
        windowControl("window-close", "Close") +
        "</button>",
      "</div></div>",
      '<div id="companion-content" data-companion-content>',
      '<div class="companion-stage" data-companion-stage><div class="vn-room" aria-hidden="true"><div class="vn-room-aperture"></div></div><span class="companion-load-status" role="status">少女祈祷中…</span></div>',
      '<div class="companion-conversation" data-companion-conversation><p class="companion-prompt">……</p></div>',
      '<div class="companion-footer" data-companion-footer></div>',
      '</div><div class="playground-sizebar"><button type="button" data-companion-resize aria-label="ウィンドウのサイズを変更" title="ドラッグ・矢印キーでサイズを変更"><span aria-hidden="true"></span></button></div></div>',
    ].join("");
    widget.addEventListener("pointerdown", interruptIdle, { passive: true, capture: true });
    widget.addEventListener("keydown", interruptIdle, true);
    var controls = widget.querySelector(".companion-controls");
    var pageLink = document.createElement("a");
    var config = window.__siteLive2DConfig || {};
    pageLink.className = "companion-page-link";
    pageLink.setAttribute("data-full-navigation", "");
    pageLink.href = standalone
      ? config.homePath || "/"
      : config.playgroundPath || "/playground/";
    pageLink.title = standalone ? "ホームへ戻る" : "Open the dedicated Playground page";
    pageLink.setAttribute(
      standalone ? "data-playground-home" : "data-playground-open",
      ""
    );
    pageLink.innerHTML = standalone
      ? windowControl("home", "ホーム")
      : windowControl("open", "Open page");
    controls.prepend(pageLink);
    if (standalone) {
      ["reset-position", "minimize", "close"].forEach(function (action) {
        widget.querySelector("[data-companion-" + action + "]").hidden = true;
      });
      var fullscreenButton = widget.querySelector("[data-companion-maximize]");
      fullscreenButton.hidden = !document.fullscreenEnabled;
      var bar = widget.querySelector("[data-companion-titlebar]");
      bar.removeAttribute("tabindex");
      bar.removeAttribute("title");
      document.addEventListener("fullscreenchange", applyResponsiveSize);
    }
    widget
      .querySelector("[data-companion-reset-position]")
      .addEventListener("click", function () {
        resetCompanionPosition();
        focusDockedWindow(widget);
      });
    widget
      .querySelector("[data-companion-minimize]")
      .addEventListener("click", function () {
        setCompanionMinimized(!companionMinimized);
      });
    widget
      .querySelector("[data-companion-close]")
      .addEventListener("click", function () {
        window.SiteCompanionVisibility.set(false);
        var options = document.querySelector("[data-site-options-trigger]");
        if (options) options.focus({ preventScroll: true });
      });
    widget
      .querySelector("[data-companion-maximize]")
      .addEventListener("click", toggleCompanionMaximized);
    // The embedded Playground lives in the page's dock: it cannot be dragged,
    // resized or undocked. Maximize still lifts it to a large centred view for
    // the arcade, and restoring returns it to the dock.
    if (!standalone) {
      widget.querySelector("[data-companion-reset-position]").hidden = true;
      // Playground opens as a large window on this page (window-chrome.js).
      pageLink.hidden = true;
      var embeddedBar = widget.querySelector("[data-companion-titlebar]");
      embeddedBar.removeAttribute("title");
    }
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
      resetPosition: resetCompanionPosition,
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
    if (!companionVisibilityChosen) companionMinimized = false;
    renderCompanionVisibility(widget);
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
    // In the shallow dock keep a closer portrait above the three short rows.
    var verticalFit = camera.verticalFit + (standalone ? 0 : .17);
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
  // view, minimized, hidden or replaced by the arcade, the model holds its pose.
  // Far off-screen counts only after the model has loaded and drawn once, and
  // the margin lets the pose resume before the stage scrolls back into view.
  function syncRenderLoop() {
    if (!application) return;
    var suspended = companionMinimized || companionGameActive ||
      shouldDisableLive2D() || isToolsOnly() || document.hidden;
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
      !document.hidden && !companionGameActive && !companionMinimized &&
      !shouldDisableLive2D() && companionWidget.dataset.sceneLighting !== "false" && amount > 0 &&
      !companionWidget.matches(".is-loading, .has-live2d-error, .has-vn-panel"));
    var active = optics && !prefersReducedMotion();
    sceneCamera.setActive(active, amount, optics);
  }

  function canIdle() {
    return stageInView && !document.hidden && !companionMinimized && !companionGameActive &&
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

  function fitCompactStage() {
    if (
      standalone ||
      !companionSize ||
      companionMinimized ||
      !companionWidget ||
      companionWidget.dataset.playgroundLayout !== "compact"
    )
      return;
    var main = companionWidget.querySelector(".vn-main-view");
    var frame = companionWidget.querySelector(".vn-scene-frame");
    var last = main && main.lastElementChild;
    if (!frame || !last || !main.clientHeight) return;
    // A longer caption may extend down the workspace. Keep it out of the camera budget.
    var scale = Number(companionWidget.dataset.playgroundScale) || 1;
    var extension = parseFloat(companionWidget.style.getPropertyValue("--vn-reading-extension")) || 0;
    var occupied =
      (last.getBoundingClientRect().bottom - main.getBoundingClientRect().top) /
        scale +
      main.scrollTop -
      extension -
      frame.offsetHeight;
    // Let the controls scroll before the scene becomes a shallow strip.
    var height = Math.max(
      110,
      Math.ceil(frame.clientWidth / 2.25),
      Math.floor(main.clientHeight - occupied)
    );
    if (Math.abs(frame.offsetHeight - height) > 1)
      frame.style.height = height + "px";
  }

  function syncStageRenderer() {
    stageFrame = 0;
    if (!companionWidget) return;
    fitCompactStage();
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
    if (standalone) {
      companionSize = maximumCompanionSize();
      companionPosition = { x: 0, y: 0 };
      companionMinimized = false;
    }
    var elements = ensureWidget();
    if (elements) elements.widget.classList.toggle("is-tools-only", isToolsOnly());
    if (!elements) return false;

    var display = getDisplayConfig();
    var widget = elements.widget;
    var dockButton = widget.querySelector("[data-companion-reset-position]");
    dockButton.disabled = widget.classList.contains("is-docked");
    if (companionSize) {
      var maximum = maximumCompanionSize();
      companionSize.width = companionMaximized
        ? maximum.width
        : Math.min(companionSize.width, maximum.width);
      companionSize.height = companionMaximized
        ? maximum.height
        : Math.min(companionSize.height, maximum.height);
      if (companionMaximized)
        companionPosition = {
          x: (innerWidth - companionSize.width) / 2,
          y: (innerHeight - companionSize.height) / 2,
        };
    }
    var sized = Boolean(companionSize && !companionMinimized);
    widget.classList.toggle("is-sized", sized);
    widget.classList.toggle("is-maximized", companionMaximized);
    var pageScale = 1;
    var layout = sized && companionSize.width >= 620 ? "wide" : "compact";
    if (standalone) {
      var width = companionSize.width, height = companionSize.height;
      if (width >= 640 && height < 590) layout = "landscape";
      // A small landscape screen (e.g. 900x600) still fits the side rail beside the scene.
      else layout = width >= 840 && width >= height * 1.2 ? "wide" : "compact";
      // Choose the initial receiver state once so resizing preserves the reader's choice.
      if (!widget.dataset.playgroundLayout) {
        var receiver = widget.querySelector(".pg-radio");
        if (receiver) receiver.open = layout === "wide";
      }
      pageScale = Math.max(1, Math.min(1.4, width / 1600, height / 980));
    }
    widget.dataset.playgroundLayout = layout;
    var wide = widget.dataset.playgroundLayout === "wide";
    // Scale the whole floating workspace together, including the camera and controls.
    var scale = sized
      ? Math.max(
          1,
          Math.min(
            companionSize.width / (wide ? 720 : 352),
            companionSize.height / (wide ? 610 : 740)
          )
        )
      : 1;
    // The dedicated page has its own composition; huge desktop viewports should
    // add scene space rather than magnifying every control like a floating window.
    if (standalone) scale = pageScale;
    widget.dataset.playgroundScale = String(scale);
    widget.style.setProperty("--playground-scale", scale);
    // Reserve normal wrapped lines; branch commands have their own scene area.
    var controlsHeight = companionMaximized ? 547 : 508;
    var dialogueHeight = sized
      ? Math.max(companionMaximized ? 116 : 132, Math.min(158, companionSize.height / scale - controlsHeight))
      : 154;
    widget.style.setProperty("--vn-dialogue-height", dialogueHeight + "px");
    widget.style.setProperty(
      "--vn-width",
      (companionSize ? companionSize.width : display.width + 10) + "px"
    );
    widget.style.height = sized ? companionSize.height + "px" : "auto";
    var stage = widget.querySelector("[data-companion-stage]");
    // The standalone workspace allocates the camera in its responsive grid.
    var embeddedHeight = sized ? 110 : display.height + 2;
    var sceneFrame = widget.querySelector(".vn-scene-frame");
    if (sceneFrame)
      sceneFrame.style.height = !standalone && !wide ? embeddedHeight + "px" : "";
    var maximize = widget.querySelector("[data-companion-maximize]");
    var expanded = standalone
      ? Boolean(document.fullscreenElement)
      : companionMaximized;
    var expandLabel = standalone
      ? expanded
        ? "全画面を終了"
        : "全画面"
      : expanded
        ? "Restore"
        : "Maximize";
    if (maximize.textContent !== expandLabel) {
      maximize.setAttribute("aria-pressed", String(expanded));
      maximize.title = standalone
        ? expandLabel
        : expanded
          ? "Restore the previous size and position"
          : "Maximize the Playground window";
      var expandIcon = standalone
        ? expanded
          ? "exit-fullscreen"
          : "fullscreen"
        : expanded
          ? "restore"
          : "maximize";
      maximize.innerHTML = windowControl(expandIcon, expandLabel);
    }
    widget.querySelector(".playground-sizebar").hidden =
      standalone || companionMinimized;
    if (!stageObserver) {
      bindReadingShortcut(widget);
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
    window.SiteCompanion.setVisible(
      !companionMinimized && !shouldDisableLive2D()
    );
    syncRenderLoop();
    syncCameraActivity();
    // Clamp after the stage has its new height, including after a rotation.
    constrainCompanionPosition(elements.widget);
    syncStageRenderer();

    return true;
  }

  function scheduleResponsiveSync() {
    if (resizeTimer) window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(function () {
      applyResponsiveSize();
      if (shouldRenderLive2D() && !application) initLive2D();
    }, 80);
  }

  // Use the existing mobile dock in the top layer so the conversation, model
  // and game keep their state. Reserve its space while it is out of flow.
  function bindReadingShortcut(widget) {
    var button = document.querySelector("[data-reading-playground]");
    if (!button || !button.showPopover || !window.IntersectionObserver) return;
    readingShortcut = button;
    var toolbar = document.querySelector(".classic-toolbar");
    var toolbarVisible = true, widgetVisible = false, openDock = null;
    function syncShortcut() {
      button.hidden = !openDock && (toolbarVisible || widgetVisible);
      button.setAttribute("aria-expanded", String(Boolean(openDock)));
      button.setAttribute("aria-label", openDock ? "Hide Playground panel" : "Show Playground panel");
    }
    function dismiss() {
      if (openDock && openDock.matches(":popover-open")) openDock.hidePopover();
    }
    var observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.target === toolbar) toolbarVisible = entry.isIntersecting;
        else widgetVisible = entry.isIntersecting;
      });
      syncShortcut();
    });
    observer.observe(toolbar);
    observer.observe(widget);
    button.addEventListener("click", function () {
      if (openDock) { dismiss(); return; }
      var dock = widget.closest("[data-companion-mobile-dock]");
      if (!dock) return;
      var footer = dock.parentElement;
      footer.style.minHeight = footer.offsetHeight + "px";
      dock.setAttribute("popover", "auto");
      openDock = dock;
      dock.addEventListener("toggle", function onToggle() {
        if (dock.matches(":popover-open")) return;
        dock.removeEventListener("toggle", onToggle);
        dock.removeAttribute("popover");
        footer.style.removeProperty("min-height");
        openDock = null;
        var bounds = widget.getBoundingClientRect();
        widgetVisible = bounds.bottom > 0 && bounds.top < innerHeight;
        syncShortcut();
        if (document.activeElement === document.body || dock.contains(document.activeElement))
          button.focus({ preventScroll: true });
      });
      dock.showPopover({ source: button });
      if (companionMinimized) setCompanionMinimized(false);
      syncShortcut();
      widget.querySelector("[data-companion-titlebar]").focus({ preventScroll: true });
    });
    widget.addEventListener("click", function (event) {
      if (event.target.closest("[data-companion-close], [data-companion-minimize], [data-companion-maximize]"))
        dismiss();
    }, true);
    document.addEventListener("site:before-content-replace", dismiss);
    document.addEventListener("site:live2d-toggle", function () {
      if (shouldDisableLive2D()) dismiss();
    });
    matchMedia("(min-width: 1000px)").addEventListener("change", function (event) {
      if (event.matches) dismiss();
    });
  }

  function bindResponsiveEvents() {
    if (window.__siteLive2DResponsiveBound) return;
    window.__siteLive2DResponsiveBound = true;
    window.addEventListener("resize", scheduleResponsiveSync);
    window.addEventListener("orientationchange", scheduleResponsiveSync);
    document.addEventListener("site:before-content-replace", function () {
      // Each page starts in its own dock, including after dragging on the previous page.
      companionPosition = null;
      companionSize = null;
      companionMaximized = false;
      restoredWindow = null;
      if (companionWidget) document.body.appendChild(companionWidget);
    });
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
    var display = getDisplayConfig();
    application = new window.PIXI.Application({
      view: elements.canvas,
      width: display.width,
      height: display.height,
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
    if (!currentModel || currentCharacterId !== selected || !shouldRenderLive2D()) {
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
    var character =
      getCharacter(characterId) || getCharacter(getDefaultCharacterId());
    if (!character || !shouldRenderLive2D()) return Promise.resolve();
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

  function ensureCharacterButton() {
    var menu = document.querySelector("[data-site-options-menu]");
    if (!menu) return null;

    var button = menu.querySelector("[data-live2d-character]");
    if (button) return button;

    button = document.createElement("button");
    button.type = "button";
    button.className = "site-options-fab__action";
    button.setAttribute("data-live2d-character", "true");
    button.lang = "ja";
    button.innerHTML =
      '<span class="site-options-fab__action-icon"><img width="32" height="32" alt=""></span><span class="site-options-fab__action-label"></span>';

    var live2dToggle = menu.querySelector("[data-live2d-toggle]");
    if (live2dToggle && live2dToggle.nextSibling) {
      menu.insertBefore(button, live2dToggle.nextSibling);
    } else {
      menu.appendChild(button);
    }

    return button;
  }

  function renderCharacterButton(button) {
    if (!button) return;

    var selected =
      getCharacter(getSelectedCharacterId()) ||
      getCharacter(getDefaultCharacterId());
    var name = window.CompanionStories.characters[selected.id].name;
    var label = "テーマ：" + name;
    var accessibleLabel = label + "。テーマを切り替える";

    button.hidden = isPageDisabled();
    button.setAttribute("aria-label", accessibleLabel);
    button.setAttribute("title", accessibleLabel);
    button.querySelector("img").src = window.SiteAssets.characterIcon(selected.id);
    button.querySelector(".site-options-fab__action-label").textContent = label;
  }

  function selectNextCharacter() {
    var characters = getCharacters();
    var selectedId = getSelectedCharacterId();
    var selectedIndex = 0;

    for (var i = 0; i < characters.length; i += 1) {
      if (characters[i].id === selectedId) selectedIndex = i;
    }

    var next = characters[(selectedIndex + 1) % characters.length];
    selectCharacter(next.id);
  }

  function selectCharacter(characterId, origin) {
    var character = getCharacter(characterId);
    if (!character) return;
    if (
      currentModel &&
      currentCharacterId === character.id &&
      getSelectedCharacterId() === character.id &&
      !companionWidget.classList.contains("is-loading")
    )
      return;
    var selectionGeneration = ++modelLoadGeneration;
    persistSelectedCharacter(character.id);
    syncCharacterTheme(character.id, origin);
    window.SiteCompanion.setCharacter(character.id);
    renderCharacterButton(ensureCharacterButton());
    clearInteractionMotion();
    stopLipSync();

    if (shouldRenderLive2D()) {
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
  }

  function bindCharacterButton() {
    Array.prototype.forEach.call(
      document.querySelectorAll("[data-classic-character]"),
      function (button) {
        if (button.getAttribute("data-classic-character-bound") === "true")
          return;
        button.setAttribute("data-classic-character-bound", "true");
        ["pointerenter", "focus"].forEach(function (type) {
          button.addEventListener(type, function () {
            preloadPortrait(button.getAttribute("data-classic-character"));
          });
        });
        button.addEventListener("click", function () {
          selectCharacter(button.getAttribute("data-classic-character"), button);
        });
      }
    );
    var button = ensureCharacterButton();
    if (!button) return;
    renderCharacterButton(button);

    if (button.getAttribute("data-live2d-character-bound") === "true") return;
    button.setAttribute("data-live2d-character-bound", "true");
    button.addEventListener("click", function (event) {
      event.preventDefault();
      selectNextCharacter();
    });
  }

  function initLive2D() {
    syncCharacterTheme(getSelectedCharacterId());
    syncVisibilityClass();
    bindCharacterButton();
    bindResponsiveEvents();
    bindFocusEvents();
    applyResponsiveSize();
    if (!shouldRenderLive2D()) {
      // Keep the pending completion attached while the renderer is hidden.
      // Character replacement, rather than visibility, cancels its motion.
      stopLipSync();
      return;
    }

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
        var elements = ensureWidget();
        if (elements) {
          window.SiteCompanion.setReady("error");
        }
        // Live2D is decorative; do not block the page if it fails.
      });
  }

  document.addEventListener("visibilitychange", applyResponsiveSize);
  document.addEventListener("site:companion-game", function (event) {
    companionGameActive = event.detail.active;
    applyResponsiveSize();
  });
  document.addEventListener("site:content-updated", initLive2D);
  document.addEventListener("site:live2d-toggle", function (event) {
    var detail = event.detail || {};
    if (detail.layoutChanged) companionPosition = null;
    if (detail.enabled) setCompanionMinimized(false);
    initLive2D();
    if (detail.enabled && detail.userInitiated && window.innerWidth < 1000) {
      requestAnimationFrame(function () {
        companionWidget.scrollIntoView({
          block: "center",
          behavior: "instant",
        });
        companionWidget
          .querySelector("[data-companion-titlebar]")
          .focus({ preventScroll: true });
      });
    }
  });

  // Start decoding the chosen portrait before the home entrance checks readiness.
  syncProfilePortrait(document.documentElement.dataset.live2dCharacter);
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initLive2D);
  } else {
    initLive2D();
  }
})();
