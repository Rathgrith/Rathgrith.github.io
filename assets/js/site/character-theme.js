/* The character palette on every page: the saved choice, the iris swap from a
   theme button, the profile portrait and every theme control (taskbar Quick
   Launch, options menu). The Playground (companion/live2d-loader.js) loads the
   matching model on "site:character-change". */
(function () {
  var storageKey = "site-live2d-character";
  var config = window.__siteCharacters || { characters: [], defaultCharacter: "alice" };
  var root = document.documentElement;

  function list() {
    return config.characters;
  }
  function get(id) {
    for (var i = 0; i < config.characters.length; i += 1)
      if (config.characters[i].id === id) return config.characters[i];
    return null;
  }
  function fallbackId() {
    if (get(config.defaultCharacter)) return config.defaultCharacter;
    return config.characters.length ? config.characters[0].id : "alice";
  }
  function selected() {
    var stored = "";
    try {
      stored = localStorage.getItem(storageKey) || "";
    } catch (e) {
      // Storage may be unavailable; the page attribute still holds the palette.
    }
    if (get(stored)) return stored;
    var current = root.getAttribute("data-live2d-character");
    return get(current) ? current : fallbackId();
  }

  function syncProfilePortrait(id) {
    document.querySelectorAll(".author__avatar-link").forEach(function (link) {
      var template = link.querySelector("template");
      if (!template) return;
      var image = link.querySelector(":scope > img");
      if (link.dataset.avatarCharacter === id) {
        if (!image) link.appendChild(template.content.cloneNode(true));
      } else if (image) image.remove();
    });
  }
  function portraitReady(limit) {
    var link = document.querySelector('.author__avatar-link[data-avatar-character="' + root.getAttribute("data-live2d-character") + '"]');
    var image = link && link.querySelector(":scope > img");
    if (!image || (image.complete && image.naturalWidth) || !image.decode) return Promise.resolve();
    return Promise.race([
      image.decode().catch(function () {}),
      new Promise(function (resolve) { setTimeout(resolve, limit); }),
    ]);
  }
  // Warm the portrait a visitor is about to choose.
  function preloadPortrait(id) {
    var link = document.querySelector('.author__avatar-link[data-avatar-character="' + id + '"]');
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

  function apply(id) {
    root.setAttribute("data-live2d-character", id);
    syncProfilePortrait(id);
    document.querySelectorAll("[data-classic-character]").forEach(function (button) {
      button.setAttribute("aria-pressed", String(button.getAttribute("data-classic-character") === id));
    });
    renderOptionsButton();
  }
  // A palette chosen from a theme button opens from that button as a soft iris
  // (motion.css). Other callers, reduced motion and older browsers swap at once.
  function withThemeIris(origin, change) {
    if (
      !origin || !document.startViewTransition || document.hidden ||
      matchMedia("(prefers-reduced-motion: reduce)").matches ||
      root.hasAttribute("data-theme-iris")
    ) {
      change();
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
      // Hold the snapshot until the new portrait can paint (at most 400ms), so
      // the portrait opens with its palette instead of popping in afterwards.
      transition = document.startViewTransition(function () {
        change();
        return portraitReady(400);
      });
    } catch (error) {
      root.removeAttribute("data-theme-iris");
      change();
      return;
    }
    transition.finished.finally(function () {
      root.removeAttribute("data-theme-iris");
      pickFeedback(origin);
    });
  }

  function select(id, origin) {
    if (!get(id)) return;
    var changed = id !== root.getAttribute("data-live2d-character");
    try {
      localStorage.setItem(storageKey, id);
    } catch (e) {
      // The choice still applies to this page.
    }
    if (changed) withThemeIris(origin, function () { apply(id); });
    else apply(id);
    document.dispatchEvent(new CustomEvent("site:character-change", { detail: { id: id, origin: origin || null } }));
  }
  function next() {
    var characters = list(), id = selected(), index = 0;
    for (var i = 0; i < characters.length; i += 1) if (characters[i].id === id) index = i;
    select(characters[(index + 1) % characters.length].id);
  }

  // The options menu (site/options.js) carries a button that cycles the theme.
  function renderOptionsButton() {
    var menu = document.querySelector("[data-site-options-menu]");
    if (!menu) return;
    var button = menu.querySelector("[data-theme-cycle]");
    if (!button) {
      button = document.createElement("button");
      button.type = "button";
      button.className = "site-options-fab__action";
      button.setAttribute("data-theme-cycle", "");
      button.lang = "ja";
      button.innerHTML = '<span class="site-options-fab__action-icon"><img width="32" height="32" alt=""></span><span class="site-options-fab__action-label"></span>';
      button.addEventListener("click", function (event) {
        event.preventDefault();
        next();
      });
      menu.prepend(button);
    }
    var character = get(selected());
    var label = "テーマ：" + character.name;
    button.setAttribute("aria-label", label + "。テーマを切り替える");
    button.title = label + "。テーマを切り替える";
    button.querySelector("img").src = window.SiteAssets.characterIcon(character.id);
    button.querySelector(".site-options-fab__action-label").textContent = label;
  }

  function bind() {
    document.querySelectorAll("[data-classic-character]").forEach(function (button) {
      if (button.dataset.classicCharacterBound) return;
      button.dataset.classicCharacterBound = "true";
      ["pointerenter", "focus"].forEach(function (type) {
        button.addEventListener(type, function () {
          preloadPortrait(button.getAttribute("data-classic-character"));
        });
      });
      button.addEventListener("click", function () {
        select(button.getAttribute("data-classic-character"), button);
      });
    });
    apply(selected());
  }

  window.SiteCharacterTheme = {
    list: list, get: get, selected: selected, select: select, next: next,
    renderOptions: renderOptionsButton,
  };
  // Start decoding the chosen portrait before the home entrance checks readiness.
  syncProfilePortrait(root.getAttribute("data-live2d-character"));
  document.addEventListener("site:content-updated", bind);
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", bind, { once: true });
  else bind();
})();
