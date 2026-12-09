# Playground conversation companion

The Playground page (`/playground/`) hosts a local, scripted visual-novel system. It needs no chat API, API key or backend. The existing Cubism models and Japanese quotations are retained; the new dialogue is original fan writing, not an official script or a reproduction of a game scene.

## Where it lives

- Only `/playground/` (`_layouts/playground.html`) loads the companion runtime: Live2D, dialogue, arcade and weather (`companion_scripts` in `_data/frontend.yml`). Its window fills the viewport above the taskbar on screens at least 840×700; the caption offers Home, Fullscreen and Minimize (which folds the page into the taskbar like the site window).
- Every other page carries only the radio dock (`radio_scripts`, `companion/radio-dock.js`): the receiver strip in the page rail from 1000px (homepage profile rail, Gallery rail, section-index rails) and after the document on phones. It keeps the signal meter, lyric line, play/skip/mute controls and seek bar; the station window, volume slider and credits stay on the Playground page. Two buttons in its control row open `/playground/?open=danmaku` and `/playground/?open=weather`, which open the arcade or the weather panel on arrival. One dock outlives soft navigation, so a playing station keeps playing from page to page. These pages request no model, PIXI or arcade code.
- The Playground tab, Start menu entry and desktop icon simply go to `/playground/`.
- Theme switching (taskbar Quick Launch, the options menu) is shared: `site/character-theme.js` stores the choice, repaints the page and the profile portrait, and emits `site:character-change`, on which the Playground loads the matching model.

## Controls

- A single zoomed inner surface scales fonts, icons, controls, weather, FM controls, game and pixel effects together. Wide windows place the scene beside the dialogue, FM receiver and controls. Stage/canvas geometry uses logical coordinates; Live2D increases rendering resolution with the visual scale. The canvas is rerendered without aspect distortion.
- Wide layouts show replies beside the actor. On a narrow screen the row beneath the camera grows to fit the displayed replies. Long passages scroll within the dialogue area. After three seconds of inactivity, the reply menu folds and the actor returns to the resting expression. Hovering over a reply, focusing it by keyboard or holding a touch keeps it visible. Leaving it starts a fresh three-second interval. 選択 restores the same replies. The 会話 settings can keep the menu open.
- Click the dialogue / press Enter or Space while it is focused to complete typing or continue. The primary button does the same. Auto waits for reading time, and never chooses a response for the visitor.
- 話題: today/holiday, research/craft, three character-specific branching topics, friends, rest, weather, and original-game quotations. 友人のこと opens a character picker, with 別の人 returning to it. 履歴 shows the current character's completed lines from this visit (80 entries across characters, bounded in memory).
- 設定: each character has an independent 0–100 affinity slider. Tiers are 初対面 (0–24), 顔なじみ (25–49), 信頼 (50–74), 内緒話 (75–100). Branch responses use the tier at the time of the choice, then add its authored 0–2 points. Manually edited values affect new topics and subsequent choices.
- Each character has three new topic trees about daily life, outings and danmaku, with character-specific labels and writing. Each opens with three questions; every answer offers two different follow-ups, then a conclusion with controls to return to that topic or choose another. Across the cast this gives 81 authored choices and 54 conclusions. Nine conclusions have four affinity-specific versions, selected using affinity before the incoming choice adds its points. Ordinary conversations offer direct topic suggestions when they finish; acquaintance remarks offer もう少し聞かせて and 別の人のこと. Auto never selects a response. Menu browsing preserves the pending branch, and stale/double-clicked options cannot advance twice.
- Text speed supports slow, standard, fast, instant. Dialogue, choices, loading/error states, weather controls and standalone window commands are in Japanese. No subtitle, source, help or topic metadata is displayed. 環境光・撮影効果 toggles the lighting and camera effects. 効果の強さ sets their intensity from 0–100% (default 75%). These preferences and affinity are stored in `site-companion-v1` in localStorage, with in-memory fallbacks if storage is unavailable. Automatic dialogue advance starts off on each visit.
- The bottom **非想天則** strip shows temperature and the current weather; expanding it reveals location/time, a compact dial, measurements, pixel refresh/location controls and Open-Meteo attribution. The panel shares the companion's font and all three palettes, with one title bar. Weather-only styles live in `weather.css`. Location access occurs only after its explicit location button is pressed. The default is West Midlands. Weather failures do not prevent dialogue.


## FM radio

The **BGM：** receiver starts silent in RADIO mode. Play/Unmute plays a local MP3 through native HTML audio without opening another window. The title opens the shared eight-song catalog, selected from files supplied by the site owner. The first station and subsequent rotation are shuffled independently of the character; Previous follows listening history. Character changes preserve the current track and position.

