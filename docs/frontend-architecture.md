# Frontend structure and regression checks

The site has one active visual system: the dark Nostalgia desktop, with Alice, Marisa and Patchouli palettes. It no longer loads Minimal Mistakes layout/reset styles, the earlier paper/glass redesign, the old standalone-gallery rules, jQuery navigation/lightbox plugins, or the old standalone music player. The companion has an opt-in FM receiver with native audio and optional PV sources in one shared catalog.

## Style ownership

`_data/frontend.yml` lists styles and scripts in an explicit dependency order, rendered by `_includes/head.html` and `_includes/asset-scripts.html`. The files are readable source, not generated override bundles.

| File | Owns |
| --- | --- |
| `icons.scss` | Font Awesome glyphs only; no theme layout imports |
| `classic-theme.css` | Three palettes, wallpaper, typeface and global stacking levels |
| `classic-base.css` | Reset, shared primitives, hidden/accessibility rules and original cursors |
| `classic-site.css` | Frame, header, profile, document typography, education, publications and responsive layout |
| `classic-widgets.css` | Options menu, bounded hover previews and pixel click feedback |
| `classic-loading.css` | Pixel-art character wind chimes and homepage entrance |
| `classic-pages.css` | Gallery collections, cards and archive layout |
| `classic-gallery-viewer.css` | Modal, original-image containment, controls and filmstrip |
| `classic-media-preview.css` | In-page portrait/PDF panel and Gallery artwork link |
| `classic-weather.css` | LCD weather terminal, dot-matrix world map, forecast plot and date panel |
| `classic-bgm.css` | Physical FM controls, optional station/PV window and synced local LRC panel |
| `classic-companion.css` | Floating window, scene, dialogue, panels, loading and viewport behavior |
| `classic-danmaku.css` | Companion arcade lobby, score HUD, playfield and pause/result screens |
| `classic-ornaments.css` | Full-resolution flat squadron insignia in document corners and companion panels |
| `classic-playground.css` | Standalone scene, fixed dialogue desk, radio and game composition |
| `classic-motion.css` | Shared short transitions and reduced-motion handling |

Shared motion uses `--motion-fast` (120ms), `--motion-ui` (180ms) and `--motion-panel` (240ms). Page changes crossfade through the browser's View Transition API; the existing document fade and directional heading settle remain the fallback. Same-origin full navigations also opt into crossfading where supported. The toolbar indicates a pending fetch. Modal panels enter over 240ms with a 10px rise and slight scale, then exit over 140ms while their backdrop fades. On scroll, the next heading draws its divider in pixel steps while the text stays in place. List entries settle by six pixels. Gallery prints gain colour inside stationary frames, with at most 72ms between the first and last start in a row. The active section link shows a segmented reading-progress line. Reduced motion keeps the active link highlight and immediately finishes pending panel closures without decorative animation.

Shared containers use palette-derived panel, rule and highlight tokens. Raised profile and photo frames contrast with recessed document and viewer surfaces. Education uses plain aligned rows; Awards and Services use ordinary bulleted lists. Publications have transparent rows separated by thin rules, with unframed previews and plain venue labels. Previews declare their source dimensions and load lazily; their height follows the adjacent text, while narrow rows use a compact 176×92px preview. The contained image cannot enlarge the text row. Container styling does not transform the rails or change the companion camera.

The native `hidden` attribute wins globally. The active styles do not depend on increasing `html.classic-root body.classic-site` specificity to defeat another template. Site options, companion, previews, modal and loading layers are ordered through theme variables. Each component uses small local layers within its own stacking context.

At 1000px the profile becomes a rail. Below that it sits above the document, and below 600px contacts move under the portrait. Desktop rails share `--classic-rail-width` (270–292px) inside the 1760px frame: the homepage companion sits below the left in-page index, and Gallery's sits below Collections in the right rail. The remaining width goes to the document or photographs. On the homepage and documents with an author sidebar, the profile scrolls away and the tools below it stay pinned until the end of the document. Gallery and Notes pin their section index and Playground together within the desktop grid. Long conversations and arcade readouts scroll inside the window, keeping the title and section links available. Short desktop screens use a compact collection index. On compact screens the companion has a home in the bottom dock. When both the page toolbar and dock scroll out of view, a Playground button opens the same window beside the current reading position. Escape or the button returns to the document. Independent compact/desktop visibility preferences survive resize and reload. Publication rows and education use container queries for their available content width.

