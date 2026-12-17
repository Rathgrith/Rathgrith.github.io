/* Run is a shortcut picker. The only possible actions are clicks on known
   desktop items. The input is never interpreted as a command or URL. */
(function () {
  "use strict";
  var launch = document.querySelector("[data-desktop-run]");
  if (!launch || !window.HTMLDialogElement) return;
  var desktop = matchMedia("(min-width: 1000px) and (min-height: 500px)");
  var dialog, input, list, message;
  var shortcuts = new Map();
  var selected = -1;
  var last = "";

  function build() {
    var icons = Array.from(document.querySelectorAll(".classic-desktop__icon"));
    ["home", "publications", "gallery", "cv", "weather", "arcade"].forEach(function (name) {
      var shortcut = icons.find(function (icon) {
        return icon.origin === location.origin &&
          (icon.dataset.floatOpen || icon.textContent.trim().toLowerCase()) === name;
      });
      if (shortcut) shortcuts.set(name, shortcut);
    });
    var clock = document.querySelector(".desk-clock-toggle");
    if (clock) shortcuts.set("clock", clock);

    dialog = document.createElement("dialog");
    dialog.className = "desk-run";
    dialog.dataset.runDialog = "";
    dialog.setAttribute("aria-labelledby", "desk-run-title");
    dialog.innerHTML =
      '<header><strong id="desk-run-title">Run</strong>' +
        '<button type="button" class="classic-caption-button" aria-label="Close" data-run-close>' +
          '<svg viewBox="0 0 10 9" aria-hidden="true" shape-rendering="crispEdges"><path d="M2 1l6 7M8 1L2 8" fill="none" stroke="currentColor" stroke-width="2"/></svg>' +
        '</button></header>' +
      '<form autocomplete="off">' +
        '<p id="desk-run-prompt">Type a desktop shortcut name or choose one from the list.</p>' +
        '<div class="desk-run__entry"><label for="desk-run-name">Open:</label>' +
          '<div class="desk-run__combo">' +
            '<input id="desk-run-name" role="combobox" aria-expanded="false" aria-controls="desk-run-list" aria-describedby="desk-run-prompt desk-run-error" spellcheck="false" maxlength="80" autofocus>' +
            '<button type="button" aria-label="Show shortcuts" aria-controls="desk-run-list" tabindex="-1" data-run-list></button>' +
            '<div id="desk-run-list" role="listbox" aria-label="Shortcuts" hidden></div>' +
          '</div></div>' +
        '<div id="desk-run-error" role="alert"></div>' +
        '<div class="desk-run__actions"><button type="submit">OK</button>' +
          '<button type="button" data-run-close>Cancel</button></div>' +
      '</form>';
    document.body.appendChild(dialog);
    input = dialog.querySelector("input");
    list = dialog.querySelector('[role="listbox"]');
    message = dialog.querySelector('[role="alert"]');
    var icon = launch.querySelector("img");
    if (icon) {
      dialog.querySelector("strong").prepend(icon.cloneNode());
      dialog.querySelector("p").prepend(icon.cloneNode());
    }
    shortcuts.forEach(function (target, name) {
      var option = document.createElement("div");
      option.id = "desk-run-" + name;
      option.setAttribute("role", "option");
      var image = target.querySelector("img");
      if (image) option.appendChild(image.cloneNode());
      option.append(name);
      option.addEventListener("click", function () {
        input.value = name;
        reset();
        input.focus();
      });
      list.appendChild(option);
    });

    dialog.querySelectorAll("[data-run-close]").forEach(function (button) {
      button.addEventListener("click", function () { dialog.close(); });
    });
    dialog.querySelector("[data-run-list]").addEventListener("click", function () {
      input.focus();
      if (list.hidden) highlight(0);
      else reset();
    });
    dialog.addEventListener("pointerdown", function (event) {
      if (!event.target.closest(".desk-run__combo")) reset();
    });
    input.addEventListener("input", reset);
    input.addEventListener("keydown", function (event) {
      if (event.isComposing) return;
      if (event.key === "ArrowUp" || event.key === "ArrowDown") {
        event.preventDefault();
        var step = event.key === "ArrowUp" ? -1 : 1;
        highlight(list.hidden ? (step === 1 ? 0 : shortcuts.size - 1) : selected + step);
      } else if (event.key === "Escape" && !list.hidden) {
        event.preventDefault();
        event.stopPropagation();
        reset();
      } else if (event.key === "Tab" && !list.hidden) {
        input.value = list.children[selected].textContent;
        reset();
      }
    });
    dialog.querySelector("form").addEventListener("submit", function (event) {
      event.preventDefault();
      var name = (selected === -1 ? input.value : list.children[selected].textContent).trim().toLowerCase();
      var target = shortcuts.get(name);
      if (!target) {
        message.textContent = "Choose a desktop shortcut from the list.";
        input.setAttribute("aria-invalid", "true");
        input.focus();
        input.select();
        return;
      }
      last = name;
      dialog.close();
      target.click();
    });
  }

  function reset() {
    selected = -1;
    list.hidden = true;
    input.setAttribute("aria-expanded", "false");
    input.removeAttribute("aria-activedescendant");
    input.removeAttribute("aria-invalid");
    message.textContent = "";
  }

  function highlight(index) {
    selected = (index + shortcuts.size) % shortcuts.size;
    list.hidden = false;
    input.setAttribute("aria-expanded", "true");
    Array.from(list.children).forEach(function (item, i) {
      item.setAttribute("aria-selected", String(i === selected));
    });
    var active = list.children[selected];
    input.setAttribute("aria-activedescendant", active.id);
    active.scrollIntoView({ block: "nearest" });
  }

  launch.hidden = false;
  launch.addEventListener("click", function () {
    if (!desktop.matches) return;
    if (!dialog) build();
    document.dispatchEvent(new Event("site:dismiss-popups"));
    launch.closest("details").open = false;
    document.querySelector(".classic-start__button").focus({ preventScroll: true });
    reset();
    input.value = last;
    dialog.showModal();
    input.select();
  });
  desktop.addEventListener("change", function () {
    if (!desktop.matches && dialog && dialog.open) dialog.close();
  });
})();
