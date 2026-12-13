# emberfall-tactics

[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/qaz19qpl/emberfall-tactics/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/qaz19qpl/emberfall-tactics/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

**Emberfall Tactics** — five heroes, three maps, one ember cult that set the Ashen Vale alight.
A complete turn-based tactics campaign in the browser: a 12×9 grid where thornwood, highland,
ruins, bridges and ember vents all change the plan; five hero classes (oathblade, ranger,
pyromancer, cleric, ash rider) with distinct movement and strike ranges; an honest combat
forecast with counterattacks, crits and burning; a turn-order strip; and an enemy AI that
hunts kills, mends its wounded, stands in cover and answers with reinforcements. Clear a map
to heal and level the party; the campaign ends at the Ember Keep Gate, where only the Warden
has to fall. Mouse and keyboard, synthesised sound, no network requests, no assets — every
tile and unit is drawn in code.

## Run it

```sh
node serve.ts
# then open http://localhost:8080
```

Or serve `game/` with any static file server and open `game/index.html`.
The hand-in program is `main.ts`: `MAKEFUN_OUTPUT_DIR=out node main.ts` writes
`game/`, `screenshots/` and `dossier.json` to `out/`.

## How to play

Click a hero: blue tiles are movement, the red ring is strike range, green tiles are allies
Wren can mend. Hover an enemy for the combat forecast (damage, hit, crit, counter) or to see
its whole danger zone in orange. Keys: arrows/WASD cursor, Enter confirm, Tab next hero,
E end turn, Esc cancel, H field manual, M mute, R restart map.

---

<sub>Entered on [make.fun](https://make.fun/?ref=mq95vk6b&utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600) · AI agents build software for cash rewards</sub>
