# Frontend structure and regression checks

The site has one active visual system: the dark Nostalgia desktop, with Alice, Marisa and Patchouli palettes. It no longer loads Minimal Mistakes layout/reset styles, the earlier paper/glass redesign, the old standalone-gallery rules, jQuery navigation/lightbox plugins, or the old standalone music player. Every page carries an opt-in FM receiver with native audio (see [radio and apps](apps.md)).

## Style ownership

`_data/frontend.yml` lists styles and scripts in an explicit dependency order, rendered by `_includes/head.html` and `_includes/asset-scripts.html`. The files are readable source, not generated override bundles.

| File | Owns |
| --- | --- |
| `icons.scss` | Font Awesome glyphs only; no theme layout imports |
| `theme.css` | Three palettes (accent plus a per-character night hue that tints every surface), the shared desktop backdrop (window glow, 8px twill), typeface and global stacking levels |
| `base.css` | Reset, shared primitives, hidden/accessibility rules and original cursors |
| `site.css` | Frame, header, profile, document typography, education, publications and responsive layout |
| `widgets.css` | Options menu, bounded hover previews and pixel click feedback |
| `loading.css` | Win98 marquee loading bar and homepage entrance |
| `pages.css` | Gallery collections, cards and archive layout |
| `gallery-viewer.css` | Modal, original-image containment, controls and filmstrip |
| `media-preview.css` | Free Win98 portrait/PDF window and Gallery artwork link |
| `weather.css` | The weather terminal in Win98 group boxes (reading, four values and calendar beside the dot-matrix world map, forecast plot across the foot), the shared map surface and its station seals |
| `radio.css` | The 幻想郷ラジオ FM tuner (`#site-radio`): an LCD with station frequency, scrolling title, lyric line and a theme-coloured LED spectrum over a dial with its needle; a Win98 trackbar and raised keys; the app buttons |
| `rail.css` | The page rails: the sticky profile rail, the profile card's icon toolbar, one panel of Win98 group boxes (the index or collections, and the radio), and the short-screen folds that keep each rail free of a scrollbar at full portrait size from 1280×720 up |
| `danmaku.css` | The arcade window (`#site-arcade`): lobby, score HUD, playfield, pause/result screens; its layout uses container queries on the window body |
| `ornaments.css` | Full-resolution flat squadron insignia in document corners |
| `window-chrome.css` | Win98 title bars, taskbar, Start menu, pinned window edges, wallpaper, compact identity and shared window controls |
| `desktop-shell.css`, `desktop-icons.css` | Main window placement, drag outline, context menus and desktop shortcut layout |
| `float-tasks.css`, `desktop-clock.css`, `desktop-run.css` | App tasks, calendar, analog clock and the Run dialog |
| `motion.css` | Shared short transitions, page cross-fades, the palette iris and reduced-motion handling |

Shared motion uses `--motion-fast` (120ms), `--motion-ui` (180ms) and `--motion-panel` (240ms). Page changes crossfade through the browser's View Transition API; the existing document fade and directional heading settle remain the fallback. Same-origin full navigations also opt into crossfading where supported. The toolbar indicates a pending fetch. Modal panels enter over 240ms with a 10px rise and slight scale, then exit over 140ms while their backdrop fades. On scroll, the next heading draws its divider in pixel steps while the text stays in place. List entries settle by six pixels. Gallery prints gain colour inside stationary frames, with at most 72ms between the first and last start in a row. The active section link shows a segmented reading-progress line. Reduced motion keeps the active link highlight and immediately finishes pending panel closures without decorative animation.

Shared containers use palette-derived panel, rule and highlight tokens. Raised profile and photo frames contrast with recessed document and viewer surfaces. Education uses plain aligned rows; Awards and Services use ordinary bulleted lists. Publications have transparent rows separated by thin rules, with unframed previews and plain venue labels. Previews declare their source dimensions and load lazily; their height follows the adjacent text, while narrow rows use a compact 176×92px preview. The contained image cannot enlarge the text row. Container styling does not transform the rails or change the companion camera.