The Notes archive keeps its local section links and desktop companion in a separate column. Subject and project lists follow their available reading width. On narrow screens the links move above the document and the companion docks below it. The homepage section index only appears on the homepage. The publications filter distinguishes the local list from the Google Scholar link. Script-free readers receive the full list and the reduced-motion preference selects a still frame for animated paper art.

Gallery cards always crop to 4:3, with five columns at 1280px and above and three/two/one columns on narrower screens. Each page load or soft navigation shuffles photographs within their collections in the browser before initializing the viewer; data files stay in their original order and no randomized order is persisted. Resizing preserves the current order, and the viewer follows the displayed sequence. The viewer and its placeholder always contain the original aspect ratio. The filmstrip eagerly loads its bounded thirteen-image neighborhood. Hover previews use fixed positioning clamped to the viewport, and do not participate in page overflow while hidden.

## Runtime ownership

- `site-assets.js` supplies the deployment mount path for dynamically created companion/game assets. `_includes/frontend-context.html` resolves the initial palette and cache version; `_data/characters.yml` provides portrait/model configuration. See [template customization](template-customization.md).

- `page-transition.js` replaces `#main`, updates metadata/history and dispatches `site:content-updated`. A newer navigation intent aborts the previous request; stale responses cannot replace a later click or browser Back. Same-page section links use native smooth scrolling, or an immediate jump with reduced motion, and focus the destination heading. Entry-specific history keys preserve distinct scroll positions when the same URL is revisited. It retains the existing widget, moves focus to the new main region, restores saved Back/Forward scroll positions immediately and falls back to a full navigation on errors or a different page shell. Page swapping does not wait for decorative animation.
- `classic-navigation.js` updates page tabs and reading/collection indexes. CSS pins the desktop tools within their grid columns. Below 1000px the homepage index moves before the article into a horizontal sticky bar; Gallery uses the same bar below 768px and on short landscape screens up to 999px wide. Scrollspy accounts for the top bar and keeps its active link horizontally visible without moving the document. The compact companion remains after the article. MathJax's startup hash positioning is disabled so late formula initialization cannot interrupt a section scroll.
- `site-options.js` owns the header menu. `live2d-toggle.js` owns separately persisted desktop/compact companion visibility preferences.
- `panel-motion.js` shares interruptible entry/exit timing across portrait/PDF, Gallery and World atlas dialogs. Controllers retain their content, scroll lock and focus until an exit finishes, and release them immediately during page replacement. Reopening cancels stale closure callbacks. Opening a panel also cancels an older pending page navigation. Preference changes and print settle active animations.
- `companion-dialogue.js` owns the dialogue state machine and persistent preferences; `companion-dialogues.js` contains writing and pure story selection. See [the companion guide](companion-system.md).
- `companion-voice-reactions.js` owns opt-in recorded interjections. Eighteen brief clips use emotion selection, a per-character cooldown and consecutive-repeat avoidance. Mouth articulation remains driven by the kana plan. See [voice sources](companion-voices.md).
- `companion-bgm.js` owns the opt-in FM receiver and the shared eight-song catalog in `data/companion-radio.js`. Local MP3 paths resolve against Jekyll's `data-audio-base`. Six vocal tracks have bundled LRC; two instrumentals leave lyrics empty. Video links include matching third-party uploads where noted in the library credits. No media source loads until Play/Unmute, and native audio does not open another window. Initial and subsequent tracks use a character-independent shuffle bag; Previous follows listening history.
- RADIO/PV mode changes retain the selected entry, stop the previous source and wait for Play. Missing sources display `PVのみ` or `RADIOのみ`; shuffled advancement skips unsupported entries. Only explicit PV playback loads YouTube's privacy-enhanced player, which remains visible in its nonmodal window. Closing that window stops PV; closing the station window keeps native audio playing. Minimize, hidden tabs and the arcade suspend either provider without changing listening intent or position. No play intent persists across visits. Source and optional distribution links remain click-only.
- `companion-radio-audio.js` adapts native HTML audio and applies a new track's cue after metadata, withholding the playing acknowledgement until its seek completes. Catalog `cueStarts` are energy-analysis suggestions, not verified choruses; the controller also chooses random interior passages, and clamps against decoded duration. Resume, manual seek and arcade return do not choose another cue. Original Japanese station introductions appear during track changes without delaying the media request.
- `companion-radio-signal.js` lazily owns the Web Audio graph. Looped, filtered RF static starts alongside the request and continues through loading or buffering; a playing acknowledgement crossfades noise out over 1.4 seconds and music in over 1.65 seconds. User volume remains on the media element, separate from the fade gain. A bounded loading watchdog and explicit pause/hide/game/mode/error transitions cancel noise. A real analyser drives the 32-band LCD spectrum (reduced-motion views update less often); PV music has no fabricated spectrum. A blocked audio context leaves native playback available. Battle audio uses its own mixer and settings.
- `companion-radio-lyrics.js` drives both the default deck’s two-line lyric screen and the full receiver from one parsed LRC and playback clock. The fixed-height deck screen follows seek, timing corrections, local imports and audio/PV changes even while the receiver is closed; clicking it opens the full lyric controls. It accepts a bundled same-origin LRC URL and optional local UTF-8 imports, following the selected provider's clock with half-second timing adjustment. Imports override the bundled source in that browser. Bundled text is not copied into localStorage; only its timing offset is retained. Requests enforce a 200KB limit, reject cross-origin URLs and redirects, and abort on track/source changes, manual imports and destruction. Generation checks prevent stale responses or open file pickers from replacing another song's lyrics. Audio and PV have separate LRC keys; bundled lyrics apply only to the local recording. Imported lyrics are limited to 200KB per file and 100KB total persistent storage. See `assets/music/radio/README.md`.
- Battle tracks and their measured beat maps live in `games/danmaku-score.js`; `CompanionBGM.getTrack` forwards to that catalog for compatibility. Radio selection never changes battle music. Current dBu recording provenance is in `assets/music/danmaku/README.md`; previous ensemble credits remain archived in `assets/music/companion/CREDITS.md`.
- `live2d-loader.js` owns Cubism/PIXI model lifecycle, half-body framing, motion and window movement. Model requests use a generation token so rapid switches cannot replace the current character with a stale result. Gaze uses the original page-wide SDK coordinate mapping. Only the dialogue rectangle smoothly returns it to neutral; menu/music controls and the rest of the page keep following. Touch and reduced-motion mode do not track. Playground tracks size, position and maximize/restore state independently; ResizeObserver rerenders the stage and budgets compact height from the controls and a fixed dialogue viewport. Choices never contribute to the camera dimensions.
- `games/danmaku-engine.js` / `danmaku-renderer.js` own the score-attack simulation and view; `danmaku-flower.js` / `danmaku-flower-renderer.js` own the two-field CPU duel. Both use `companion-danmaku.js` for one shared input/lifecycle controller, separate mode/assistance records and responsive Canvas sizing. The game uses `danmaku-audio.js` for independent, silent-by-default battle BGM and effect mixing from deterministic event hooks. The mounted game pauses the conversation renderer, music and typewriter; local pixel sprites keep it independent of remote Live2D availability. See [the game guide](danmaku-game.md).
- Before replacing `#main`, page navigation emits `site:before-content-replace`. The companion clears its dragged position and custom size and temporarily reparents to `body`, then moves to the destination page's dock. This retains the same canvas and weather instance. Weather refresh/location/cache behavior remains in `components/weather-widget.js`.
- `hover-photo-preview.js` uses one delegated pointer/focus lifecycle, clamps previews after scroll/resize, supports Escape dismissal and releases cached page references before a swap.
- `media-preview.js` opens full-size profile portraits, the CV and the Gallery fanbook in one native dialog outside `#main`. Images retain their full aspect ratio; PDFs use the browser's embedded viewer. Files load only on activation, and closing releases the image/frame, restores focus and keeps the reading position. The close button and backdrop dismiss the panel; Escape also works when focus is in the panel rather than inside the native PDF viewer, which owns its keyboard events. Modified clicks and script-free links retain direct-file navigation; Open original and Download remain available in the panel. Page swaps close and clear the retained dialog.
- `classic-motion.js` observes article content only and releases observers, pending frames and running animations before a page replacement. Focus stops motion on the relevant card; publication filtering emits `site:publications-filtered` without waiting for decoration.
- Publications, runtime and the gallery each keep their own small module. The profile card and Options open the Visitors tab of one native World atlas dialog outside the replaceable content. The weather terminal opens its Weather tab and supplies the same station coordinates, reading and request status. Both maps use the themed surface in `classic-weather.css`. The provider link and its original marker projection survive soft navigation. The production hostname controls activation.

