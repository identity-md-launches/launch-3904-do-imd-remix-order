# Sniper Bossman

A one-page browser game: aim the scope, clear the runaway snacks before they pair up and multiply, sweep up coins, then
beat the boss that ends every level.

Based on [Feed Squeek](https://github.com/pepegobig/feed-squeek), whose code, rooms and MIT license this remix keeps.

## What the remix changes

- **A boss ends each level.** Grand Gouda, Baron Plum, Coach Pretzel or Captain Bao drops in when the floor is clear.
  - **The throw:** a jar goes up and a ring closes on it, then it flies at the scope. Shoot the jar.
  - **The slam:** a red lane opens where the scope is and fills from the top. Move the scope out before it is full.
  - The first throw warns for 2.2 s plus 1.7 s of flight, the first slam for 2.4 to 2.6 s. The shortest warnings, late in a fight,
    are a second jar's 0.75 s plus 1.35 s of flight and a second slam's 1.35 s.
  - After each attack the tray drops and shots count. The gold tie pin counts more. Three landed attacks end the round.
- **Coins and tasks.** A round has 50 coins and ten tasks, each once. The page shows both counts in play and at the end, and
  reports to `window.PlayToEarn` when the arcade provides it (`start`, `coin`, `task`, `end`). Without it nothing changes.
- **Left out:** the order form and its price, the shared leaderboard, the live wheel feed and every other network request.
  The hamster wheel now runs and rests by itself, and best runs stay on the device.
- **Small fixes:** the start control is on the first phone screen, there is a sound button, and arrow keys aim. The time
  part of the score fades over 140 s instead of 75 s because a round now includes a boss. One level's weapon has a new name.

## Run, preview and rebuild

There is nothing to install: the game is plain HTML, CSS and JavaScript with no dependencies, so it has no `package.json` and
no lockfile. The tools need Node 18 or newer.

```
node tools/build.mjs            # checks the sources and levels, then writes dist/
npx --yes serve dist            # or: python3 -m http.server -d dist
```

`dist/` is the finished site. Every path in it is relative, so it runs from any folder or inside a frame. The same files also
run from the repository root. `cover.webp` is a frame from the game in play, 1280x800.

## Check it

```
node --test tools/validate-level.test.mjs
npx --yes -p typescript tsc --noEmit --allowJs --checkJs --strict false --target es2022 --lib dom,dom.iterable,es2022 src/game.js src/levels.js src/arcade.d.ts
node tools/play-test.mjs        # plays the built game in Chromium; needs Playwright, see the file's first lines
```

[VALIDATION.md](VALIDATION.md) has the results and the limits of these checks. [DESIGN.md](DESIGN.md) describes the look.

| Path | What it is |
| --- | --- |
| `index.html`, `src/style.css`, `src/fonts.css` | Markup, styles, embedded fonts. |
| `src/game.js` | The game. The boss, coins and tasks start at "the round" and "the bossman". |
| `src/levels.js`, `levels/`, `LEVELS.md` | The level registry, the two extra levels and their format. |
| `examples/flooded-arcade.js` | A complete level to start from. Not in the game. |
| `tools/` | The build, the play test, the level checker and a level preview (needs `@napi-rs/canvas`). |
| `NOTICES.md`, `LICENSE` | Third-party notices and the original MIT license. |