**PV** shows the same catalog without contacting YouTube. Each song has a corresponding video upload; the source notes distinguish official releases from the two matching fan uploads. Switching modes keeps the selected song, stops the preceding source and waits for another Play. The player keeps its availability fallback for future catalog changes. Pressing Play in PV loads a visible privacy-enhanced YouTube player. Closing the PV window stops it; closing native audio's station window leaves the audio playing. Minimize, closing Playground, a hidden tab or the arcade pauses either mode. Returning resumes only an existing play request; a new visit never starts playback automatically.

Short original Japanese introductions appear during station changes. Audio begins loading immediately alongside continuous, locally synthesized FM noise. The static lasts through loading and the initial seek; once real playback is ready, noise fades away over 1.4 seconds while the song fades in over 1.65 seconds. New tracks enter at a random interior position or a catalog energy-analysis candidate. These candidates are heuristic energetic passages, not hand-verified choruses. Pause/resume, arcade handoff and manual seeking preserve the listener's position. The receiver shows 選局中… and an amber lamp while tuning. Noise follows volume/mute, cancels on pause or suspension, and stops on a bounded load failure. Its audio generation is guarded against stale context-resume callbacks. A real 32-band spectrum reads the media/noise audio path; optional PV playback has no fabricated waveform. Native playback remains available when Web Audio cannot run.

Bundled UTF-8 LRC files load from the same origin for the six vocal recordings and follow the actual MP3 clock; the two instrumentals do not request missing lyrics. An imported LRC overrides the supplied file in that browser. Timing adjustments persist; imported files never leave the browser. Source changes and imports cancel pending lyric requests, which reject external URLs, redirects and files over 200KB.

Audio/PV have separate lyric keys because video introductions, edits and reissues can differ. Bundled lyrics belong to the local recording and are not automatically applied to PV; PV accepts its own LRC and timing adjustment. Mode changes restart rather than claim a time-aligned handoff. Available publisher captions remain part of the optional YouTube player.

See [radio files, credits and version notes](../assets/music/radio/README.md). The arcade uses its three supplied dBu recordings and independent music/effect switches; radio selection never changes its soundtrack. [Battle-music credits](../assets/music/danmaku/README.md) remain separate.

## Scene and dialogue design

The dialogue contains 228 Japanese everyday/holiday/affinity lines, 102 original acquaintance remarks, 117 branching-conversation lines and 18 unchanged game quotations: 465 lines total. The first expansion added 129 everyday variants and 84 acquaintance lines while retaining the original text. The branching expansion adds nine topic trees with two stages of selectable questions and character-specific answers, rather than only more randomized alternatives. Greetings and branch replies still follow four affinity tiers; craft and rest alternatives preserve complete two-line sequences. Time, season, weather and all seven holiday groups have alternatives.

During a visit, each character/topic/context uses an independent shuffled bag. Every variant plays once before that pool reshuffles, with no immediate repeat across the cycle boundary. Choice responses also rotate within their current affinity tier. Holiday lines keep priority over time-of-day, and visiting another character or topic cannot consume an unrelated pool. This session-only variation is not saved to localStorage. Calls to the pure story builder without a picker retain the original deterministic behavior.

