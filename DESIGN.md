# Sniper Bossman design

The look is a dark basement lit by one bulb: near-black surfaces, warm amber light, a stencil face like paint on a crate.
Panels are quiet so that the rooms, drawn on a canvas, carry the color. It is made for a frame that fills the window, on a
phone or a desktop, for all ages. The rules below come from `src/style.css`, `index.html` and `src/game.js`.

## Colors

Custom properties on `:root` in `src/style.css`. Use a token only for its job.

| Token | Value | Job |
| --- | --- | --- |
| `--bg` | `#050505` | Page and title screen |
| `--surface`, `--surface-raised` | `#0d0c0b`, `#1b1a18` | Panels; cards and stat boxes on them |
| `--line`, `--line-strong` | `#2c2a25`, `#6b6558` | Panel edges; edges of controls and empty checkboxes |
| `--text`, `--text-soft` | `#e9e2d2`, `#b5ae9e` | Main text and focus rings; secondary text |
| `--accent`, `--accent-hover`, `--on-accent` | `#ffb45e`, `#ffd08f`, `#0b0a09` | The game's name, the main action, the selected level; its hover; text on it |
| `--danger` | `#ff6a52` | Boss attacks, boss health, a nearly full floor, a lost round |
| `--good` | `#8fc7b4` | A done task, a whole lens |
| `--coin` | `#ffc93c` | Coins |
| `--score` | `#ff8fc0` | Grade, score, this run in the list |

On the canvas, danger is the same `#ff6a52`, "now shoot" is the coin yellow and "safe" is `--good`. Color never speaks
alone: every attack also has a shape, a word and a sound.

## Typography

`src/fonts.css` embeds three families (latin subset, OFL), so nothing loads from elsewhere.

- `--display`, Stardos Stencil 700: `h1`, `h2`, big numbers, the boss's name, cues.
- `--sans`, IBM Plex Sans 400 and 600: all other text, the canvas signs included.
- `--mono`, IBM Plex Mono: key caps, and at 600 the short numbers that float up on the canvas.

Six sizes: `--t-1` 12px (tags, key caps), `--t-2` 14px (labels, lists), `--t-3` 16px (body, buttons), `--t-4` 24px (`h2`,
scores), `--t-5` `clamp(36px,4.4vw,60px)` (time, count, cues, end title), `--t-6` `clamp(48px,5.8vw,108px)` (`h1`, grade). Body
line height is 1.5, headings 0.92 to 1.1. Changing numbers use tabular figures. Sentence case, no wide tracking.

## Layout

- `.screen` is a scrolling grid: a main column and a side panel of 300 to 372px. Page margin is `--pad`.
- Title: `.hero`, then `#yard` (free space where the hamsters run), then `.gallery`; `.guide` sits beside them.
- End: `.endcol` with result, coins and tasks, buttons, stats and levels; `.board` with the task list and best runs.
- `#hud` is a three-column grid over the canvas: `.gauge.floor` or `.gauge.foe`, `.mid`, `.gauge.r`. `#hud.boss` swaps the
  snack count for the boss's name, health and lenses.

| Width | What changes |
| --- | --- |
| Above 1180px | The start control is a light cord; text keeps 190px clear for it |
| 1180px and less | The cord becomes a filled button in the text flow; five small hamsters stay inside `#yard` |
| 820px and less | One column; coins and tasks move to a second row in play |
| 360px and less | The words beside the lens icons go; the icons keep a slash for a broken lens |

Level cards fan out when all four fit. When they do not, the fan centers the selected card, the neighbours show only their
picture, and `.fan.tight` hides their text. Coarse pointers get touch instructions in place of the key caps.

## Elevation, shapes and motion

Panels use a 1px `--line` edge and no shadow. Glows belong to light sources only: the cord's knob, the title, the grade. Over the
canvas, readouts sit on `rgba(13,12,11,.86)`. Radii: `--r-1` 6px for small parts, `--r-2` 10px for buttons, `--r-3` 14px for panels
and cards. The hamsters are above the title (`z-index` 5), then the toast (7), home and sound (8).

Only the cord moves without end, and only under `prefers-reduced-motion: no-preference`. With reduced motion there is also no
screen shake, spinning coin, hamster run or blinking arrow. The scope, warnings and boss still move, because they are the game.

## Components

- `.go`: filled main action, one per view. `.go.ghost`: the second action. 48px high, scales to .96 when pressed.
- `.cord` (`#start`): starts a round.
- `.card`: a level, built by `buildGallery()`. `.sel` is the choice, with `aria-pressed`; `.far` is out of sight.
- `.guide` with `.attack`: icon, name and one instruction per attack. `.tasks`: a checklist; `.done` fills the box.
- `.tally`: coins and tasks in play. `.haul`: the same two counts on the end screen.
- `#toast` (`role="status"`): "Task done: ...", one at a time. `#cue`: a large line when a stage starts.
- Canvas signs: `sign()` draws a label plate, `warnRing()` the ring that closes on a jar. `drawWarnings()` puts both above the scope.
- Focus is a 2px `--text` outline at 4px; on the cord it goes around the knob.

## Do and don't

- A new attack needs one answer, a shape that shows the time left, a label of five words or fewer and its own sound.
- A new boss is an entry in `BOSSES` and a body in `drawBoss()`. Keep the tray, the tie and the gold pin in the same places.
- A new screen starts from `.screen`, puts lists in a side panel and has one `.go`.
- Do not use `--danger` for decoration or `--good` for anything unfinished. Do not add a seventh text size.