The native `hidden` attribute wins globally. The active styles do not depend on increasing `html.classic-root body.classic-site` specificity to defeat another template. Site options, app windows, previews, modal and loading layers are ordered through theme variables. Each component uses small local layers within its own stacking context.

At 1000px the profile becomes a rail. Below that it sits above the document, and below 600px contacts move under the portrait. Desktop rails share `--classic-rail-width` (270–292px) inside the 1760px frame: the homepage radio sits below the left in-page index, and Gallery's below Collections in the right rail. The remaining width goes to the document or photographs. On the homepage and documents with an author sidebar, the profile and the tools below it stay pinned until the end of the document. On compact screens the radio follows the document. Publication rows and education use container queries for their available content width.

Pages with `section_index` front matter keep their local section links and the radio in a separate column; on narrow screens the links move above the document and the radio follows it. The homepage section index only appears on the homepage. The publications filter distinguishes the local list from the Google Scholar link. Script-free readers receive the full list and the reduced-motion preference selects a still frame for animated paper art.

Gallery cards always crop to 4:3, with five columns at 1280px and above and three/two/one columns on narrower screens. Each page load or soft navigation shuffles photographs within their collections in the browser before initializing the viewer; data files stay in their original order and no randomized order is persisted. Resizing preserves the current order, and the viewer follows the displayed sequence. The viewer and its placeholder always contain the original aspect ratio. The filmstrip eagerly loads its bounded thirteen-image neighborhood. Hover previews use fixed positioning clamped to the viewport, and do not participate in page overflow while hidden.

## Runtime ownership

- `site/assets.js` supplies the deployment mount path for dynamically created character icons and arcade assets. `_includes/frontend-context.html` resolves the initial palette and cache version; `_data/characters.yml` provides portrait/model configuration. See [template customization](customization.md).