Auxiliary conversation panels are centered, bounded sheets over the retained scene. The underlying scene is dimmed and inert while a panel is open; the model camera, dialogue and radio keep their geometry. Each sheet scrolls internally on short windows, traps keyboard focus and restores it when dismissed. History retains a bounded list; the arcade uses its own height budget.

All Playground windows keep dialogue text and choices in `.vn-dialogue-body`, an independently scrollable viewport below the nameplate. Compact floating windows reserve a 136–208px conversation box based only on window height; wide windows anchor the scene to the available window height beside the right-hand controls. New options and wrapping text cannot resize the scene or its Canvas backing size. Advancing to a new line resets only the dialogue scroll position. Docked conversations reserve 208px as well. The dialogue and player retain their heights across typing, ready and choice states; the radio dial never disappears to make room for options. `tests/playground-dialogue-layout.cjs` covers all authored branches, character changes, maximize/resize boundaries, wrapping options, camera and dialogue/player height invariance, and keyboard/pointer reachability. Coverage includes the default dock, three desktop maxima plus 619×700, 620×700 and 620×540 windows.

`games/danmaku-scroll.js` integrates decorative displacement independently of combat physics. Both game modes use each recording’s silent beat map, elapsed combat time and local pressure to smoothly adjust speed; per-character base speeds retain distinct pacing. Pauses and countdowns freeze the scenery, intermissions coast to rest, and round transitions preserve its offset. Reduced-motion rendering still freezes decorative movement. `tests/danmaku-scroll.cjs` verifies these transitions. `tests/danmaku-flower-presentation.cjs` exercises real Canvas C1–C4 effects for all nine pilot/CPU matchups, including the Patchouli palette path that formerly interrupted RAF.


