# Break redo - art drop 1: casts + idle loops

Idle-loop sprite strips for the two casts. Single row, transparent, frames left-to-right; animate with `steps(frames)` on `translateX`. Frame box and frame count are in each filename; timing is in the matching `.json` (`fps, loop, frameW, frameH, frames, ambientSafe`).

All four idle loops are **ambient-safe** (motion is sub-4px breath/bob plus in-place facial acting), so they run under `prefers-reduced-motion: reduce` unchanged. No vestibular motion in this drop.

| File | Hook | State | Box | Frames | fps |
|---|---|---|---|---|---|
| `lampkeeper_idle_200x240px_8f.webp` | `.lamp-keeper` | `data-state=idle` | 200x240 | 8 | 7 |
| `shell-scallop_idle_110x110px_6f.webp` | `.shell[data-kind=scallop]` | `data-state=idle` | 110x110 | 6 | 6 |
| `shell-spiral_idle_110x110px_6f.webp` | `.shell[data-kind=spiral]` | `data-state=idle` | 110x110 | 6 | 6 |
| `shell-clam_idle_110x110px_6f.webp` | `.shell[data-kind=clam]` | `data-state=idle` | 110x110 | 6 | 6 |

Keeper idle: dozing, eyes closed, a slow breath and a drifting "z". Place above the Lantern wall; it is decorative, so give it `aria-hidden`.
Shell idle: gentle bob with one blink mid-loop. Use for resting shells on the tray before "Let the tide in". Shells are decorative art over the real cell; keep the existing cell/label as the accessible control.

Loop timing is a guide; if steps() on 8 frames at 7fps feels fast, drop keeper to 6fps. Keep loops seamless (frame n wraps to frame 0; both end at the resting pose).

## Coming next (drop 2, per-interaction acting)
- Keeper: `stir`, `nod`, `shake`, `smile` strips.
- Shells: `walk` (waddle toward pocket) and `settle` strips; `walk` is **vestibular** (travel) with a fade fallback under reduce.
- Repainted lanterns (`.lantern[data-lit]`), shape tokens (`.token[data-shape]`), fins and pockets. For now keep the v1 painted lanterns/tray; these idle casts layer on top.