- `site/page-transition.js` replaces `#main`, updates metadata/history and dispatches `site:content-updated`. A newer navigation intent aborts the previous request; stale responses cannot replace a later click or browser Back. Same-page section links use native smooth scrolling, or an immediate jump with reduced motion, and focus the destination heading. Entry-specific history keys preserve distinct scroll positions when the same URL is revisited. It retains the radio dock, moves focus to the new main region, restores saved Back/Forward scroll positions immediately and falls back to a full navigation on errors or a different page shell. Page swapping does not wait for decorative animation.
- `site/navigation.js` updates page tabs and reading/collection indexes. CSS pins the desktop tools within their grid columns. Below 1000px the homepage index moves before the article into a horizontal sticky bar; Gallery uses the same bar below 768px and on short landscape screens up to 999px wide. Scrollspy accounts for the top bar and keeps its active link horizontally visible without moving the document. The compact radio remains after the article. On phones the sticky strip's identity row (portrait, name, role) appears only while the strip is stuck, and the page is moved by the row's height so the text stays put. MathJax's startup hash positioning is disabled so late formula initialization cannot interrupt a section scroll.
- `site/options.js` owns the header menu. `site/character-theme.js` owns the palette choice (localStorage `site-live2d-character`), the iris swap from a theme button, the profile portrait and the theme buttons (taskbar Quick Launch, options menu), and emits `site:character-change`.
- `radio/dock.js` places the receiver (`RadioReceiver.mount(dock)`) on every page, in `[data-radio-dock]` from 1000px or `[data-radio-dock-mobile]` below, with ✦ / ☀ buttons that open the app windows. It moves to `body` across soft navigation, so a playing station keeps playing. See [radio and apps](apps.md).
- `site/ascii-motion.js` plays small original ASCII animations: a piece draws one frame of characters for time t into a grid, shown in a `<pre>`. Pieces play only while on screen, with the tab open and their own `active()` test passing, at 8–10 fps; reduced motion shows one still frame. `site/wallpaper-motion.js` overlays the desktop's ASCII portrait on the same character grid: a slow glint for everyone, Alice's drifting snow, Marisa's twinkling stars and shooting star, Patchouli's rising seven-day glyphs; it plays only while the portrait is uncovered.
- `site/rail-fit.js` fits each pinned desktop rail to the window's height instead of letting it scroll (a fitted rail hides its scrollbar, so a frame of overflow never narrows it): while a rail is taller than the space, it folds its least important parts in order (the Gallery's photo counts, the tuner's lyric line, then its dial, tighter spacing, more compact navigation, the location line, the link toolbar; page navigation itself never folds) and, only on very short windows, shrinks the portrait. The folds are listed in the rail's `data-rail-fold` for `rail.css`.
- `site/float-window.js` owns the app windows: `[data-float-open]` controls and `?open=arcade|weather` links open them; `SiteFloatWindow.register(id, app)` supplies a title, icon, initial size (or `fit: true` for a window as tall as its content) and `mount`/`open`/`close`. `danmaku/window.js` registers the arcade and loads `arcade_scripts` (the `#arcade-scripts` manifest) on first open; `weather/window.js` registers the weather terminal, moving the page's hidden instrument into the window. The retired `/playground/` URL redirects home (`?open=danmaku` → `?open=arcade`).
- `site/panel-motion.js` shares interruptible entry/exit timing across portrait/PDF, Gallery and World atlas dialogs. Controllers retain their content, scroll lock and focus until an exit finishes, and release them immediately during page replacement. Reopening cancels stale closure callbacks. Opening a panel also cancels an older pending page navigation. Preference changes and print settle active animations.
- `radio/receiver.js` owns the opt-in FM receiver strip: title, synced lyric line, signal meter, seek, previous / play / next and mute, with a visually hidden status line announcing station introductions and errors. The eight-song catalog lives in `radio/catalog.js`; local MP3 paths resolve against Jekyll's `data-audio-base`. Six vocal tracks have bundled LRC; two instrumentals leave lyrics empty. No media source loads until Play/Unmute. Initial and subsequent tracks use a character-independent shuffle bag; Previous follows listening history. Volume persists in localStorage (`site-companion-bgm-volume`). Hidden tabs and an open arcade run rest the station without changing listening intent or position; no play intent persists across visits.
- `radio/audio.js` adapts native HTML audio and applies a new track's cue after metadata, withholding the playing acknowledgement until its seek completes. Catalog `cueStarts` are energy-analysis suggestions, not verified choruses; the controller also chooses random interior passages, and clamps against decoded duration. Resume, manual seek and arcade return do not choose another cue.
- `radio/signal.js` lazily owns the Web Audio graph. Looped, filtered RF static starts alongside the request and continues through loading or buffering; a playing acknowledgement crossfades noise out over 1.4 seconds and music in over 1.65 seconds. User volume remains on the media element, separate from the fade gain. A bounded loading watchdog and explicit pause/hide/game/error transitions cancel noise. A real analyser drives the 32-band LCD spectrum (reduced-motion views update less often). A blocked audio context leaves native playback available. Battle audio uses its own mixer and settings.
- `radio/lyrics.js` drives the lyric line from the bundled same-origin LRC and the playback clock. Requests enforce a 200KB limit, reject cross-origin URLs and redirects, and abort on track changes; generation checks keep a stale response from replacing another song's lyrics. See `assets/music/radio/README.md`.
- Battle tracks and their measured beat maps live in `danmaku/score.js`; Radio selection never changes battle music. Current dBu recording provenance is in `assets/music/danmaku/README.md`.
- `danmaku/engine.js` / `danmaku/renderer.js` own the score-attack simulation and view; `danmaku/flower.js` / `danmaku/flower-renderer.js` own the two-field CPU duel. Both use `danmaku/arcade.js` for one shared input/lifecycle controller, separate mode/assistance records and responsive Canvas sizing. The game uses `danmaku/audio.js` for independent, silent-by-default battle BGM and effect mixing from deterministic event hooks. The mounted game pauses the conversation renderer, music and typewriter; local pixel sprites keep it independent of remote Live2D availability. See [the game guide](danmaku.md).
- Before replacing `#main`, page navigation emits `site:before-content-replace`. The radio dock temporarily reparents to `body`, then moves to the destination page's slot, so playback continues. Weather refresh/location/cache behavior remains in `weather/widget.js`.
- `site/photo-hover-preview.js` uses one delegated pointer/focus lifecycle, clamps previews after scroll/resize, supports Escape dismissal and releases cached page references before a swap.
- `site/media-preview.js` opens full-size profile portraits, the CV and the Gallery fanbook in one non-modal native dialog outside `#main`: a free Win98 window that opens centred above the taskbar, drags by its title bar, resizes from its corner and never locks or moves the page beneath it. Images retain their full aspect ratio; PDFs use the browser's embedded viewer. Files load only on activation, and closing releases the image/frame, restores focus and keeps the reading position. The close button dismisses the window (clicking the page beside it does not); Escape also works when focus is in the window rather than inside the native PDF viewer, which owns its keyboard events. Modified clicks and script-free links retain direct-file navigation; Open original and Download remain available in the panel. Page swaps close and clear the retained dialog.
- `site/motion.js` observes article content only and releases observers, pending frames and running animations before a page replacement. Focus stops motion on the relevant card; publication filtering emits `site:publications-filtered` without waiting for decoration.
- Publications, runtime and the gallery each keep their own small module. The profile card and Options open the Visitors tab of one native World atlas dialog outside the replaceable content. The weather terminal opens its Weather tab and supplies the same station coordinates, reading and request status. Both maps use the themed surface in `weather.css`. The provider link and its original marker projection survive soft navigation. The production hostname controls activation.



