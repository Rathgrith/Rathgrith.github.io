# Profile portraits

The site owner supplied Marisa on 2026-12-03 and updated Alice and Patchouli on
2026-12-04. The `*-portrait.png` files preserve the original pixels and dimensions,
with PNG metadata removed. The full-size profile links open these originals.

The responsive `*-portrait-{160,320,640,960}.webp` files are square crops with
similar face sizes and eye positions. Crop boxes use original-image pixels in
`(left, top, right, bottom)` order, with exclusive right/bottom edges:

| Character | Supplied file | Original dimensions | Crop box |
| --- | --- | --- | --- |
| Alice | `Alice-Clean-Red-Satin_00001_.png` | 1024 × 1344 | `(224, 160, 1024, 960)` |
| Marisa | `Touhou_00002_.png` | 1024 × 1344 | `(340, 260, 760, 680)` |
| Patchouli | `06-patchouli_00044_.png` | 1152 × 1536 | `(285, 220, 785, 720)` |

Previews use Pillow LANCZOS resampling and WebP quality 90, method 6. Only
cropping, resizing and encoding were applied; no image generation was used.
The profile CSS displays the prepared crops without further zoom.