The friends menu contains 34 speaker/subject entries covering 22 distinct characters or groups, with three complete remarks per entry. It includes established friends, acquaintances and former opponents; the wording does not imply that everyone is a close friend. Less familiar subjects receive restrained impressions of observed abilities, interviews or specific encounters. [Acquaintance research and writing boundaries](#companion-acquaintance-dialogue) documents each addition against original-work transcripts.

| Speaker | Subjects |
| --- | --- |
| Alice (10) | Marisa, Patchouli, Reimu, Sakuya, the Three Fairies of Light, Youmu, Yuyuko, Yukari, Suika, Aya |
| Marisa (14) | Reimu, Alice, Patchouli, Sakuya, Remilia, Rinnosuke, Nitori, Kosuzu, Sanae, Youmu, Reisen, Aya, Satori, Utsuho |
| Patchouli (10) | Remilia, Sakuya, Meiling, Marisa, Alice, Reimu, Suika, Aya, Tenshi, Iku |

Voice guidance: Marisa alternates casual contractions, teasing questions and endings such as ぜ / だぜ / だな / だろ. These are hand-edited where the Japanese grammar supports them, never appended automatically. Alice uses measured feminine endings, rhetorical questions and occasional sharp remarks; Patchouli uses shorter assertions, dry corrections and the familiar レミィ when speaking of Remilia. Preserve variation rather than forcing a catchphrase into every sentence. New remarks remain fan writing; the original-game quotation data is not rewritten.

The Playground shares the homepage type stack for headings, dialogue, names and controls. Latin text uses locally hosted W95FA and Japanese text uses the system Gothic fallback. The pixel-art loader and arcade canvas use Fusion Pixel 12px. Its upstream licenses are in `assets/fonts/fusion-pixel/`.

Fixed-date observances follow the visitor's local calendar: January 1–3, February 14, March 3, July 7, October 31, December 24–25, December 31. New-year greetings take priority over time-of-day; other days use morning/night/seasonal lines. There is no fabricated lunar-calendar date calculation. Weather dialogue uses the existing observed phase; missing observations produce an explicit unknown-weather line.

Character research references (background context, not copied new dialogue):
- [Alice's home and doll workshop](https://thwiki.cc/玛格特洛依德邸)
- [Marisa's official-setting reference index](https://thwiki.cc/雾雨魔理沙/一设资料)
- [Patchouli's profile](https://thwiki.cc/帕秋莉·诺蕾姬)
- [Alice’s Scarlet Weather Rhapsody dialogue index](https://thwiki.cc/游戏对话:东方绯想天/爱丽丝·玛格特洛依德)
- [Scarlet Weather Rhapsody: Marisa's Japanese dialogue](https://thbwiki.cc/游戏对话:东方绯想天/雾雨魔理沙/中日对照)
- [Scarlet Weather Rhapsody: Patchouli's Japanese dialogue](https://thbwiki.cc/游戏对话:东方绯想天/帕秋莉·诺蕾姬/中日对照)
- [Alice relationship index, including the fairy visits](https://en.touhouwiki.net/wiki/Alice_Margatroid#Relationships)
- [Patchouli relationship index](https://en.touhouwiki.net/wiki/Patchouli_Knowledge#Relationships)
- [Nitori relationship index](https://en.touhouwiki.net/wiki/Nitori_Kawashiro#Relationships)

The remarks are new writing, not copied winning quotes. Metadata and research notes stay here, outside the game UI.

The three empty-room backgrounds were made with the built-in imagegen tool. [All final prompts](../assets/images/scenes/PROMPTS.md) are stored with the scene PNGs. The close-up preserves the existing Live2D model, motion, expression, blink and breathing logic. The room, rig, lighting and reactions share one 16:9 composition that uniformly covers the actual stage. Each character has a vertical crop anchor to preserve their headwear. A few pixels of overscan keep the blurred painting opaque at all four edges. On the dedicated page the reading desk moves alongside the scene when placing it below would crop the shoulders; a short screen can scroll the controls independently of the visible scene. The camera keeps its framebuffer and model instance through dialogue and reply transitions. A fixed guide keeps the eyes and mouth clear of the reply menu at every stage size. Only an explicit blush or surprise briefly brings the portrait 4% closer or 3% farther away. Each accent eases back within 1.9 seconds on the existing PIXI ticker. The embedded and dedicated views share small crosshairs at the four thirds intersections (no lines across the face) and a location label, with no frame ornaments or lens controls. The face stays sharp at f/2 using the tracked eyes and mouth. Legacy manual settings are ignored. The room breathes between registered f/2 and f/1.4 images generated from the original painting by `scripts/render-companion-aperture.py`. Alice’s atelier has icy blue and lavender sparks, Marisa’s workshop has rising amber embers, and silver-violet dust drifts down through Patchouli’s library. The scene pauses its animated effects offscreen and in other panels. Reduced motion keeps the f/2 exposure still.

The painted room receives the weather tint behind the Live2D canvas. A single PIXI filter lights the portrait using three sources anchored to the room. The deformed eye and shoulder meshes guide an approximation of surface direction for the head and clothes. Alice’s moving doll has its own head volume. Alice receives blue window light, warm desk light and a faint reflection from the violet rug. Marisa’s lantern and wooden workbench light her from the left and below, with cooler light from the opposite window. Patchouli’s high window, shelf candles and desk crystal light the upper, left and right sides respectively. Weather and night attenuate the outdoor contribution. Lower ambient exposure deepens the unlit side while the nearby lamps model the face and fabric. The filter retains the painted highlights and silhouette alpha.

## Dialogue performance

While a visitor pauses on a line or a choice, Alice glances at her doll and the doll turns to her, Marisa looks up and across the room, and Patchouli lowers her eyes to read before looking up. On their next turn Alice looks down at her hands, Marisa tilts her head to inspect something, and Patchouli scans a line of text. The eyes lead each head turn and the torso follows. Each gesture blends back into the held pose, with breathing and occasional blinks between gestures. The same acting runs in the page dock, the floating window and the standalone Playground. Typing, pointer movement and keyboard input take priority. The performer waits again after the stage returns to view and honors reduced motion.

The **弾幕に挑戦** button opens an independent pixel score-attack view in this same window. Its three pilots/opponents, controls, scoring and lifecycle are documented in [the arcade guide](danmaku.md). The typewriter and model renderer pause while the arcade is open and resume when returning to conversation.

The companion and homepage share the **少女祈祷中…** loader: a sunken Windows 98 track crossed by a run of four accent blocks in whole-block steps. It is pure CSS (one transformed element), recolors with the active character and draws the homepage and Playground versions from `_includes/prayer-loader.html`. On a fresh homepage visit it stays up for at least 0.3 seconds from the first rendered frame and waits for the selected portrait and the W95FA UI font, up to 0.9 seconds, then fades out over 160ms; the large Japanese pixel font loads behind the page. A pointer or keyboard event dismisses it early and retains its normal action. The page stays accessible if the controller fails or JavaScript is disabled. In the embedded and standalone Playground, a successful model load also shows the bar for at least 0.3 seconds. Model failures show the retry control immediately. Reduced motion shows a still bar.

All 465 lines have explicit `expressionMotionId`, `poseId` and `effect`: 228 everyday/affinity/holiday lines, 102 acquaintance remarks, 117 branching-conversation lines and 18 existing quotations. Each variant carries its own direction. Directions were assigned after inspecting the three original rigs' eight faces and five body poses. These are rendered with the existing Cannonball models; no replacement model is installed.

Expressions use the rigs' authored presets: 01 neutral, 02 gentle smile, 03 serious/firm, 04 troubled, 05 annoyed, 06 surprised, 07 amused/confident, 08 tired/downcast. Their intensity differs between characters. Faces ease toward their target (180ms time constant, 320ms for the tired face) and follow the current line through typing and reading. Folding an inactive reply menu returns the performer to expression 01 and pose 1. If one preset fails to download, the other faces and the acting layer remain available.

At small stage sizes, gentle smiles retain a wider mouth, surprise keeps a small resting gasp, and each emotion has its own eyelid opening underneath the blink. Authored brow differences receive a bounded, character-specific increase. The amused face has one brief closed-eye smile on arrival, then holds its softer eyes; it does not loop a wink. Neutral restores the original rig's mouth and brows. These changes make the face itself more legible without adding another icon effect.

`companion/performance.js` adds small line-entry reactions, speech nods, restrained brow movement, and breathing over the authored pose. Questions receive a short head tilt; emphatic punctuation receives a nod. Marisa has the largest motion and mouth amplitude, Alice is more measured, and Patchouli is slower and quieter. These accents also work when consecutive lines use the same body pose. They do not choose another emotion or replace the existing pose direction.

The typewriter and mouth share the actual line's Japanese reading. `companion/data/readings.js` contains all 465 lines as original-text/kana pairs, generated offline with [PyKakasi](https://pykakasi.readthedocs.io/en/latest/api.html) and reviewed with explicit vocabulary/proper-name corrections. `scripts/generate-companion-readings.py` rebuilds this table using `pykakasi==2.3.0` and Node on PATH. Reading loads no pronunciation dictionary or synthesized speech. Optional recorded interjections load only after opt-in, play briefly at the beginning of selected lines, and never replace the text-driven mouth plan. See [voice sources](#recorded-character-interjections) for credits and playback behavior. `companion/speech.js` expands the kana into A/I/U/E/O, nasal and geminate mouth targets, handles contracted/long vowels, and aligns the morae back to the displayed characters. Kanji with several morae receive correspondingly longer display intervals; punctuation returns the mouth to its directed resting shape. Unknown future kanji receive no articulation until their reading is added.

The three rigs expose jaw opening, mouth form and width rather than five dedicated vowel drawings. The acting layer approximates these vowel shapes through those parameters, blending with the directed emotion and returning to its resting mouth at pauses. Nasal and geminate sounds still close the jaw, including during surprise. A single blink controller avoids the former double update during idle poses, multiplies the emotional lid opening by the blink, and occasionally schedules a second blink. All timing follows the model clock so hidden/paused renderers cannot fast-forward gestures. Reduced motion preserves the directed static face and body pose without these decorative movements. Additive offsets are applied after the pose overlay and never written into its saved baseline.

Short emotional accents use the rigs' native cheek, eye-highlight-shake and (for Marisa's grin) tooth parameters. Nine original pixel effects complement these parameters; the rigs have no separate built-in symbol layers. Stars bloom in sequence, exclamation marks pop with brief rays, shaded sweat droplets form/fall/splash, anger marks pulse and scatter, and small breath clouds drift apart. Musical notes rise in staggered arcs, question marks bob, blush strokes appear in sequence, and a shaded lightbulb pops into view for an idea. Each has an entrance, settling phase and ordered pixel dissolve, runs at 24fps for at most 2.15 seconds, and never intercepts input. The 64px source raster uses opaque pixel edges and nearest-neighbor display. Each active effect follows the two eye-white meshes after Cubism deforms the current pose. Their separation sets the symbol size and their angle follows the head tilt. Blush sits on a cheek, sweat and anger meet the temple, breath starts beside the mouth, and floating symbols sit outside the face. Projection through the live model transform accounts for the crop and window zoom, with an edge allowance and device-pixel snapping. The renderer shares the paused model clock, removes its canvas and resize observer on character replacement, and respects reduced motion. The actual cheek and mouth meshes independently verify those placements in `tests/companion-reaction-anchors.cjs`.

Effects are directed per line, independently of the face preset. Both smile presets previously implied stars, which made everyday friendly speech look identical. Now only 9 of 465 lines use `sparkle`; 332 use `none`, with the remaining accents chosen for the scene. Missing/unsupported effects also remain quiet, never falling back to stars. For example, Marisa's evasive reply about returning Patchouli's books uses `sweat` despite her amused face, while Patchouli's complaint uses `anger`. Ordinary smiles keep the facial acting without an icon. Native extra blush follows `blush`; animated eye highlights follow `sparkle`, `idea` or `surprise` rather than every smile.

| Pose | Alice | Marisa | Patchouli |
| --- | --- | --- | --- |
| 1 | Hand at chest | Hands on hips | Holding book to chest |
| 2 | Hand near cheek, other at hip | One hand on hip | Both hands on book |
| 3 | Arms lowered | Relaxed lowered arm | Open palm while explaining |
| 4 | Hand at chin | Touching hat brim | Book raised, looking down to read |
| 5 | Open palm, presenting | Both palms open/shrug | Book against cheek/chest, head tilted |

Alice uses restrained invitations and a thinking pose for craft; Marisa uses her hat gesture for confident greetings and open palms for jokes; Patchouli uses her book and a small teaching gesture. For example, Patchouli's complaint about Marisa uses 05/2, while her Sakuya remark uses 02/2. No random reaction or keyword inference overrides a line's direction.

Body transitions use the rig's authored `from+to` motion and wait for Cubism's `motionFinish` event before holding the destination pose; a wall-clock timer must not cut off a paused or slow animation. Hand-layer curves follow the model's playback clock. Authored body parameters are captured after the motion update, before SDK focus/breath/physics offsets, and use the same bounded gaze during both movement and rest (head X/Y: 8°/5°, body X: 2°). This prevents the head from snapping when it hands off to a held pose. Fast next/topic clicks retain only the latest requested pose after the current transition, while the face changes immediately. Patchouli's former idle-only gate is removed. Reduced-motion preferences keep the authored face and pose but apply them without animated transitions. Character changes invalidate pending motion callbacks; hiding preserves the pending completion, and resizing/navigation keep the current performance. `tests/companion-performance.cjs` records rendered head angles across motion completion for all three rigs and exercises pause/resume alongside the directed faces, poses and rapid-click queue.

All three active portraits in `images/avatars/` are supplied by the site owner. Marisa was replaced on 2026-12-03, and Alice and Patchouli were updated on 2026-12-04. The original PNGs retain the full composition; responsive WebP previews use individual square crops with comparable face sizes and eye positions, without additional CSS zoom. [Portrait sources and crop coordinates](../images/avatars/README.md). The lower-right pixel ribbon, star and crescent ornaments live in `_includes/avatar-ornaments.html`; `site.css` owns their responsive frames and switches them with the character palette. The ornaments are decorative and excluded from the accessibility tree. Separate flat, full-resolution squadron insignia decorate document corners and companion panels: Alice’s puppet lozenge, Marisa’s sweeping hat/broom, and Patchouli’s circular crescent/grimoire. These PNGs are not pixelated; empty side rails remain clear. [Insignia provenance](../assets/images/corners/README.md).

## Code map

- `assets/js/companion/data/dialogues.js`: Japanese writing, tier selection, dates, weather, independent shuffle bags and story construction. Injectable selection keeps date/tier tests deterministic.
- `assets/js/companion/data/remarks.js`: per-speaker friend rosters and Japanese remarks.
- `assets/js/companion/data/branches.js`: nine authored topic trees, explicit option destinations, affinity-sensitive conclusions and per-line acting. Nodes stay separate from the existing randomized everyday pools.
- `assets/js/companion/data/readings.js` and `assets/js/companion/speech.js`: offline kana readings and text-aligned mora/viseme timing.
- `assets/js/companion/voice-reactions.js`: opt-in recorded interjections, emotion selection, cooldowns and lifecycle cancellation.
- `assets/js/companion/radio.js`: FM controls, one catalog with source availability, shuffled station selection, introductions and playback lifecycle. `companion/radio-signal.js` owns continuous loading static, station-lock fades and real FFT data; `companion/radio-audio.js` adapts native HTML audio with one-time random/candidate cue seeks; `companion/radio-lyrics.js` handles bundled and imported per-track LRC. `assets/js/companion/data/radio-catalog.js` is the single audio/video catalog.
- `assets/js/companion/dialogue.js`: typing/ready/choice states, topic trees and follow-ups, text completion, history, settings, auto advancement and panels. No user content is inserted as HTML.
- `assets/js/companion/lighting.js`: alpha-preserving model light, scene palettes and weather/time response. Fragment precision must match PIXI's high-precision default vertex uniforms to compile on strict WebGL drivers.
- `assets/js/companion/live2d-loader.js`: model loading, cancellation by generation, half-body camera, authored face/pose data, the Playground layout pass and rendering lifecycle. Playground page only.
- `assets/js/companion/performance.js`: one model-frame listener for facial easing, blinking, text-paced articulation, character-specific small gestures and breathing; restores SDK state and removes its listener when replaced.
- `assets/js/companion/reactions.js`: finite 24fps pixel effects, shaded raster drawing, frame sequencing, pixel dissolve and viewport alignment; no independent animation loop.
- `assets/css/companion.css`: window, scenery, dialogue, controls and panels. `weather.css` owns the integrated dial.
- `assets/js/companion/radio.js`: the receiver; `mount(root, { inline: true })` is the page dock's strip without a station window. `assets/js/companion/radio-dock.js` places that dock on pages other than the Playground.
- `assets/js/site/character-theme.js`: the shared palette choice, iris swap, profile portrait and theme buttons.
- `assets/js/weather/widget.js`: original observation and cache pipeline, reused by the persistent companion instance.

The companion mounts once on the Playground page; the radio dock on other pages moves to `body` on `site:before-content-replace` and into the new page's slot afterwards. Reduced-motion users get instant dialogue, no loading animation, and the existing model animation opt-outs. Model/CDN failures show a retry control while scripted conversations remain available. A minimized Playground, hidden tabs and the arcade pause text/auto progression and the PIXI renderer; no silent automatic dialogue replaces a conversation being read.

Superseded loads destroy the stale rig without destroying URL-cached textures that a newer load of the same character may share. This prevents black silhouettes after reselecting a character during loading. The lighting regression reads actual WebGL pixels for all three rigs at DPR 1 and 2, checks visible color changes, unchanged alpha, zero/off behavior, weather response and saved strength, and catches shader compile errors.

## Recorded character interjections

The Playground uses 18 short recordings, not TTS or cloned voices. **声：入**
enables occasional interjections; volume and credits are in **設定**. New visits
start silent. All 465 written lines use kana-driven mouth animation independently of these
optional recordings. Full-line generated speech, its generator and all 135 MP3s were removed.

| Character | Recorded source | Direction |
| --- | --- | --- |
| Alice | 東北イタコ — 木戸衣吹 | Measured acknowledgements, soft laughter |
| Marisa | あみたろの声素材工房 — あみたろ | Brisk, bright responses |
| Patchouli | 東北きりたん — 茜屋日海夏 | Restrained questions and sighs |

These are existing voice-material recordings used in a fan-work interface, not
performances commissioned for Touhou. Credits never imply the actors voiced
the written dialogue or endorse this site.

Official downloads and terms:

- [東北ずん子・ずんだもんプロジェクト voice material](https://zunko.jp/con_voice.html),
  [creator guidelines](https://zunko.jp/guideline.html).
- [あみたろ recordings](https://amitaro.net/voice/voice_dl/),
  [voice-material terms](https://amitaro.net/voice/voice_rule/).

`assets/audio/reactions/sources.json` records each original WAV path or URL.
Each character has acknowledgement, curiosity, surprise, laughter, sigh and
displeasure clips. Use each recording under its source terms, not the site's
code license. Do not redistribute them as a standalone sound library.

Audio processing removes leading/trailing silence (preserving 30/80 ms),
normalizes to -23 LUFS with a -3 dBTP ceiling, and encodes mono 44.1 kHz/96 kbps
MP3. No pitch shifting, time stretching, AI synthesis or words spliced together.
The resulting clips are approximately 0.2–0.9 seconds each.

`companion/voice-reactions.js` maps explicit dialogue effects to suitable
interjections. Neutral lines mostly remain silent; playback is limited to once
per five seconds per character and never repeats the same clip consecutively.
Enabling the switch previews the current emotional response once. Changing
lines, minimizing, closing, entering the game, leaving the tab or navigating
stops playback. Delayed requests cannot play after opt-out. Audio failures do
not block text, automatic advance or animation. BGM and SE remain independent.

## Companion acquaintance dialogue

Reviewed on 2026-10-10. The Japanese remarks in `assets/js/companion/data/remarks.js` are original fan-written dialogue, not quotations or newly established canon. The original 18 base lines remain unchanged. The roster now contains Alice 10, Marisa 14 and Patchouli 10 entries; every entry has a base line and two variants, giving 102 lines in total (84 additions).

The existing friend menu includes acquaintances, interviewers and former opponents. An encounter or a playable route is enough for a restrained impression; it is not evidence of a close friendship, frequent visits, shared private activities or romance. Different game routes are not treated as one verified chronology. Versus-mode quotes are identified separately from story encounters below. The new writing avoids claiming a particular victory, ending or off-screen relationship happened.

### New connections

| Speaker | Subject / ID | Original-work encounter | Writing boundary |
| --- | --- | --- | --- |
| Alice | 魂魄妖夢 / `youmu` | *Scarlet Weather Rhapsody*, Alice stage 2: conversation and battle at Hakugyokurou. [Japanese transcript](https://www.thpatch.net/wiki/Special%3AMyLanguage/th105/Alice%27s_Scenario), [parallel transcript](https://en.touhouwiki.net/wiki/Scarlet_Weather_Rhapsody/Story/Alice%27s_Scenario). | A dutiful guard, swordsmanship and the visible half-phantom; no invented training partnership. |
| Alice | 西行寺幽々子 / `yuyuko` | *Scarlet Weather Rhapsody* has a character-specific Alice-versus-Yuyuko victory line. [VS transcript](https://en.touhouwiki.net/wiki/Scarlet_Weather_Rhapsody/Story/Alice%27s_Script). | A versus opponent observed from a distance. No claim that Alice regularly visits or eats with her. Butterfly-shaped doll ideas are Alice's hypothetical craft thoughts. |
| Alice | 八雲紫 / `yukari` | *Immaterial and Missing Power*, Alice's route; also character-specific *Scarlet Weather Rhapsody* VS dialogue. [VS transcript](https://en.touhouwiki.net/wiki/Scarlet_Weather_Rhapsody/Story/Alice%27s_Script), [relationship index with original-work references](https://en.touhouwiki.net/index.php?title=Yukari_Yakumo#Alice_Margatroid). | Wary of her explanations and spatial tricks. No fabricated mentorship or private agreement. |
| Alice | 伊吹萃香 / `suika` | *Immaterial and Missing Power*, Alice's route; *Scarlet Weather Rhapsody* gives Alice a Suika-specific line about doll scale. [VS transcript](https://en.touhouwiki.net/wiki/Scarlet_Weather_Rhapsody/Story/Alice%27s_Script), [Alice story index](https://en.touhouwiki.net/index.php?mobileaction=toggle_view_desktop&title=Alice_Margatroid#Story). | Comments on mist, changing scale and doll design; not a claim of drinking companionship. |
| Alice | 射命丸文 / `aya` | *Bohemian Archive in Japanese Red*, pp. 26–27: Aya interviews Alice about her work. [Article and interview transcript](https://en.touhouwiki.net/index.php?mobileaction=toggle_view_desktop&title=Bohemian_Archive_in_Japanese_Red%2FAlice). | Interview subject and persistent reporter. Photography preferences are hypothetical; no invented newspaper commission. |
| Marisa | 東風谷早苗 / `sanae` | *Mountain of Faith*, Marisa stage 5: direct conversation and battle at Moriya Shrine. [Japanese/English scenario transcript](https://touhou.fandom.com/wiki/Mountain_of_Faith%3A_Marisa%27s_Scenario). | Another incident participant, with curiosity about miracles and the outside world; no claim of habitual social visits. |
| Marisa | 魂魄妖夢 / `youmu` | *Phantasmagoria of Flower View*, Marisa-versus-Youmu encounter: they discuss the flower incident. [Scenario transcript](https://en.touhouwiki.net/wiki/Phantasmagoria_of_Flower_View/Story/Marisa%27s_Scenario). | Straightforward investigator and swordswoman. The stair comment is teasing inference about the setting, not a reported private routine. |
| Marisa | 鈴仙・優曇華院・イナバ / `reisen` | *Phantasmagoria of Flower View*, Marisa-versus-Reisen episode 4: direct encounter at Eientei. [Scenario transcript](https://en.touhouwiki.net/wiki/Phantasmagoria_of_Flower_View/Story/Marisa%27s_Scenario). | Getting lost, being challenged at the entrance and confusing attacks; no invented medical treatment or friendship. |
| Marisa | 射命丸文 / `aya` | *Mountain of Faith*, Marisa stage 4: Aya blocks her way and explains her orders. [Scenario transcript](https://touhou.fandom.com/wiki/Mountain_of_Faith%3A_Marisa%27s_Scenario). | Rivalry over speed, the mountain encounter and hypothetical newspaper photos; no claim of exclusive interviews. |
| Marisa | 古明地さとり / `satori` | *Subterranean Animism*, Marisa/Nitori stage 4: direct exchange demonstrating mind-reading and recalled attacks. [Japanese transcript](https://www.thpatch.net/wiki/Special%3AMyLanguage/th11/Marisa_and_Nitori%27s_Scenario), [English transcript](https://www.thpatch.net/wiki/Th11/Marisa_and_Nitori%27s_Scenario/en). | An unsettling former opponent. No claim of later visits, friendship or permission to read others' thoughts. |
| Marisa | 霊烏路空 / `utsuho` | *Subterranean Animism*, Marisa/Nitori stage 6: direct encounter with the source of the intense heat. [Scenario transcript](https://www.thpatch.net/wiki/Th11/Marisa_and_Nitori%27s_Scenario/zh-hans); [Marisa/Patchouli route cross-check](https://www.thpatch.net/wiki/Th11/Marisa_and_Patchouli%27s_Scenario/zh-hant). | Heat, brightness and large projectiles experienced in combat; no invented engineering collaboration or intimate nickname. |
| Patchouli | 博麗霊夢 / `reimu` | *Scarlet Weather Rhapsody*, Patchouli stage 2: she visits the shrine to investigate the weather. [Japanese scenario transcript](https://www.thpatch.net/wiki/Special%3AMyLanguage/th105/Patchouli%27s_Scenario), [story index](https://en.touhouwiki.net/index.php?mobileaction=toggle_view_desktop&title=Scarlet_Weather_Rhapsody%2FStory). | A known incident resolver with a different approach. No invented weekly shrine visits. |
| Patchouli | 伊吹萃香 / `suika` | *Scarlet Weather Rhapsody*, Patchouli stage 6: she suspects Suika of gathering the mist. [Japanese scenario transcript](https://www.thpatch.net/wiki/Special%3AMyLanguage/th105/Patchouli%27s_Scenario), [story index](https://en.touhouwiki.net/index.php?mobileaction=toggle_view_desktop&title=Scarlet_Weather_Rhapsody%2FStory). | A mistaken inference and an interesting ability. The library demonstration is explicitly unwanted and hypothetical. |
| Patchouli | 射命丸文 / `aya` | *Bohemian Archive in Japanese Red*: direct interview exchanges, including the Sakuya article where Patchouli speaks to Aya. [Sakuya interview transcript](https://en.touhouwiki.net/wiki/Bohemian_Archive_in_Japanese_Red/Sakuya), [Patchouli appearance index](https://en.touhouwiki.net/wiki/Patchouli_Knowledge#Literature). | Reporter and interviewee, with disagreement about explanation and evidence. No claim that all of Aya's reporting is false. |
| Patchouli | 比那名居天子 / `tenshi` | *Scarlet Weather Rhapsody*, Patchouli stage 5 and Tenshi stage 3: direct meetings and a correction of Patchouli's earlier suspicion. [Patchouli transcript](https://www.thpatch.net/wiki/Special%3AMyLanguage/th105/Patchouli%27s_Scenario), [Tenshi transcript](https://www.thpatch.net/wiki/Th105/Tenshi%27s_Scenario/en). | Fallible research, the journey to Heaven and interest in her abilities. No invented continuing private relationship. |
| Patchouli | 永江衣玖 / `iku` | *Scarlet Weather Rhapsody*, Patchouli stage 4: direct discussion of scarlet clouds and earthquake warnings. [Japanese scenario transcript](https://www.thpatch.net/wiki/Special%3AMyLanguage/th105/Patchouli%27s_Scenario). | An informative encounter, different interpretations and a hypothetical observation of the scarf; no recurring research partnership. |

### Cross-checks and exclusions

The transcript pages above are community transcriptions/translations of named official works, not publisher-hosted scripts. The Japanese text is used where available. Relationship and story indexes help check context but are not a substitute for a direct encounter: [Alice](https://en.touhouwiki.net/index.php?mobileaction=toggle_view_desktop&title=Alice_Margatroid#Relationships), [Patchouli](https://en.touhouwiki.net/wiki/Patchouli_Knowledge#Relationships), [Yukari](https://en.touhouwiki.net/index.php?title=Yukari_Yakumo#Relationships). The [canon/route discussion](https://en.touhouwiki.net/index.php?mobileaction=toggle_view_desktop&title=Canon) is a further reason not to combine every playable route into one asserted history.

The existing small-circle entries remain. In particular, the Alice/three-fairies context is documented in *Strange and Bright Nature Deity*; Patchouli's Remilia relationship and mansion interactions have substantially stronger support than merely appearing in the same game. Their indexes above were checked to keep the new variants within those existing boundaries.

Koakuma and Flandre were deliberately not added to Patchouli's menu merely to increase its size. Sharing a mansion or appearing as a library midboss does not establish the particular conversations, assistant relationship or daily habits that a casual fan script might otherwise invent. Alice/Reisen also remains out of this revision because the stronger story/interview connections already meet the intended roster size. No shipping index, unofficial game or fan comic is used as evidence of an original-work acquaintance.

### Voice and direction

Alice is practical, observant and quietly competitive; craft remarks vary between control, layout and unfinished research rather than repeatedly saying she repairs dolls. Marisa uses informal speech and occasional `ぜ` / `だぜ`, without appending it to every sentence. Patchouli is concise, dry and interested in causes; she can acknowledge a mistaken hypothesis instead of always being the authority. New remarks do not introduce confessions or insist that opponents are close friends.

All 102 lines have an explicit face ID, pose ID and effect. Most new lines use `none`; the remaining accents are chosen for their local meaning, such as an evasive sweat drop, a research idea, a question or an exasperated sigh. No new line uses `sparkle`. Variants are complete line objects so their direction is not inherited accidentally from a different joke or mood. IDs name the subject and are unique within each speaker's list; no list contains its own speaker.
