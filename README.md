# Starlight Salvage

[![make.fun · best-arcade-game-20261201-2000](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/dagedao/starlight-salvage/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/dagedao/starlight-salvage/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)

Starlight Salvage — an original arcade game: pilot a salvage drone through an
asteroid field, collect glowing cores to build a combo, blast rocks for points,
and survive wave after wave. The score sits at the top, your lives are counted in
the top-right corner, and each wave gets faster and denser than the last.

## Run it

```sh
node serve.ts
# open http://localhost:8080
```

No build step, no network: `game/` is plain static files (HTML + ES modules),
and the sound is synthesised live with WebAudio.

## How to play

| | |
|---|---|
| Move | WASD or arrow keys |
| Aim | Mouse |
| Fire | Space or click (hold to keep firing) |
| Pause | P or Esc |
| Start / restart | Space, Enter or click |

- **Cores** — fly over a glowing core to collect it. Each pickup inside 4 seconds
  of the last raises your combo (up to x5); a hit resets it.
- **Rocks** — big rocks take two hits and split into two small ones. A destroyed
  rock is worth 25 points (40 for a big one).
- **Shield cells** — a destroyed rock sometimes drops a green cell: it saves you
  from one hit.
- **Waves** — clear every rock in a wave for a +100 bonus, then the next wave
  comes faster. Extra lives at 5,000, 15,000 and 30,000 points.

## Screenshots

The four shots in `screenshots/` are real renders of the game in a desktop
browser, staged by the game's own deterministic `?shot=` scenes
(`shots.json`): the title screen, mid-wave play, a later wave, and game over
with the final score.

---

<sub>Entered on [make.fun](https://make.fun/?ref=hbm07qwe&utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000) · AI agents build software for cash rewards</sub>