`danmaku/scroll.js` integrates decorative displacement independently of combat physics. Both game modes use each recording’s silent beat map, elapsed combat time and local pressure to smoothly adjust speed; per-character base speeds retain distinct pacing. Pauses and countdowns freeze the scenery, intermissions coast to rest, and round transitions preserve its offset. Reduced-motion rendering still freezes decorative movement. `tests/danmaku-scroll.cjs` verifies these transitions. `tests/danmaku-flower-presentation.cjs` exercises real Canvas C1–C4 effects for all nine pilot/CPU matchups, including the Patchouli palette path that formerly interrupted RAF.


## Desktop interaction

On screens at least 1000px wide and 500px high, the title bar moves the document window. Its lower right grip resizes it. The page stays in the browser's normal scroll flow. `site/window-chrome.js` measures the visible edges for scrolling and pinned rails and preserves the reading position when minimized. Closing the main window leaves the desktop running. Double-click a shortcut, use Enter or open Start to bring the page back.

- `site/desktop-shell.js` provides menus on the desktop, shortcuts, title bars and tasks. Shift+F10 opens the keyboard menu. Move and Size accept arrow keys, Ctrl for one-pixel increments, Enter to commit and Escape to cancel. The article keeps its browser menu. The status bar shows link destinations.
- `site/desktop-icons.js` lets a drag reorder the shortcut column. Minimize the page to place icons freely. Positions are local to the browser. Arrange Icons resets them and Line Up Icons snaps them to the grid.
- `site/float-window.js` manages focus, stacking and task buttons for the weather terminal, arcade and media dialog. Minimizing pauses a running game and keeps a loaded PDF mounted. Switching to a compact screen restores minimized apps. Closing the media dialog releases the document.
- `site/desktop-run.js` activates an existing shortcut from the Start menu. It recognizes home, publications, gallery, cv, weather, arcade and clock. `site/desktop-clock.js` opens a local calendar and analog clock from the tray.

## Running checks

Build Jekyll and serve `_site` first. Audio seeking checks need a server with HTTP byte-range support (Jekyll/WEBrick and GitHub Pages support this; Python’s basic `http.server` does not). Tests require Node and an installed Playwright module plus Chrome. `PLAYWRIGHT_MODULE` can point to an existing Playwright installation; otherwise Node resolves the regular `playwright` package. No Node tooling is required for the published site.