## Running checks

Build Jekyll and serve `_site` first. Audio seeking checks need a server with HTTP byte-range support (Jekyll/WEBrick and GitHub Pages support this; Python’s basic `http.server` does not). Tests require Node and an installed Playwright module plus Chrome. `PLAYWRIGHT_MODULE` can point to an existing Playwright installation; otherwise Node resolves the regular `playwright` package. No Node tooling is required for the published site.

```sh
PREVIEW_URL=http://127.0.0.1:4100/ node tests/companion-bgm.cjs
PREVIEW_URL=http://127.0.0.1:4100/ node tests/companion-radio-audio.cjs
node tests/companion-radio-catalog.cjs
node tests/companion-radio-session.cjs
node tests/companion-radio-lyrics.cjs
node tests/companion-radio-lyrics-browser.cjs
PREVIEW_URL=http://127.0.0.1:4100/ node tests/companion-gaze.cjs
PREVIEW_URL=http://127.0.0.1:4100/ node tests/companion-camera.cjs
PREVIEW_URL=http://127.0.0.1:4100/ node tests/visitor-map.cjs
PREVIEW_URL=http://127.0.0.1:4100/ node tests/playground-window.cjs
PREVIEW_URL=http://127.0.0.1:4100/ node tests/companion-voice-reactions.cjs
node tests/companion-data.cjs
node tests/template-config.cjs
node tests/danmaku-engine.cjs
node tests/danmaku-flower.cjs
node tests/danmaku-scroll.cjs
PREVIEW_URL=http://127.0.0.1:4100/ node tests/danmaku-flower-presentation.cjs
PREVIEW_URL=http://127.0.0.1:4100/ node tests/danmaku-flower-browser.cjs
PREVIEW_URL=http://127.0.0.1:4100/ node tests/danmaku-audio.cjs
PREVIEW_URL=http://127.0.0.1:4100/ node tests/danmaku-audio-resilience.cjs
PREVIEW_URL=http://127.0.0.1:4100/ node tests/danmaku-browser.cjs
PREVIEW_URL=http://127.0.0.1:4100/ node tests/danmaku-presentation.cjs
PREVIEW_URL=http://127.0.0.1:4100/ node tests/loading-browser.cjs
PREVIEW_URL=http://127.0.0.1:4100/ node tests/site-browser.cjs
PREVIEW_URL=http://127.0.0.1:4100/ node tests/media-preview.cjs
PREVIEW_URL=http://127.0.0.1:4100/ node tests/page-panel-transitions.cjs
PREVIEW_URL=http://127.0.0.1:4100/ node tests/navigation-browser.cjs
PREVIEW_URL=http://127.0.0.1:4100/ node tests/anchor-navigation.cjs
node tests/frontend-motion.cjs
PREVIEW_URL=http://127.0.0.1:4100/ node tests/companion-browser.cjs
PREVIEW_URL=http://127.0.0.1:4100/ node tests/companion-resilience.cjs
PREVIEW_URL=http://127.0.0.1:4100/ node tests/companion-mobile.cjs
PREVIEW_URL=http://127.0.0.1:4100/ node tests/companion-camera.cjs
PREVIEW_URL=http://127.0.0.1:4100/ node tests/companion-lighting.cjs
PREVIEW_URL=http://127.0.0.1:4100/ node tests/companion-performance.cjs
```

