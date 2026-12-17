(function () {
  var dialog = document.getElementById("media-preview");
  if (!dialog || !dialog.show || dialog.dataset.bound || !window.SiteFloatWindow) return;
  dialog.dataset.bound = "true";

  var title = document.getElementById("media-preview-title");
  var content = dialog.querySelector("[data-preview-content]");
  var status = dialog.querySelector("[data-preview-status]");
  var original = dialog.querySelector("[data-preview-original]");
  var download = dialog.querySelector("[data-preview-download]");
  var closeButton = dialog.querySelector("[data-preview-close]");
  var opener = null;
  var generation = 0;
  var task = window.SiteFloatWindow.registerDialog(dialog, close);

  function release() {
    if (window.SitePanelMotion) window.SitePanelMotion.cancel(dialog);
    task.release();
    generation += 1;
    // Removing the iframe also stops an unfinished PDF load.
    content.replaceChildren();
    content.removeAttribute("aria-busy");
    status.textContent = "";
    original.removeAttribute("href");
    download.removeAttribute("href");
    var previous = opener;
    opener = null;
    if (previous && previous.isConnected) previous.focus({ preventScroll: true });
  }

  function close(immediate) {
    function finish() {
      if (dialog.open) dialog.close();
      release();
    }
    if (dialog.open && !dialog.hidden && window.SitePanelMotion)
      window.SitePanelMotion.exit(dialog, finish, immediate === true);
    else finish();
  }

  function placeCentred(kind) {
    if (dialog.classList.contains("is-maximized")) return;
    var taskbar = document.querySelector(".classic-taskbar");
    var floor = window.innerHeight - (taskbar && getComputedStyle(taskbar).position === "fixed" ? taskbar.offsetHeight : 0);
    var width = Math.min(kind === "pdf" ? 1000 : 760, window.innerWidth - 24);
    var height = Math.min(kind === "pdf" ? 900 : 820, floor - 24);
    dialog.style.width = width + "px";
    dialog.style.height = height + "px";
    dialog.style.left = Math.round((window.innerWidth - width) / 2) + "px";
    dialog.style.top = Math.max(12, Math.round((floor - height) / 2)) + "px";
  }

  function open(anchor, url) {
    var kind = anchor.dataset.mediaPreview;
    var label = anchor.dataset.previewTitle || anchor.textContent.trim() || "Preview";
    opener = anchor;
    var current = ++generation;
    title.textContent = label;
    original.href = url.href;
    download.href = url.href;
    content.setAttribute("aria-busy", "true");
    status.textContent = kind === "pdf" ? "Loading PDF…" : "Loading image…";

    var media = document.createElement(kind === "pdf" ? "iframe" : "img");
    if (kind === "pdf") {
      media.title = label + " PDF";
      // Keep browser-native page navigation, search, zoom and text selection.
      if (!url.hash) url.hash = "view=FitH";
    } else {
      media.alt = label;
      media.decoding = "async";
    }
    media.addEventListener("load", function () {
      if (current !== generation) return;
      content.setAttribute("aria-busy", "false");
      status.textContent = kind === "pdf" ? "PDF document" : "Full-size image";
    });
    media.addEventListener("error", function () {
      if (current !== generation) return;
      content.setAttribute("aria-busy", "false");
      status.textContent = "Preview unavailable. Open or download the original below.";
    });
    content.replaceChildren(media);
    // Non-modal: the page keeps its scroll position, rails and taskbar.
    task.show();
    placeCentred(kind);
    if (window.SitePanelMotion) window.SitePanelMotion.enter(dialog);
    closeButton.focus({ preventScroll: true });
    // No full-size images or PDFs are requested until the link is activated.
    media.src = url.href;
  }

  document.addEventListener("click", function (event) {
    if (event.defaultPrevented || event.button !== 0 || event.ctrlKey ||
        event.metaKey || event.shiftKey || event.altKey) return;
    var anchor = event.target.closest("a[data-media-preview]");
    if (!anchor || anchor.hasAttribute("download") ||
        (anchor.target && anchor.target !== "_self") ||
        !/^(image|pdf)$/.test(anchor.dataset.mediaPreview)) return;
    var url;
    try { url = new URL(anchor.href); } catch (error) { return; }
    if (url.origin !== location.origin || !/^https?:$/.test(url.protocol)) return;
    event.preventDefault();
    open(anchor, url);
  }, true);

  dialog.addEventListener("keydown", function (event) {
    if (event.key !== "Escape") return;
    event.preventDefault();
    close();
  });
  dialog.addEventListener("cancel", function (event) {
    event.preventDefault();
    close();
  });
  dialog.addEventListener("close", function () {
    // An older queued close event must not clear a newly opened preview.
    if (!dialog.open && !dialog.hidden) release();
  });
  document.addEventListener("site:before-content-replace", function () {
    opener = null;
    close(true);
  });
  window.addEventListener("popstate", function () { close(true); });
})();
