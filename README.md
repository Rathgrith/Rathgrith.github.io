# Dongheng Lin — personal homepage

A Jekyll academic homepage with a dark Windows 95/98 frame, three Touhou character palettes (Alice, Marisa, Patchouli), a photography Gallery and a PC-98-style Playground (Live2D conversation, FM radio, danmaku mini-game, weather station). Adapted from [academic-homepage / Nostalgia 1990s](https://github.com/luost26/academic-homepage-nostalgia-1990s).

[Homepage](https://rathgrith.github.io/) · [Gallery](https://rathgrith.github.io/gallery/) · [Playground](https://rathgrith.github.io/playground/)

## Local preview

Ruby 2.7.8 with the locked gems (`bash scripts/setup_debug_env.sh` installs them), then:

```sh
bash run_server.sh                      # http://127.0.0.1:4000, live reload
bundle exec jekyll build                # build only
```

The published site needs no Node. Node + Playwright + Chrome are only used by the regression checks in `tests/` — see [architecture › running checks](docs/architecture.md#running-checks).

## Layout

| Path | Contents |
| --- | --- |
| `_config.yml` | Identity, default palette, feature switches (`classic:`), gallery host |
| `_data/` | Navigation, characters, profile links, gallery groups/captions, ordered CSS/JS lists (`frontend.yml`) |
| `_pages/` | Homepage (`about.md`), Gallery, Thoughts, Playground |
| `_layouts/`, `_includes/` | Page shell; reusable widgets live in `_includes/components/` |
| `assets/css/` | One file per area: `theme` (palettes) → `base` → `site` … → `motion` |
| `assets/js/site/` | Navigation, page transitions, options menu, previews, gallery |
| `assets/js/companion/` | Live2D loader, dialogue, camera/lighting, radio; data in `companion/data/` |
| `assets/js/weather/` | Weather widget, map samples and the Japanese calendar |
| `assets/js/danmaku/` | Deterministic score-attack engine, patterns, renderers, audio |
| `assets/images/` | Pixel icons, character portraits, sprites, scene paintings |
| `scripts/` | Offline asset generators (not deployed) |
| `docs/` | [Architecture](docs/architecture.md) · [customization](docs/customization.md) · [companion](docs/companion.md) · [danmaku](docs/danmaku.md) · [weather calendar](docs/weather-calendar.md) |

## Release and credits

GitHub Pages deploys `main` (`.github/workflows`). `scripts/`, `tests/` and `docs/` are excluded from the build.

The original layout license is kept in `docs/nostalgia-template-LICENSE`. Font, icon, music and voice notices sit next to their assets (`assets/fonts/*/`, `assets/images/NOTICE.md`, `assets/music/*/README.md`, `assets/audio/*/CREDITS.md`) and in the page footer credits. The template license does not cover third-party music, voice recordings, character art, models or personal photographs; replace those when reusing the site.