Screenshots go to the system temporary directory by default; set `QA_OUTPUT` to retain them elsewhere. Software Chrome rendering is used for consistent captures on the development Mac.

Radio regression uses a real HTML audio fixture, a documented YouTube API double and a real AudioContext with a synthetic waveform for tuning/spectrum tests. These cover playback, mode changes, mute, errors, LRC, lifecycle, latest playback intent and 320/375/768/1440px layouts. The isolated lyric suite covers bundled/imported-source races, cancellation, persistence and response limits. The current catalog integrity check covers all eight tracks; the previous 13-track validation is historical and does not describe the current station rotation.

`tests/template-config.cjs` separately builds a customized project-subpath site and validates configuration in the rendered browser, including canonical URLs, app icons, optional modules, gallery links and all dynamic game artwork families. It leaves `_site` untouched.

Validated on 2026-10-08:

- 45 combinations: three themes at 15 widths from 320 to 1920px; no page overflow, square portraits, 28px contained school emblems, single-row navigation, bounded footer.
- Gallery at seven widths, all 110 thumbnail crops, full-size containment, keyboard navigation/focus, browser history, and useful static links with JavaScript disabled.
- Companion at twelve widths plus 600×360 landscape: docked dialogue has no vertical overflow, text and primary action remain visible, dock placement and detached window bounds stay correct, short floating settings panels scroll independently.
- All 228 Japanese everyday lines plus 102 acquaintance remarks, four affinity tiers, both response branches, day/night and seven fixed-date holiday groups; complete shuffle cycles, no adjacent repeats across cycles, independent contexts, and reachability of every added variant.
- Explicit per-line directions (including 18 existing quotations), all 15 rendered body poses and hand layers, Patchouli's reading angle, sustained facial expressions, and the latest-line motion queue. Desktop index/dock ordering also survives breakpoint changes.
- Saved affinity/text speed, per-character isolation, typewriter completion, minimized pause, auto stopping for choices, single instances across soft navigation, close/reopen and keyboard movement.
- Fresh mobile visits show the companion by default; the index precedes the article and the companion follows it. Separately saved desktop/mobile visibility, explicit closing, reload and soft-navigation retention are checked.
- Simulated model/CDN and weather failure, model retry, rapid character switching, blocked localStorage, reduced motion and the Halloween branch in the UI.
- Nine endless arcade matchups, three distinct shot types and patterns, growing density, collision/graze/strike rules, actual canvas output, keyboard/touch controls, result/retry/records, short landscape and seven playfield widths. Leaving the game restores the existing conversation.
- Browser checks observed no uncaught JavaScript errors or missing local assets. Remote models, weather and original photos still depend on their existing providers; failure behavior is tested separately from successful loading.

Manual review includes desktop views of all three characters, tablet/phone profile layouts, gallery cards and viewer, weather, settings, choices and short-window scrolling. These checks document tested coverage rather than a guarantee about every browser or third-party outage.

### Branching conversation checks

`tests/companion-branches.cjs` checks tree destinations, reachability, both question levels, affinity conclusions and kana coverage. `tests/companion-branches-browser.cjs` follows every authored path through the real UI and checks return controls, friend follow-ups, preserved context across menus, keyboard/auto behavior, stale-button cancellation and compact layouts.

