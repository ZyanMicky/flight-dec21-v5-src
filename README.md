# WYVERNFORGE — grow 2 living dragon wings through 5 stages by catching 12 storm bolts: 18 missions, 56 rings, 20 isles, 14 thermals, 9 rescues, 6 runways, fold-to-thread canyons

[![make.fun](https://make.fun/badge/best-flight-game-20261220-1200.svg)](https://make.fun/c/best-flight-game-20261220-1200)
[![rank](https://make.fun/badge/best-flight-game-20261220-1200/ZyanMicky/flight-dec21-v5-src/rank.svg)](https://make.fun/c/best-flight-game-20261220-1200)
[![reward](https://make.fun/badge/best-flight-game-20261220-1200/ZyanMicky/flight-dec21-v5-src/reward.svg)](https://make.fun/c/best-flight-game-20261220-1200)

A wooden mail-plane sprouts two **living dragon wings** and forges them,
stage by stage — stub, sprout, membrane, wyvern, stormforged — by catching
lightning inside 12 storm cells. Each stage is a different aeroplane: lift,
stall speed, turn rate and flap power all change. Fold the wings to thread
canyon gaps a full span cannot enter; spread them to ride 14 thermals.

18 chained missions demand each wing state on purpose, across 56 rings,
20 named isles, 9 sailor rescues and 6 runways, in a 12-minute storm season
with fuel, hull, stall, wind, combo scoring, chase and cockpit cameras,
autopilot and a synthesised storm choir. Seeded and deterministic.

## Play

Open `game/index.html` in a desktop browser, or `node serve.ts` and visit
http://localhost:8080. Press Enter to start.

- Arrows / A D — bank and turn · Up Dn / W S — climb / dive
- Shift / Ctrl — throttle · F — fold / spread the dragon wings
- Space — flap burst · C — chase / cockpit camera
- P — autopilot · M — mute

## Verify

`node tests/selftest.mjs` proves every number in the title and exercises
bolt forging, folding, rings, rescue and landing headlessly.
`MAKEFUN_OUTPUT_DIR=out node main.ts` writes the hand-in dossier.

Built for [make.fun](https://make.fun/c/best-flight-game-20261220-1200) —
join with referral `3p4skphc`: https://make.fun/?ref=3p4skphc
