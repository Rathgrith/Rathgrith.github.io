# Radio and apps

The site keeps three small Touhou-flavoured toys beside the academic pages: the radio in every page's rail, and two apps that open as free Win98 windows, the arcade (弾幕遊戯) and the weather terminal (天気観測). The former Live2D conversation companion and its `/playground/` page are retired; `/playground/` now only redirects to the homepage (`?open=danmaku` becomes `?open=arcade`). The profile portrait's own animation (`site/avatar-l2d.js`) is separate and stays.

## Where things live

- **Radio** (`radio/dock.js`, `radio/receiver.js`, `#site-radio`): an FM tuner in a Win98 group box, in the page rail from 1000px (homepage profile rail, Gallery rail, section-index rails) and after the document on phones. Its LCD shows the station frequency (each station has its place on the 76–108MHz band), the title (scrolling when long), the format and the lyric line, over an LED spectrum in the theme accent with the dial and a needle that glides to the station. Below are a trackbar with elapsed and total time, the previous / play / next / mute keys, and two pixel-icon buttons for the apps. One dock outlives soft navigation, so a playing station keeps playing from page to page.
- **App windows** (`site/float-window.js`): `[data-float-open="arcade|weather"]` controls (the radio's two buttons, the desktop icons and the Start menu entries from `apps` in `_data/navigation.yml`) and a `?open=arcade|weather` link on any page open a window over the page, above the taskbar. A window drags by its title bar, resizes from its corner, maximizes over the desktop (also by double-clicking the caption) and closes; the window touched last stays in front with the accent caption, and focus returns to the control that opened it. Windows live outside `#main`, so they stay open across soft navigation. Phones and short screens show a window full screen.
- **Arcade** (`danmaku/window.js`): the game's scripts (`arcade_scripts` in `_data/frontend.yml`) load only when the window first opens; the default pilot is the current theme character, and the page radio rests while a run is open. Its layout uses container queries on the window body, so resizing or maximizing re-lays out the lobby and the playfield. See [the game guide](danmaku.md).
- **Weather** (`weather/window.js`): the weather instrument (`weather/widget.js`, hidden in every page as `[data-weather-source]`) moves into the window, which takes the height of its content (`fit: true` in `SiteFloatWindow.register`). The visitor map's atlas mirrors the same observation; the terminal's 地図帳 button opens the atlas. See [the weather calendar](weather-calendar.md).
- **Themes** (`site/character-theme.js`): the taskbar Quick Launch and the options menu switch the Alice / Marisa / Patchouli palette everywhere, including the apps' backdrops.

## Afterglow Drive

[Gallery → Games](../_data/games.yml) opens the [driving simulator](../_pages/drive.html) at `/drive/`. It uses a separate page so the site radio and the in-car stereo have independent lifetimes. Press **W** to start or **C** for cruise. **G** opens the road atlas. The in-game **?** menu lists the other controls. A five-speed manual mode uses an automatic clutch. Drag through neutral to move between columns.

The modules in [assets/js/drive](../assets/js/drive/) draw a 1050 × 450 canvas. The road and A pillars share the camera in `cabin.js`. The centre stack uses the same projection for its art and pointer targets. The passenger side proportions were informed by a [right-hand-drive Toyota interior](https://rhdforsale.com/the-world-of-right-hand-drive-cars/) and [a driver's-eye view of a Skyline](https://www.youtube.com/watch?v=5igjrTAMzbY). All cabin and scenery graphics are drawn in code.

The atlas contains 17 locations and six suggested starts. **B** opens the travel journal and **P** takes a photo. The road runs indefinitely. A sight earns a stamp and a photo of it adds a star. Slower traffic can signal and move into a paved pullout when the whole manoeuvre fits. Wartime checkpoints stop the car for a three-second inspection. Cruise handles the stop and restart. Weather blends over nine seconds during travel and five seconds when selected manually. Wet pavement dries more slowly.

Buildings use perspective-correct sampling of separate street and end walls. The shore, signs, actors, railings, tunnel walls and cars share a projection. The rear views use the same road profile and traffic positions. The small textures and animation frames are generated in the browser.

Along Sakura Bay a local train runs beside the road. In clear weather at Cedar Heights, press **Space** to greet a school outing. Look for lanterns after dark. These events are tied to the route and pause with the simulation. City blocks reserve at most one corner for a vending machine across both pavements.

**I** or a tap on the dashboard display opens the stereo and pauses driving while the music continues. **R** plays or pauses. **Y** switches between Night Tape and FM. Tape shares the eight recordings in `radio/catalog.js`, the homepage lyric reader and the LCD styles. Use **,** and **.** to change songs, or drag the seek bar. **[** and **]** cycle only the three live stations. The dial shows virtual frequencies. Selecting a station connects directly to its broadcaster. A failed connection resumes the saved tape position. The pause menu releases the stream.

Wind, surf, traffic and rainfall respond to the weather, road and window position even while parked. Opening the window weakens the reflection from the glass and lets in more tunnel echo. Local music shares the cabin acoustics. Live streams keep their native audio path for cross-origin playback. **O** opens sound, driving and gamepad settings.

The browser stores a parked position, trip meter, journal, settings, last FM preset and tape position under `afterglow-journey-v2`. The last eight photos use `afterglow-album-v2`. The loader also reads the original `afterglow-drive-v1` save.

Run `node tests/drive.cjs`, `node tests/drive-traffic.cjs`, `node tests/drive-encounters.cjs` and `node tests/drive-weather.cjs` for simulation checks. The `drive-render`, `drive-cabin` and `drive-audio` scripts in `tests/` use Playwright and Chrome with local fixtures. Run `drive-browser.cjs`, `drive-tour.cjs` and `drive-music.cjs` with `PREVIEW_URL` set to the built site's root, including the trailing slash. Live station availability requires a separate listening check.

## FM radio

The **BGM：** receiver starts silent. Play/Unmute plays a local MP3 through native HTML audio. The station plays the shared eight-song catalog, selected from files supplied by the site owner; Previous/Next change stations. The first station and subsequent rotation are shuffled independently of the character; Previous follows listening history. Character changes preserve the current track and position.

A hidden tab or an open arcade run pauses the station. Returning resumes only an existing play request; a new visit never starts playback automatically.

Audio begins loading immediately alongside continuous, locally synthesized FM noise. The static lasts through loading and the initial seek; once real playback is ready, noise fades away over 1.4 seconds while the song fades in over 1.65 seconds. New tracks enter at a random interior position or a catalog energy-analysis candidate. These candidates are heuristic energetic passages, not hand-verified choruses. Pause/resume, the arcade's handoff and manual seeking preserve the listener's position. Noise follows volume/mute, cancels on pause or suspension, and stops on a bounded load failure. Its audio generation is guarded against stale context-resume callbacks. A real 32-band spectrum reads the media/noise audio path. Native playback remains available when Web Audio cannot run.

Bundled UTF-8 LRC files load from the same origin for the six vocal recordings and follow the actual MP3 clock; the deck's lyric line shows the current line. The two instrumentals do not request missing lyrics. Pending lyric requests cancel on track changes and reject external URLs, redirects and files over 200KB.

See [radio files, credits and version notes](../assets/music/radio/README.md). The arcade uses its three supplied dBu recordings and independent music/effect switches; radio selection never changes its soundtrack. [Battle-music credits](../assets/music/danmaku/README.md) remain separate.