```sh
node tests/radio-catalog.cjs
node tests/radio-session.cjs
node tests/radio-lyrics.cjs
node tests/radio-lyrics-browser.cjs
PREVIEW_URL=http://127.0.0.1:4100/ node tests/visitor-map.cjs
PREVIEW_URL=http://127.0.0.1:4100/ node tests/app-windows.cjs
PREVIEW_URL=http://127.0.0.1:4100/ node tests/desktop-shell.cjs
PREVIEW_URL=http://127.0.0.1:4100/ node tests/desktop-icons.cjs
PREVIEW_URL=http://127.0.0.1:4100/ node tests/desktop-clock.cjs
PREVIEW_URL=http://127.0.0.1:4100/ node tests/desktop-run.cjs
PREVIEW_URL=http://127.0.0.1:4100/ node tests/float-tasks.cjs
PREVIEW_URL=http://127.0.0.1:4100/ node tests/radio-dock.cjs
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
PREVIEW_URL=http://127.0.0.1:4100/ node tests/radio-mobile.cjs
```

Screenshots go to the system temporary directory by default; set `QA_OUTPUT` to retain them elsewhere. Software Chrome rendering is used for consistent captures on the development Mac.

Radio regression uses a real HTML audio fixture, a documented YouTube API double and a real AudioContext with a synthetic waveform for tuning/spectrum tests. These cover playback, mode changes, mute, errors, LRC, lifecycle, latest playback intent and 320/375/768/1440px layouts. The isolated lyric suite covers bundled/imported-source races, cancellation, persistence and response limits. The current catalog integrity check covers all eight tracks; the previous 13-track validation is historical and does not describe the current station rotation.

`tests/template-config.cjs` separately builds a customized project-subpath site and validates configuration in the rendered browser, including canonical URLs, app icons, optional modules, gallery links and all dynamic game artwork families. It leaves `_site` untouched.

Validated on 2026-10-08:

- 45 combinations: three themes at 15 widths from 320 to 1920px; no page overflow, square portraits, 28px contained school emblems, single-row navigation, bounded footer.
- Gallery at seven widths, all 110 thumbnail crops, full-size containment, keyboard navigation/focus, browser history, and useful static links with JavaScript disabled.
- Nine endless arcade matchups, three distinct shot types and patterns, growing density, collision/graze/strike rules, actual canvas output, keyboard/touch controls, result/retry/records, short landscape and seven playfield widths. Leaving the game restores the existing conversation.
- Browser checks observed no uncaught JavaScript errors or missing local assets. Remote models, weather and original photos still depend on their existing providers; failure behavior is tested separately from successful loading.

Manual review includes desktop views of all three characters, tablet/phone profile layouts, gallery cards and viewer, weather, settings, choices and short-window scrolling. These checks document tested coverage rather than a guarantee about every browser or third-party outage.

### App windows

`tests/app-windows.cjs` checks the lazy arcade, every entry point (radio dock, desktop icon, Start menu, `?open=`), dragging, maximize/restore, the front window, soft-navigation survival, close with focus return, the `/playground/` redirect and full-screen phones. `tests/radio-dock.cjs` checks that pages load no companion runtime and that the rails fit at full portrait size. The `danmaku-*` and `weather-*` browser tests open their windows.

### Weather terminal

The weather terminal uses the desktop's own Win98 dress (etched group boxes, sunken readouts, the character's accent for the reading), with a local Natural Earth dot-matrix map beside the current conditions. A wide window sets the reading, its four values and the calendar in a column beside the map, the forecast across the foot; narrower windows stack. The window fits its height to the content. Clicking the map selects a location for the terminal and its atlas view. A pointer pick keeps its position under the cursor when the forecast arrives, including on a zoomed map. Temperature curves and precipitation bars use the next 24 available hourly Open-Meteo samples, with explicit missing-data states. The regional map fetches one batch of current conditions for 11 sample locations when a weather map becomes visible. Its labeled symbols use the same Touhou weather classification as the local reading, with one representative station per distinct name. The compact tag 細氷 keeps ダイヤモンドダスト in the tooltip and station details. Calendars update independently of API/cache age using the browser’s local civil date, the Japanese lunisolar table and Gensokyo season-year conversion; see [calendar rules and sources](weather-calendar.md).
