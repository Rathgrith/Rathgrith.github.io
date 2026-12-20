/* The receiver's lyric line (radio/lyrics.js mount(line)): bundled same-origin
 * LRC loading on an isolated origin, stale-response guards, source/redirect/
 * size/UTF-8 rejection and line states. Labels are invented, not lyrics. */
"use strict";
const assert = require("node:assert/strict");
const path = require("node:path");
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || "playwright");
const source = path.join(__dirname, "../assets/js/radio/lyrics.js");
(async () => {
  const browser = await chromium.launch({
    channel: "chrome",
    headless: true,
    args: ["--disable-gpu"],
  });
  try {
    const page = await browser.newPage();
    const requests = [],
      errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.route("**/*", (route) => {
      const url = new URL(route.request().url());
      requests.push(url.href);
      if (url.pathname === "/")
        return route.fulfill({
          contentType: "text/html",
          body: '<!doctype html><meta charset="utf-8"><span id=line></span>',
        });
      if (url.pathname === "/missing.lrc")
        return route.fulfill({ status: 404, body: "Not found" });
      if (url.pathname === "/redirect.lrc")
        return route.fulfill({
          status: 302,
          headers: { location: "https://other.test/lyrics.lrc" },
        });
      if (url.pathname === "/same-redirect.lrc")
        return route.fulfill({
          status: 302,
          headers: { location: "/a.lrc" },
        });
      if (url.pathname === "/untimed.lrc")
        return route.fulfill({
          contentType: "text/plain",
          body: "[ar:Example]\n[ti:Example]\nuntimed text",
        });
      if (url.pathname === "/intro.lrc")
        return route.fulfill({
          contentType: "text/plain",
          body: "[00:01.5]テスト一\n[00:03]テスト二\n[00:03]テスト訳",
        });
      return route.fulfill({
        contentType: "text/plain",
        body: `[00:00]${url.pathname}\n[00:02]<img src=x onerror=alert(1)>`,
      });
    });
    await page.goto("https://lyrics.test/");
    await page.evaluate(() => {
      window.fetches = [];
      const nativeFetch = window.fetch;
      window.fetch = (url, options) => {
        const call = { url: String(url), options };
        fetches.push(call);
        // Deliberately resolve even after abort to exercise stale-result guards.
        if (call.url.includes("/deferred"))
          return new Promise((resolve) => {
            call.resolve = (text) => resolve(new Response(text));
          });
        if (call.url.endsWith("/large-header.lrc"))
          return Promise.resolve(
            new Response("[00:00]small", {
              headers: { "Content-Length": "300000" },
            })
          );
        if (call.url.endsWith("/large-stream.lrc"))
          return Promise.resolve(
            new Response(
              new ReadableStream({
                start(controller) {
                  for (let i = 0; i < 5; i++)
                    controller.enqueue(new Uint8Array(50000).fill(65));
                  controller.close();
                },
              })
            )
          );
        if (call.url.endsWith("/invalid-utf8.lrc"))
          return Promise.resolve(
            new Response(new Uint8Array([0x5b, 0x30, 0x30, 0x3a, 0x30, 0x30, 0x5d, 0xff, 0xfe]))
          );
        return nativeFetch(url, options);
      };
    });
    await page.addScriptTag({ path: source });
    const line = page.locator("#line");
    const state = () => line.getAttribute("data-lyrics-state");
    await page.evaluate(() => {
      window.lrc = RadioLyrics.mount(document.querySelector("#line"));
    });
    assert.equal(await line.textContent(), "歌詞は未登録");
    assert.equal(await state(), "empty", "mount renders the empty state");

    const setTrack = (id, src) =>
      page.evaluate(([id, src]) => lrc.setTrack(id, src), [id, src]);
    const setTime = (t) => page.evaluate((t) => lrc.setTime(t), t);
    const displayed = (text) =>
      page.waitForFunction(
        (text) => document.querySelector("#line").textContent === text,
        text
      );
    const fetchCount = () => page.evaluate(() => fetches.length);
    const resolveDeferred = (suffix, text) =>
      page.evaluate(
        ([suffix, text]) =>
          fetches.find((call) => call.url.endsWith(suffix)).resolve(text),
        [suffix, text]
      );
    const wasAborted = (suffix) =>
      page.evaluate(
        (suffix) =>
          fetches.find((call) => call.url.endsWith(suffix)).options.signal
            .aborted,
        suffix
      );

    // Bundled loading: same-origin, no redirects, ready state, text-only.
    await setTrack("A", "/a.lrc#fragment");
    await displayed("/a.lrc");
    assert.equal(await state(), "ready");
    assert(
      await page.evaluate(
        () =>
          fetches[0].url === "https://lyrics.test/a.lrc" &&
          fetches[0].options.mode === "same-origin" &&
          fetches[0].options.redirect === "error"
      ),
      "same-origin, redirect-free request without the fragment"
    );
    await setTime(2.5);
    await displayed("<img src=x onerror=alert(1)>");
    assert.equal(await line.locator("img").count(), 0, "lyrics are text, never HTML");
    assert.equal(await line.getAttribute("title"), "<img src=x onerror=alert(1)>");
    await setTime(Number.NaN);
    await displayed("/a.lrc");

    // Intro marker before the first line, merged simultaneous lines, clock lookups.
    await setTrack("I", "/intro.lrc");
    await displayed("♪ 前奏");
    assert.equal(await state(), "ready");
    await setTime(1.5);
    await displayed("テスト一");
    await setTime(3.2);
    await displayed("テスト二\nテスト訳");
    assert.equal(await line.getAttribute("title"), "テスト二\nテスト訳");
    await setTime(0.4);
    await displayed("♪ 前奏");

    // Changing tracks resets to loading immediately and old time is discarded.
    await setTime(3.2);
    await setTrack("B", "/deferred-b.lrc");
    assert.equal(await line.textContent(), "歌詞を読み込み中…");
    assert.equal(await state(), "loading");
    await setTrack("C", "/c.lrc");
    await displayed("/c.lrc");
    assert(await wasAborted("/deferred-b.lrc"), "superseded request is aborted");
    await resolveDeferred("/deferred-b.lrc", "[00:00]stale B");
    await page.waitForTimeout(30);
    assert.equal(await line.textContent(), "/c.lrc", "previous track cannot replace current lyrics");
    assert.equal(await state(), "ready");

    // Same ID with a new source also invalidates the older request.
    await setTrack("C", "/deferred-c.lrc");
    await setTrack("C", "/c-second.lrc");
    await displayed("/c-second.lrc");
    assert(await wasAborted("/deferred-c.lrc"));
    await resolveDeferred("/deferred-c.lrc", "[00:00]old source");
    await page.waitForTimeout(30);
    assert.equal(await line.textContent(), "/c-second.lrc", "same ID with a new source wins");

    // A stale response cannot overwrite a later empty selection either.
    await setTrack("D", "/deferred-d.lrc");
    await setTrack("E", "");
    assert.equal(await line.textContent(), "歌詞は未登録");
    assert.equal(await state(), "empty");
    await resolveDeferred("/deferred-d.lrc", "[00:00]stale D");
    await page.waitForTimeout(30);
    assert.equal(await line.textContent(), "歌詞は未登録");
    assert.equal(await state(), "empty");

    // A stale failure cannot mark the newer track as failed.
    await setTrack("F", "/deferred-f.lrc");
    await setTrack("G", "/g.lrc");
    await displayed("/g.lrc");
    await page.evaluate(() =>
      fetches.find((call) => call.url.endsWith("/deferred-f.lrc")).resolve(new Uint8Array([0xff]))
    );
    await page.waitForTimeout(30);
    assert.equal(await state(), "ready");

    // Instrumentals / missing IDs request nothing.
    for (const [id, src] of [["H", ""], ["H", null], [null, "/h.lrc"], ["H", "   "]]) {
      const count = await fetchCount();
      await setTrack(id, src);
      assert.equal(await fetchCount(), count, `no request for ${id}/${src}`);
      assert.equal(await line.textContent(), "歌詞は未登録");
      assert.equal(await state(), "empty");
    }

    // Non-same-origin or credentialed sources are rejected before any request.
    for (const src of [
      "https://other.test/lyrics.lrc",
      "//other.test/lyrics.lrc",
      "http://lyrics.test/a.lrc",
      "https://user:pw@lyrics.test/a.lrc",
      "data:text/plain,[00:00]test",
      "javascript:void(0)",
      "blob:https://lyrics.test/abc",
    ]) {
      const count = await fetchCount();
      await setTrack(src, src);
      assert.equal(await fetchCount(), count, `${src} is rejected before any request`);
      assert.equal(await line.textContent(), "歌詞は未登録");
      assert.equal(await state(), "empty");
    }

    // Failed, redirected, oversized, non-UTF-8 or untimed files show an error.
    for (const src of [
      "/missing.lrc",
      "/redirect.lrc",
      "/same-redirect.lrc",
      "/large-header.lrc",
      "/large-stream.lrc",
      "/invalid-utf8.lrc",
      "/untimed.lrc",
    ]) {
      await setTrack("A", "/a.lrc");
      await displayed("/a.lrc");
      await setTrack(src, src);
      await page.waitForFunction(
        () => document.querySelector("#line").dataset.lyricsState === "error"
      );
      assert.equal(await line.textContent(), "歌詞を読み込めません", `${src} reports an error`);
      await setTime(5);
      assert.equal(await line.textContent(), "歌詞を読み込めません", `${src} keeps no previous lyrics`);
    }
    assert(
      requests.every((url) => new URL(url).origin === "https://lyrics.test"),
      "redirects never send lyrics requests to another origin: " + requests.join(" ")
    );
    assert.deepEqual(errors, []);
    console.log(
      "PASS: bundled same-origin loading, intro/merged/current lines, text-only rendering, track and source races, stale success/failure guards, empty/cross-origin/credential rejection, redirect/size/UTF-8/untimed errors and line states"
    );
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
