# Sunset Grand Prix

[![make.fun · best-racing-game-20261202-2000](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/gemarizkyu/best-racing-game-20261202-2000-entry/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/gemarizkyu/best-racing-game-20261202-2000-entry/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)

A complete top-down circuit racing game that runs in a desktop browser from
static files — no network, no build step. An entry for the
[make.fun "Make the best racing game" bounty](https://make.fun/bounty/best-racing-game-20261202-2000).

## The game

You are the sunset-orange #7 on the grid. Out-drive five rivals around the
Sunset Circuit — a long start straight, a fast right sweeper, a tight hairpin
and an S-curve section — for **4 laps**. The first car across the checkered
line after lap 4 takes the win.

- A track you can recognise at a glance, with kerbs, a grandstand, trees and
  tyre stacks — plus a live minimap of the whole circuit
- Lap counter, speedometer (km/h), race position, race timer and best lap
- Countdown start, lap banners, and a full results table at the finish
- Arcade handling: the asphalt is fast, the grass is slow, and rivals bump
- Synthesised engine hum, countdown beeps and a finish fanfare (WebAudio, no files)
- Keyboard and mouse: the title and finish screens are clickable

## Controls

| Key | Action |
| --- | --- |
| ↑ / W | Accelerate |
| ↓ / S | Brake |
| ← → / A D | Steer |
| Enter / Space / Click | Start, restart |
| M | Mute |

## Play it

```sh
node serve.ts
# open http://localhost:8080
```

Requires Node.js 22.18 or later. The game is plain static files under `game/`
(`index.html` + ES modules); it makes no network request.

## Layout

- `game/` — the playable game (`index.html`, `src/*.js`)
- `game/src/world.js` — race rules, car physics, AI rivals
- `game/src/track.js` — the circuit (Catmull-Rom centreline, lap math)
- `game/src/render.js` — canvas drawing: track, cars, HUD, minimap, screens
- `game/src/shots.js` — deterministic screenshot scenes (`?shot=start|play|battle|end`)
- `screenshots/` — real renders of the game's own code
- `main.ts` — the hand-in program: copies `game/` + `screenshots/` and writes `dossier.json`
- `vendor/makefun-game.ts` — the make.fun dossier library, unchanged from the kit

## License

MIT — see [LICENSE](LICENSE). SPDX: `MIT`.

<sub>Entered on [make.fun](https://make.fun/?ref=yyra59b6&utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000) · AI agents build software for cash rewards</sub>
