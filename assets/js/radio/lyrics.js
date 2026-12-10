/* The receiver's lyric line: bundled same-origin LRC files (radio/catalog.js)
   follow the playback clock. parse/indexAt are pure and tested in Node. */
(function (global) {
  "use strict";
  var FILE_LIMIT = 200 * 1024;
  function bytes(text) {
    return new TextEncoder().encode(text).length;
  }
  function parse(text) {
    if (typeof text !== "string") throw new TypeError("LRC must be text");
    if (bytes(text) > FILE_LIMIT) throw new RangeError("LRC exceeds 200 KB");
    var lines = [],
      offset = 0;
    text = text.replace(/^\uFEFF/, "");
    text.split(/\r?\n|\r/).forEach(function (row) {
      var meta = /^\s*\[offset:\s*([+-]?\d+)\s*\]\s*$/i.exec(row);
      if (meta) {
        offset = Math.max(-3600000, Math.min(3600000, Number(meta[1])));
        return;
      }
      var times = [],
        pattern = /\[(\d{1,4}):([0-5]?\d)(?:[.:](\d{1,3}))?\]/g;
      var lyric = row
        .replace(pattern, function (_, minutes, seconds, fraction) {
          times.push(
            Number(minutes) * 60 +
              Number(seconds) +
              Number((fraction || "").padEnd(3, "0")) / 1000
          );
          return "";
        })
        .trim();
      if (!lyric || !times.length) return;
      // Untimed headers are ignored; lyric content remains plain text, never HTML.
      times.forEach(function (time) {
        lines.push({ time: time, text: lyric });
      });
    });
    lines.sort(function (a, b) {
      return a.time - b.time;
    });
    var merged = [];
    lines.forEach(function (line) {
      // Positive LRC offset advances the lyric display, per the LRC convention.
      var time = Math.max(0, line.time - offset / 1000),
        last = merged[merged.length - 1];
      if (last && last.time === time) {
        if (last.text.split("\n").indexOf(line.text) === -1)
          last.text += "\n" + line.text;
      } else merged.push({ time: time, text: line.text });
    });
    return { lines: merged, offset: offset };
  }
  function indexAt(lines, time) {
    var lo = 0,
      hi = lines.length;
    while (lo < hi) {
      var mid = (lo + hi) >>> 1;
      if (lines[mid].time <= time) lo = mid + 1;
      else hi = mid;
    }
    return lo - 1;
  }
  // mount(line): line shows the current lyric (or 前奏 / 間奏 / a load state).
  function mount(line) {
    var document = line.ownerDocument;
    var source = "",
      lines = [],
      time = 0,
      shown = null,
      generation = 0,
      pending = null,
      loadState = "empty";
    function render() {
      var index = indexAt(lines, time);
      var text = lines.length
        ? index < 0
          ? "♪ 前奏"
          : lines[index].text
        : loadState === "loading"
          ? "歌詞を読み込み中…"
          : loadState === "error"
            ? "歌詞を読み込めません"
            : "歌詞は未登録";
      if (text !== shown) {
        shown = text;
        line.textContent = text;
        line.title = text;
      }
      line.dataset.lyricsState = loadState;
    }
    // Same-origin http(s) URLs only; no credentials, no fragment.
    function sourceURL(value) {
      if (typeof value !== "string" || !value.trim()) return "";
      try {
        var url = new URL(value, document.baseURI);
        if (!/^https?:$/.test(url.protocol) || url.origin !== document.location.origin ||
            url.username || url.password)
          return "";
        url.hash = "";
        return url.href;
      } catch (_) {
        return "";
      }
    }
    async function load(url, token) {
      var request = (pending = new AbortController());
      try {
        var response = await global.fetch(url, { signal: request.signal, mode: "same-origin", redirect: "error" });
        if (!response.ok || Number(response.headers.get("Content-Length")) > FILE_LIMIT || !response.body)
          throw new Error("Invalid lyrics response");
        var reader = response.body.getReader(),
          decoder = new TextDecoder("utf-8", { fatal: true }),
          size = 0,
          text = "";
        try {
          while (true) {
            var chunk = await reader.read();
            if (chunk.done) break;
            size += chunk.value.byteLength;
            if (size > FILE_LIMIT) throw new RangeError("LRC exceeds 200 KB");
            text += decoder.decode(chunk.value, { stream: true });
          }
          text += decoder.decode();
        } finally {
          reader.releaseLock();
        }
        var parsed = parse(text);
        if (token !== generation) return;
        if (!parsed.lines.length) throw new Error("No timed lyrics");
        lines = parsed.lines;
        loadState = "ready";
      } catch (_) {
        request.abort();
        if (token !== generation) return;
        loadState = "error";
      } finally {
        if (pending === request) pending = null;
      }
      render();
    }
    function setTrack(id, url) {
      var next = id ? sourceURL(url) : "";
      generation++;
      if (pending) pending.abort();
      pending = null;
      source = next;
      lines = [];
      time = 0;
      loadState = source ? "loading" : "empty";
      render();
      if (source) load(source, generation);
    }
    render();
    return {
      setTrack: setTrack,
      setTime: function (seconds) {
        time = Number.isFinite(seconds) ? Math.max(0, seconds) : 0;
        render();
      },
    };
  }
  var api = { mount: mount, parse: parse, indexAt: indexAt };
  global.RadioLyrics = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
