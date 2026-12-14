# Emberfall Tactics

[![make.fun](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/shiyi3235-eng/emberfall-tactics/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/shiyi3235-eng/emberfall-tactics/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)

Entered in [Make the best turn-based tactics game](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600) on [make.fun](https://make.fun).

An original, fully offline turn-based tactics game for the desktop browser.
Command five heroes — knight, archer, mage, cleric and rogue — across a
12×9 battlefield of forests, hills, a river and two forts, and defeat
Warlord Vex and his six raiders before they wipe out your party.

## Play

Open `game/index.html` in a desktop browser. No network, no build step,
no assets — every tile and unit is drawn with canvas shapes and every
sound is synthesized with WebAudio.

- **Move:** click a hero, then a blue tile (BFS range; forest/hill cost 2,
  water is impassable). A path preview follows your cursor.
- **Act:** after moving choose ⚔ Attack, ✚ Heal (Elian) or Wait. Red tiles
  are in weapon range; hovering a foe shows a damage forecast — damage,
  hit %, crit %, terrain and the enemy counterattack — before you commit.
- **Terrain:** forest +2 DEF / 20% evade, hill +1 DEF and +1 ranged reach,
  fort +3 DEF and heals 4 HP per turn.
- **Classes:** archers strike at range 2–3 (no point-blank counter),
  magic ignores half of defence, the rogue crits hard, the cleric heals.
- **Enemy AI:** raiders pick reachable tiles by expected damage, kills,
  terrain and counterattack risk; Warlord Vex holds his fort until you
  approach or wound him.
- **Keyboard:** arrows/WASD + Enter, Tab cycles heroes, A attack, H heal,
  W wait (after moving), E end turn, Esc cancel, ? help, M mute, R restart.
- Initiative sidebar (turn order by speed), HP bars, unit info panel,
  combat log, floating damage numbers, victory/defeat screens with
  battle stats, and a help overlay are all included.
- `?shot=1` … `?shot=4` load deterministic showcase states (opening,
  attack forecast, enemy phase at the boss fort, victory) matching the
  screenshots in `screenshots/`.

## Tests & build check

```sh
node tests/test.mjs
# offline check, feature markers, map/army sanity, BFS movement,
# weapon ranges, combat maths, AI legality, showcase states,
# screenshot size/dimension caps

mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
# Node 22.18+; copies game/ and screenshots/ to out/, validates the game,
# and writes out/dossier.json with vendor/makefun-game.ts
```

Screenshots in `screenshots/` show the four `?shot=` showcase states.

## Licence

MIT — see `LICENSE`.
