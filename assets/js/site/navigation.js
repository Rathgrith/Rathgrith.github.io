(function () {
  function updateNavigation() {
    // Compare resolved URLs so subpath deployments and secondary documents
    // do not accidentally select Home. Fragments designate sections of a page.
    var tabs = Array.from(document.querySelectorAll(".classic-navigation a[href]"));
    var path = window.location.pathname.replace(/\/index\.html$/, "/");
    var matching = tabs.filter(function (link) {
      return link.origin === location.origin && link.pathname === path;
    });
    var active = matching.find(function (link) { return link.hash && link.hash === location.hash; }) ||
      matching.find(function (link) { return !link.hash; });
    tabs.forEach(function (link) {
      if (link === active) link.setAttribute("aria-current", link.hash ? "location" : "page");
      else link.removeAttribute("aria-current");
    });
  }
  // Reuse the same index in the compact sticky slot before the article.
  function placePageIndex() {
    var rail = document.querySelector(".classic-profile-tools");
    var footer = document.querySelector("[data-mobile-page-index]");
    var index = document.querySelector(".classic-page-index");
    if (!rail || !footer || !index) return;
    var parent = window.innerWidth < 1000 ? footer : rail;
    var focused = index.contains(document.activeElement) ? document.activeElement : null;
    if (parent === rail) {
      var dock = rail.querySelector("[data-radio-dock]");
      if (index.parentNode !== rail || index.nextElementSibling !== dock)
        rail.insertBefore(index, dock);
    } else if (index.parentNode !== parent) parent.appendChild(index);
    if (focused && focused !== document.activeElement) focused.focus({ preventScroll: true });
    // Moving the index between rail and sticky slot changes its threshold.
    if (sectionGroups) sectionGroups.forEach(function (group) { group.threshold = null; });
  }
  // Phones: the strip's portrait and name appear only once the strip sticks,
  // when the profile card (with its own portrait) has scrolled away. The page
  // is moved by the row's height so the text under the strip stays put.
  var identityWatch = null;
  function watchIdentity() {
    if (identityWatch) identityWatch.disconnect();
    identityWatch = null;
    var strip = document.querySelector("[data-mobile-page-index]");
    if (!strip || !strip.querySelector(".classic-mobile-identity") || !window.IntersectionObserver) return;
    var portraits = strip.querySelector("template[data-identity-portraits]");
    if (portraits) portraits.replaceWith(portraits.content);
    // Stuck at its 8px inset, the strip pokes above a root inset by 9px.
    identityWatch = new IntersectionObserver(function (entries) {
      var entry = entries[entries.length - 1];
      var stuck = entry.intersectionRatio < 1 && entry.boundingClientRect.top <= 9 &&
        getComputedStyle(strip).position === "sticky";
      if (stuck === strip.classList.contains("is-stuck")) return;
      var root = document.scrollingElement || document.documentElement;
      var before = strip.offsetHeight;
      root.style.overflowAnchor = "none";
      strip.classList.toggle("is-stuck", stuck);
      var shift = strip.offsetHeight - before;
      if (shift) window.scrollBy(0, shift);
      requestAnimationFrame(function () { root.style.overflowAnchor = ""; });
    }, { rootMargin: "-9px 0px 0px 0px", threshold: [0, 1] });
    identityWatch.observe(strip);
  }
  document.addEventListener("site:content-updated", watchIdentity);
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", watchIdentity, { once: true });
  else watchIdentity();
  matchMedia("(max-width: 999px)").addEventListener("change", placePageIndex);
  document.addEventListener("site:content-updated", placePageIndex);
  document.addEventListener("DOMContentLoaded", placePageIndex);
  placePageIndex();
  // Each page index tracks its own current section after scroll or soft navigation.
  var sectionGroups = [];
  var scrollPending = false;
  function sectionThreshold(nav) {
    // From 1000px the window top is pinned; read past it (window-chrome.css).
    if (window.innerWidth >= 1000)
      return 80 + (parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--desk-top")) || 0);
    var compactIndex = nav.closest("[data-mobile-page-index], .classic-index-rail");
    if (compactIndex && getComputedStyle(compactIndex).position !== "sticky") compactIndex = null;
    var style = getComputedStyle(nav);
    if (!compactIndex && style.position === "sticky" && style.flexDirection === "row") compactIndex = nav;
    if (!compactIndex) return 80;
    var inset = parseFloat(getComputedStyle(compactIndex).top) || 8;
    return Math.max(96, inset + compactIndex.getBoundingClientRect().height + 16);
  }
  function revealActiveLink(group, active) {
    if (!active || group.active === active) return;
    group.active = active;
    var nav = group.nav;
    var item = active.link.getBoundingClientRect();
    var bounds = nav.getBoundingClientRect();
    var dx = 0, dy = 0;
    if (nav.scrollWidth > nav.clientWidth) {
      if (item.left < bounds.left) dx = item.left - bounds.left - 8;
      else if (item.right > bounds.right) dx = item.right - bounds.right + 8;
    }
    if (nav.scrollHeight > nav.clientHeight) {
      if (item.top < bounds.top) dy = item.top - bounds.top - 6;
      else if (item.bottom > bounds.bottom) dy = item.bottom - bounds.bottom + 6;
    }
    // Move only the index, preserving the document's reading position.
    if (dx || dy) nav.scrollBy({ left: dx, top: dy, behavior: "instant" });
  }
  // Scroll frames only read geometry, then write; thresholds are measured
  // once per layout (bind/resize) because they need computed styles.
  function updateArchive() {
    var remaining = document.documentElement.scrollHeight - window.innerHeight - window.scrollY;
    var atBottom = window.scrollY > 0 && remaining <= 2;
    var updates = sectionGroups.map(function (group) {
      var items = group.items;
      if (!items.length) return null;
      if (group.threshold == null) group.threshold = sectionThreshold(group.nav);
      var threshold = group.threshold;
      var tops = items.map(function (item) { return item.target.getBoundingClientRect().top; });
      var index = 0;
      tops.forEach(function (top, i) { if (top <= threshold) index = i; });
      if (atBottom) index = items.length - 1;
      // The final section can end at the bottom of the document before its
      // heading reaches the sticky index. Fill its strip over the reachable span.
      var end = index + 1 < tops.length ? tops[index + 1] : threshold + remaining;
      var fraction = (threshold - tops[index]) / Math.max(1, end - tops[index]);
      var percent = atBottom ? 100 : Math.round(Math.max(0, Math.min(1, fraction)) * 100);
      return { group: group, active: items[index], percent: percent };
    });
    updates.forEach(function (update) {
      if (!update) return;
      var group = update.group, active = update.active;
      if (group.active !== active) {
        group.items.forEach(function (item) {
          if (item === active) item.link.setAttribute("aria-current", "location");
          else item.link.removeAttribute("aria-current");
        });
        revealActiveLink(group, active);
      }
      if (group.progress !== update.percent) {
        group.nav.style.setProperty("--section-read", update.percent + "%");
        group.progress = update.percent;
      }
    });
  }
  function bindArchive() {
    sectionGroups = Array.from(
      document.querySelectorAll(".classic-year-navigation, .classic-page-index")
    ).map(function (nav) {
      var items = [];
      nav.querySelectorAll("a[href]").forEach(function (link) {
        link.removeAttribute("aria-current");
        var url;
        try {
          url = new URL(link.href, window.location.href);
        } catch (e) {
          return;
        }
        if (
          url.origin !== window.location.origin ||
          url.pathname !== window.location.pathname ||
          url.search !== window.location.search ||
          !url.hash
        ) return;
        var id = url.hash.slice(1);
        try {
          id = decodeURIComponent(id);
        } catch (e) {
          // A malformed fragment must not disable the rest of the index.
        }
        var target = document.getElementById(id);
        if (target) items.push({ link: link, target: target });
      });
      return { nav: nav, items: items, active: null };
    });
    updateArchive();
  }
  window.addEventListener(
    "scroll",
    function () {
      if (scrollPending) return;
      scrollPending = true;
      requestAnimationFrame(function () {
        updateArchive();
        scrollPending = false;
      });
    },
    { passive: true }
  );
  window.addEventListener("hashchange", updateArchive);
  window.addEventListener("hashchange", updateNavigation);
  document.addEventListener("site:anchor-navigated", updateNavigation);
  document.addEventListener("site:publications-filtered", updateArchive);
  window.addEventListener("resize", function () {
    sectionGroups.forEach(function (group) { group.active = null; group.threshold = null; });
    updateArchive();
  });
  document.addEventListener("DOMContentLoaded", bindArchive);
  document.addEventListener("site:content-updated", bindArchive);
  document.addEventListener("DOMContentLoaded", updateNavigation);
  document.addEventListener("site:content-updated", updateNavigation);
  updateNavigation();
  bindArchive();
})();
