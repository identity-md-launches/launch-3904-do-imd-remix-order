# Validation

Worker's own report on the final `dist/`, 26 December 2026. Chromium 161 headless shell through Playwright, software rendering.

## Commands and results

| Command | Result |
| --- | --- |
| `node tools/build.mjs` | Passed: 10 files, 501 KiB, both level files checked, no request code or absolute paths found |
| `tsc --noEmit --allowJs --checkJs --strict false ...` (README) with TypeScript 7.1.2 | No errors. Not strict: the original engine is untyped JavaScript |
| `node --test tools/validate-level.test.mjs` | 26 passed, 0 failed |
| `node tools/play-test.mjs`, its parts run separately | 29 checks, all ok (below) |
| Design probe `taste.mjs` at 320, 390 and 1440 wide | 16 of 16 passed |

## What the play test did

It drives the built game with real pointer, touch and key events. The server adds a line to `game.js` in memory so the test can
read positions, and draws one frame in six because software rendering is slow. The game logic is unchanged.

- Won all four levels by mouse in 34 to 53 s of game time. Every round gave 50 coins and 9 or 10 tasks: 950 to 1000 points
  worth of reports. The calls were `start` once, one `coin` and `task` per count shown, then `end` once.
- Lost by letting three attacks land, and separately by letting the floor reach sixty snacks. That page had no `PlayToEarn`.
- Left for the menu during the intro and in play: one `end` each. Started the next level with all counts back at zero.
- Won a phone round (390x844) by tapping, collected coins by dragging, started and fired from the keyboard, turned the sound off.
- Ran inside a sandboxed frame without storage. There were no console errors, failed files or outside requests.

The player in the test aims perfectly, so a person will take longer and earn less. Task counts vary because a dance does not
always start in a short round.

## Better Interface review

| Domain | Status | Evidence |
| --- | --- | --- |
| Accessibility | Checked | Tab order, focus on the cord, names of all controls, touch and key play, reduced-motion styles |
| Layout | Checked | Title at 320, 390, 844x390, 1024, 1181, 1280 and 1440; play at 320, 390, 844x390 and desktop |
| Writing | Checked | All text in `index.html` and `src/game.js` |
| Typography | Checked | Sizes, families and weights measured by the probe |
| Colors | Checked in part | Solid backgrounds pass 4.5:1. Text over the canvas was looked at, not measured |
| UI | Checked | Hover, pressed, selected and done states in the source; screenshots of title, play and both end screens |

| Level | Finding | Fix |
| --- | --- | --- |
| High | On a phone the page opened scrolled down, with the start control out of reach (original `index.html:191`, `align-content:end`) | `src/style.css:180`: content starts at the top |
| High | The scope hid a raised jar and its label near the rim | `drawWarnings()`, `src/game.js:910`, draws them on top |
| Medium | Coins behind the boss were drawn over the body | `drawCoins()`, `src/game.js:699`, takes a back and a front pass |
| Medium | The cord crossed the longer title between 821 and 1400px | `.hero` keeps space for it, `src/style.css:36`; a button at 1180px and less, `src/style.css:171` |
| Medium | Hamsters ran over text on short and mid-size windows | `homeSmall()`, `src/game.js:1277`, keeps them inside `#yard` |
| Medium | Side panel overlapped the level cards at 390 | `grid-auto-rows:max-content`, `src/style.css:180` |
| Medium | Sound could only be turned off with a key | `#mute` is a button, `index.html:86` |
| Low | Cut-off text on neighbouring cards; coins bunched up on phones; squeezed lens icons at 320 | `src/style.css:75`, `src/game.js:675`, `src/style.css:117` |

## Limits

- Not tested: a physical phone, Safari or Firefox, a screen reader, native 200% zoom, and the sounds by ear.
- With every frame drawn, this machine without a GPU showed about 23 frames a second in the opening scene at 1280x800. Speed on
  real hardware was not measured. The rooms and lighting cost the same as in the original.
- The game needs a pointer or arrow keys and sight. A screen reader can use the menus, not the shooting.
- `og:image` is the relative path `./cover.webp`, because the address of the site is not known here. Some link previews need an
  absolute address.
- There is no `package.json` or lockfile. The project has no dependencies, and this assignment does not allow adding them.