`tests/companion-acting.cjs` checks facial persistence, emotional eyelids, speech articulation and paused/reduced-motion behavior. `tests/companion-expressions.cjs` captures all eight faces on each actual rig, checks parameter bounds and neutral restoration, and verifies that a closed consonant overrides the surprised resting mouth. Its screenshots provide a contact sheet for visual review at the docked scale.

### Standalone Playground

`/playground/` uses `_layouts/playground.html` and the shared `companion-runtime.html` include. It mounts the same conversation, radio and game components in a viewport-sized host, with a home link and an optional browser Fullscreen API button. The homepage navigation and embedded title bar link to this route via full navigation; crossing page shells never uses the partial-page swap.

Standalone visibility does not write either saved homepage visibility preference. Embedded docking, dragging and the existing 75% maximize behavior remain independent. `classic-playground.css` lays out the standalone workspace. Wider desktop layouts place the dialogue desk across the bottom of the window. With the receiver open, the instruments sit beside the scene. Folding it lets the scene use the full width. Tall desktop layouts can pair the receiver with the reading desk. Short landscape windows put the conversation alongside a sticky scene. Portrait phones and tablets show the cast, scene, conversation and tools in reading order. A native radio disclosure starts closed on smaller screens and retains playback when folded. Docked, floating and dedicated views all project the painted room, Live2D model, light and reaction marks in one uniformly scaled composition. The room covers every edge of the stage, and the vertical crop follows each character’s headwear. The physical radio keeps room for lyrics and touch controls. It stays stopped on entry and requires explicit playback; ordinary clicks or keys never start it. Standalone battle audio still defaults enabled. The standalone desk keeps long Japanese lines and branching replies within a stable reading area. Desktop dialogue uses 20px type and phones use 16px. Speaker, line and choice changes have finite, cancellable feedback. Reduced motion shows the line immediately. Menus are bounded, centered sheets over the dimmed scene; opening one does not change the dock or camera geometry. Shared choice styling removes the reading placeholder once options arrive while preserving the fixed outer dialogue height. Three small line-art ornaments in `assets/images/classic/ornaments/` follow the character theme and disappear when options or overflowing dialogue need the space. Both games have separate aspect-aware fields: score attack retains its vertical arena, Flower uses wider side-by-side fields, desktop stats occupy a side rail, and short landscape shares the battle title row with audio controls. Standalone only loads its required fonts, theme and component styles/scripts, omitting homepage navigation, gallery and MathJax assets. Choices support arrow/Home/End navigation, the dialogue signals remaining scroll, and modal panels trap Tab and restore focus on Escape. Both CSS and JS URLs carry the build timestamp, including during uncommitted local previews.

`tests/playground-page.cjs` covers seven viewports (320–1920px), both game modes, standalone enabled battle audio, fullscreen entry/exit, home/app navigation and browser back, and preserved hidden preferences. `QA_WIDTH` can select one viewport.

`tests/companion-camera.cjs` checks the actual room image, WebGL model registration, all four stage edges and render-buffer scale at DPR 1 and 2 in the standalone, docked and detached views.

Standalone design regression: `tests/playground-design.cjs` covers six portrait/landscape sizes, choice/camera/radio height invariance, keyboard navigation, focus traps, both game layouts and lean asset requests. `tests/playground-audio.cjs` tests explicit-only radio playback, native audio, BGM/SE output, radio/game exclusivity and manual mute persistence.

The weather terminal uses a compact, dark inset display tinted to each character, with a local Natural Earth dot-matrix map beside the current conditions. Clicking the map selects a location for the terminal and its atlas view. A pointer pick keeps its position under the cursor when the forecast arrives, including on a zoomed map. Temperature curves and precipitation bars use the next 24 available hourly Open-Meteo samples, with explicit missing-data states. The regional map fetches one batch of current conditions for 11 sample locations when a weather map becomes visible. Its labeled symbols use the same Touhou weather classification as the local reading, with one representative station per distinct name. The compact tag 細氷 keeps ダイヤモンドダスト in the tooltip and station details. Calendars update independently of API/cache age using the browser’s local civil date, the Japanese lunisolar table and Gensokyo season-year conversion; see [calendar rules and sources](weather-calendar.md).
