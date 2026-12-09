# Radio and apps

The site keeps three small Touhou-flavoured toys beside the academic pages: the radio in every page's rail, and two apps that open as free Win98 windows, the arcade (弾幕遊戯) and the weather terminal (天気観測). The former Live2D conversation companion and its `/playground/` page are retired; `/playground/` now only redirects to the homepage (`?open=danmaku` becomes `?open=arcade`). The profile portrait's own animation (`site/avatar-l2d.js`) is separate and stays.

## Where things live

- **Radio dock** (`companion/radio-dock.js`, `#site-radio`): the receiver strip in the page rail from 1000px (homepage profile rail, Gallery rail, section-index rails) and after the document on phones. It shows the title, lyric line and signal meter over one control row: previous, play, next, mute, the seek bar, then ✦ and ☀ buttons for the two apps. One dock outlives soft navigation, so a playing station keeps playing from page to page.
- **App windows** (`site/float-window.js`): `[data-float-open="arcade|weather"]` controls (the radio's two buttons, the desktop icons and the Start menu entries from `apps` in `_data/navigation.yml`) and a `?open=arcade|weather` link on any page open a window over the page, above the taskbar. A window drags by its title bar, resizes from its corner, maximizes over the desktop (also by double-clicking the caption) and closes; the window touched last stays in front with the accent caption, and focus returns to the control that opened it. Windows live outside `#main`, so they stay open across soft navigation. Phones and short screens show a window full screen.
- **Arcade** (`danmaku/window.js`): the game's scripts (`arcade_scripts` in `_data/frontend.yml`) load only when the window first opens; the default pilot is the current theme character, and the page radio rests while a run is open. Its layout uses container queries on the window body, so resizing or maximizing re-lays out the lobby and the playfield. See [the game guide](danmaku.md).
- **Weather** (`weather/window.js`): the weather instrument (`weather/widget.js`, hidden in every page as `[data-weather-source]`) moves into the window. The visitor map's atlas mirrors the same observation; the terminal's 地図帳 button opens the atlas. See [the weather calendar](weather-calendar.md).
- **Themes** (`site/character-theme.js`): the taskbar Quick Launch and the options menu switch the Alice / Marisa / Patchouli palette everywhere, including the apps' backdrops.

## FM radio

The **BGM：** receiver starts silent. Play/Unmute plays a local MP3 through native HTML audio. The station plays the shared eight-song catalog, selected from files supplied by the site owner; Previous/Next change stations. The first station and subsequent rotation are shuffled independently of the character; Previous follows listening history. Character changes preserve the current track and position.

A hidden tab or an open arcade run pauses the station. Returning resumes only an existing play request; a new visit never starts playback automatically.

Audio begins loading immediately alongside continuous, locally synthesized FM noise. The static lasts through loading and the initial seek; once real playback is ready, noise fades away over 1.4 seconds while the song fades in over 1.65 seconds. New tracks enter at a random interior position or a catalog energy-analysis candidate. These candidates are heuristic energetic passages, not hand-verified choruses. Pause/resume, the arcade's handoff and manual seeking preserve the listener's position. Noise follows volume/mute, cancels on pause or suspension, and stops on a bounded load failure. Its audio generation is guarded against stale context-resume callbacks. A real 32-band spectrum reads the media/noise audio path. Native playback remains available when Web Audio cannot run.

Bundled UTF-8 LRC files load from the same origin for the six vocal recordings and follow the actual MP3 clock; the deck's lyric line shows the current line. The two instrumentals do not request missing lyrics. Pending lyric requests cancel on track changes and reject external URLs, redirects and files over 200KB.

See [radio files, credits and version notes](../assets/music/radio/README.md). The arcade uses its three supplied dBu recordings and independent music/effect switches; radio selection never changes its soundtrack. [Battle-music credits](../assets/music/danmaku/README.md) remain separate.
