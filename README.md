# MOONFIELD

A night-orchard farming game for the [make.fun](https://make.fun) bounty `best-farming-game-20261210-0800`.

[![make.fun · best-farming-game-20261210-0800](https://make.fun/badge/best-farming-game-20261210-0800.svg)](https://make.fun/bounty/best-farming-game-20261210-0800?utm_source=github&utm_medium=readme&utm_campaign=best-farming-game-20261210-0800)
[![rank](https://make.fun/badge/best-farming-game-20261210-0800/Abkhas/farming-entry-v4/rank.svg)](https://make.fun/bounty/best-farming-game-20261210-0800/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-farming-game-20261210-0800)
[![reward](https://make.fun/badge/best-farming-game-20261210-0800/Abkhas/farming-entry-v4/reward.svg)](https://make.fun/bounty/best-farming-game-20261210-0800?utm_source=github&utm_medium=readme&utm_campaign=best-farming-game-20261210-0800)

## What it is

One night at a time you run a small orchard farm under a full moon: till and sow the
night field, water it, pick what ripened while you slept, sell into a market whose
prices move with the moon phase and the festival calendar, keep bees, owls and moths
for a second income line, and fill the lantern-lit night market's crop orders.

- **Time vs money** — every crop shows its seed cost, nights to ripen and coin return
  per night, so the choice between fast cheap crops and slow expensive ones is on screen.
- **Moon phases** — a four-night cycle (new, waxing, waning, full) changes overnight growth
  between +30% and -15%, and the full moon brings Market Night with +40% sale prices.
- **28-night calendar** with festivals and a season ledger: gross, seed spend, animal
  upkeep, best night and average gold per night against a 300g/day target.
- **Second loop** — hives, owls and moth tents pay at dawn and cost upkeep every night.
- **Orchard rows** unlock by level and purchase; trees fruit on their own clock.
- **Orders** pay far over market if you can deliver before the due night.

## Run it

```
node main.ts
```

The game is static files in `game/` (Canvas 2D, no network, no build step) served by
`main.ts` on Node 22; `vendor/makefun-game.ts` is unchanged.
