// Node selftest: proves every title number and exercises the hook
// mechanics (bolt forging, folding, rings, rescue, landing) headlessly.
import { COUNTS, TITLE } from '../game/src/config.js';
import { buildWorld, worldCounts } from '../game/src/world.js';
import { createWingState, catchBolt, toggleFold, aero, WING_STAGES } from '../game/src/wing.js';
import { createPlane, stepFlight } from '../game/src/flight.js';

let failures = 0;
function check(name, got, want) {
  const pass = got === want;
  if (!pass) failures++;
  console.log(`${pass ? 'PASS' : 'FAIL'} ${name}: got ${got} want ${want}`);
}

const world = buildWorld(7);
const counts = worldCounts(world);
check('title length <= 200', TITLE.length <= 200, true);
console.log(`title (${TITLE.length} chars): ${TITLE}`);
check('wings', COUNTS.wings, 2);
check('wing stages', WING_STAGES.length, COUNTS.wingStages);
check('storm bolts', counts.stormBolts, COUNTS.stormBolts);
check('missions', counts.missions, COUNTS.missions);
check('rings', counts.rings, COUNTS.rings);
check('isles', counts.isles, COUNTS.isles);
check('thermals', counts.thermals, COUNTS.thermals);
check('rescues', counts.rescues, COUNTS.rescues);
check('runways', counts.runways, COUNTS.runways);

// Growth ladder walks all five stages in order over 12 bolts.
const wing = createWingState();
const ladder = [wing.stage];
for (let i = 0; i < 12; i++) {
  const grown = catchBolt(wing);
  if (grown >= 0) ladder.push(grown);
}
check('growth ladder', ladder.join(','), '0,1,2,3,4');
check('storm immune at stage 5', aero(wing).stormImmune, true);

// Folding shrinks span and raises stall speed (canyon trade-off).
const spread = aero(wing);
toggleFold(wing);
wing.foldAmount = 1;
const folded = aero(wing);
check('fold shrinks span', folded.span < spread.span * 0.5, true);
check('fold raises stall', folded.stallSpeed > spread.stallSpeed, true);

// Deterministic world: same seed, identical placement.
const again = buildWorld(7);
check('deterministic isle', again.isles[5].x === world.isles[5].x, true);
check('deterministic ring', again.rings[9].alt === world.rings[9].alt, true);

// Flight sim: ring thread, rescue winch and runway landing all trigger.
const plane = createPlane();
const simWing = createWingState();
simWing.growth = 1;
const simWorld = buildWorld(7);
const ring = simWorld.rings[0];
plane.x = ring.x; plane.z = ring.z; plane.alt = ring.alt; plane.speed = 70;
stepFlight(plane, simWing, simWorld, { bank: 0, pitch: 0, throttleDelta: 0 }, 1 / 60, 0);
check('ring threaded', plane.ringsThreaded, 1);
const rescue = simWorld.rescues[0];
plane.x = rescue.x; plane.z = rescue.z; plane.alt = 60; plane.speed = 55;
stepFlight(plane, simWing, simWorld, { bank: 0, pitch: 0, throttleDelta: 0 }, 1 / 60, 1);
check('rescue winched', plane.rescuesDone, 1);
const strip = simWorld.runways[0];
plane.x = strip.x; plane.z = strip.z; plane.alt = strip.alt + 2;
plane.speed = 60; plane.pitch = 0; plane.fuel = 40;
for (let i = 0; i < 30; i++) {
  stepFlight(plane, simWing, simWorld, { bank: 0, pitch: 0, throttleDelta: -1 }, 1 / 60, 2 + i / 60);
  plane.x = strip.x; plane.z = strip.z; plane.alt = strip.alt;
}
check('landing counted', plane.landings >= 1, true);
check('refuel on strip', plane.fuel > 40, true);

// 600-step free flight stays finite and inside the world.
const free = createPlane();
const freeWing = createWingState();
freeWing.growth = 1;
for (let i = 0; i < 600; i++) {
  stepFlight(free, freeWing, buildWorld(7),
    { bank: Math.sin(i * 0.05) * 0.5, pitch: 0.15, throttleDelta: 0.1 }, 1 / 60, i / 60);
}
check('sim finite', Number.isFinite(free.x + free.alt + free.speed), true);

console.log(failures === 0 ? 'SELFTEST ALL PASS' : `SELFTEST ${failures} FAILURES`);
process.exit(failures === 0 ? 0 : 1);
