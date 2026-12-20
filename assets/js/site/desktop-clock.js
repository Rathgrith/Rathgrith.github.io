/* The taskbar keeps its own once-a-minute clock. Only the open calendar
   needs a second hand, and it always reads the browser's local time. */
(function () {
  "use strict";
  var clock = document.querySelector("[data-taskbar-clock]");
  if (!clock || clock.closest("button")) return;
  var tray = clock.closest(".classic-taskbar");
  var trigger = document.createElement("button");
  trigger.type = "button";
  trigger.className = "desk-clock-toggle";
  trigger.setAttribute("aria-label", "Date and time");
  clock.id = "desk-clock-readout";
  trigger.setAttribute("aria-describedby", clock.id);
  trigger.setAttribute("aria-haspopup", "dialog");
  trigger.setAttribute("aria-expanded", "false");
  clock.before(trigger);
  trigger.appendChild(clock);

  var panel, timer, month, lastDay;
  function part(selector) { return panel.querySelector(selector); }

  function build() {
    var ticks = "";
    for (var i = 0; i < 60; i++) {
      var major = i % 5 === 0;
      ticks += '<rect x="' + (major ? -1 : -0.5) + '" y="-43" width="' +
        (major ? 2 : 1) + '" height="' + (major ? 5 : 2) +
        '" transform="rotate(' + (i * 6) + ')"/>';
    }
    panel = document.createElement("section");
    panel.className = "desk-clock";
    panel.id = "desktop-date-time";
    panel.hidden = true;
    panel.dataset.clockPanel = "";
    panel.setAttribute("role", "dialog");
    panel.setAttribute("aria-labelledby", "desk-clock-title");
    panel.innerHTML =
      '<header><strong id="desk-clock-title">Date/Time</strong>' +
        '<button type="button" class="classic-caption-button" aria-label="Close" data-clock-close>' +
        '<svg viewBox="0 0 10 9" aria-hidden="true" shape-rendering="crispEdges"><path d="M2 1l6 7M8 1L2 8" fill="none" stroke="currentColor" stroke-width="2"/></svg></button>' +
      '</header>' +
      '<div class="desk-clock__body">' +
        '<fieldset><legend>Date</legend>' +
          '<div class="desk-clock__month">' +
            '<button type="button" aria-label="Previous month" data-step="-1"></button>' +
            '<span id="desk-clock-month" aria-live="polite"></span>' +
            '<button type="button" aria-label="Next month" data-step="1"></button>' +
          '</div>' +
          '<table aria-labelledby="desk-clock-month"><thead><tr>' +
            ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"]
              .map(function (day) { return '<th scope="col" abbr="' + day + '">' + day.slice(0, 2) + '</th>'; }).join("") +
          '</tr></thead><tbody></tbody></table>' +
        '</fieldset>' +
        '<fieldset><legend>Time</legend>' +
          '<svg class="desk-clock__dial" viewBox="-50 -50 100 100" aria-hidden="true">' +
            '<g shape-rendering="crispEdges">' + ticks +
              '<path data-hour d="M-2 5V-22L0-26L2-22V5Z"/>' +
              '<path data-minute d="M-1 7V-32L0-36L1-32V7Z"/>' +
              '<path data-second stroke="#bd3030" d="M0 10V-38"/>' +
              '<circle r="3"/></g></svg>' +
          '<time></time>' +
        '</fieldset>' +
      '</div>' +
      '<div class="desk-clock__foot"><span data-zone></span>' +
        '<button type="button" data-step="0">Today</button></div>';
    tray.appendChild(panel);
    trigger.setAttribute("aria-controls", panel.id);
    part("[data-clock-close]").addEventListener("click", function () { dismiss(true); });
    panel.querySelectorAll("[data-step]").forEach(function (button) {
      button.addEventListener("click", function () { changeMonth(Number(button.dataset.step)); });
    });
    panel.addEventListener("keydown", function (event) {
      if (event.ctrlKey || event.altKey || event.metaKey) return;
      var step;
      if (event.key === "ArrowLeft" || event.key === "PageUp") step = -1;
      else if (event.key === "ArrowRight" || event.key === "PageDown") step = 1;
      else if (event.key === "Home") step = 0;
      else if (event.key === "Escape") dismiss(true);
      else return;
      event.preventDefault();
      event.stopPropagation();
      if (step !== undefined) changeMonth(step);
    });
  }

  function changeMonth(step) {
    var now = new Date();
    month = step ? new Date(month.getFullYear(), month.getMonth() + step, 1)
      : new Date(now.getFullYear(), now.getMonth(), 1);
    part("#desk-clock-month").textContent = month.toLocaleDateString("en", { month: "long", year: "numeric" });
    var days = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
    var current = month.getMonth() === now.getMonth() && month.getFullYear() === now.getFullYear();
    var body = part("tbody");
    body.replaceChildren();
    for (var week = 0; week < 6; week++) {
      var row = body.insertRow();
      for (var col = 0; col < 7; col++) {
        var day = week * 7 + col - month.getDay() + 1;
        var cell = row.insertCell();
        if (day < 1 || day > days) continue;
        cell.textContent = day;
        if (current && day === now.getDate()) cell.setAttribute("aria-current", "date");
      }
    }
  }

  function tick() {
    clearTimeout(timer);
    if (panel.hidden || document.hidden) return;
    var now = new Date();
    if (now.toDateString() !== lastDay) {
      lastDay = now.toDateString();
      changeMonth(0);
      part("[data-zone]").textContent = Intl.DateTimeFormat().resolvedOptions().timeZone.replace(/_/g, " ");
    }
    var minutes = now.getMinutes() + now.getSeconds() / 60;
    part("[data-hour]").setAttribute("transform", "rotate(" + (now.getHours() * 30 + minutes / 2) + ")");
    part("[data-minute]").setAttribute("transform", "rotate(" + minutes * 6 + ")");
    part("[data-second]").setAttribute("transform", "rotate(" + now.getSeconds() * 6 + ")");
    part("time").textContent = now.toTimeString().slice(0, 8);
    timer = setTimeout(tick, 1000 - now.getMilliseconds());
  }

  function dismiss(restore) {
    if (!panel || panel.hidden) return;
    clearTimeout(timer);
    document.removeEventListener("visibilitychange", tick);
    panel.hidden = true;
    trigger.setAttribute("aria-expanded", "false");
    if (restore === true) trigger.focus({ preventScroll: true });
  }

  trigger.addEventListener("click", function () {
    if (!panel) build();
    if (!panel.hidden) return dismiss(true);
    document.dispatchEvent(new Event("site:dismiss-popups"));
    panel.hidden = false;
    trigger.setAttribute("aria-expanded", "true");
    lastDay = null;
    tick();
    document.addEventListener("visibilitychange", tick);
    part('[data-step="0"]').focus({ preventScroll: true });
  });
  trigger.addEventListener("keydown", function (event) {
    if (event.key === "Escape" && panel && !panel.hidden) dismiss(true);
  });
  function outside(event) {
    if (panel && !panel.hidden && !panel.contains(event.target) && !trigger.contains(event.target)) dismiss();
  }
  document.addEventListener("pointerdown", outside, true);
  document.addEventListener("focusin", outside);
  document.addEventListener("site:before-content-replace", dismiss);
  document.addEventListener("site:dismiss-popups", dismiss);
})();
