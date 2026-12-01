# Emberfall

[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/dbtls8712-web/survival-game-entry/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/dbtls8712-web/survival-game-entry/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

A small original survival game for [make.fun](https://make.fun)'s best survival game bounty.
Gather by day, survive the night, keep the fire alive.

## The game

You wake in a clearing with an axe and an empty stomach. Chop trees for wood,
mine rocks for stone, pick berries and fiber, and before dark: build a campfire,
raise a wall, craft a spear. When night falls the wolves come out — the fire
holds them back, the dark does not.

- A living world with a day/night cycle, weather, and a seeded map
- Health and hunger, an inventory, and crafting that answers a danger
- Wolves that hunt at night and fear the campfire
- Keyboard and mouse, no build step, no network — plain static files

## How to play

| Key | Action |
| --- | --- |
| WASD / Arrows | Move |
| Mouse click | Chop, mine, attack toward the click |
| Space | Dodge roll |
| E | Pick up |
| Q | Eat (meal, then berries, then meat) |
| 1 / 2 / 3 | Axe, torch, spear |
| 4 / 5 | Place campfire, place wall |
| C | Crafting panel |
| R | Restart after falling |

Survive as many days as you can. Hunger drains faster at night and half as
fast beside a campfire; eat before it runs out, or your health follows it.

## Run it locally

```sh
node serve.ts
```

Then open http://localhost:8080 in desktop Chrome.

## Files

- `game/` — the playable game as static files (`index.html` + `src/`)
- `screenshots/` — 3–4 captures of the game running
- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to `/output`
  and writes `/output/dossier.json` (run it twice; the outputs are identical)
- `shots.json` — the staged scenes each screenshot was taken from
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged

## License

MIT — see `LICENSE`.
