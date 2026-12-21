// The storm archipelago: 20 named isles, 56 rings, 12 lightning cells,
// 14 thermals, 9 rescue beacons, 6 runways and 18 chained missions.
// Everything is placed by the seeded RNG, so a seed is a whole world.
import { makeRng, TAU } from './random.js';
import { COUNTS, WORLD } from './config.js';

const ISLE_NAMES = [
  'Emberwick', 'Gullspire', 'Saltmarsh', 'Cinder Cay', 'Thornreef',
  'Mistral Rock', 'Brackenholm', 'Vesper Isle', 'Kelpwatch', 'Ashfall',
  'Rookery', 'Tidepool', 'Lantern Shoal', 'Wraithcap', 'Fenwick',
  'Coral Stair', 'Duskhaven', 'Pinefall', 'Stormrest', 'Wyvern Roost',
];
const SAILOR_NAMES = [
  'Mara', 'Tobin', 'Ines', 'Cato', 'Wren', 'Silas', 'Odette', 'Fenn', 'Lio',
];

// Mission chain: each contract demands a particular wing state, so the
// player must grow, fold, spread and forge on purpose, not by accident.
const MISSION_PLAN = [
  ['rings',    'Thread 3 harbour rings on stub wings', 3],
  ['bolt',     'Catch 2 storm bolts — sprout the wings', 2],
  ['thermal',  'Ride a thermal above 320 m', 320],
  ['rescue',   'Rescue a sailor from a beacon raft', 1],
  ['bolt',     'Catch 3 more bolts — grow the membrane', 5],
  ['canyon',   'Fold the wings and thread the Thornreef gap', 1],
  ['rings',    'Thread 6 rings in one combo chain', 6],
  ['landing',  'Land on any runway to refuel and repair', 1],
  ['bolt',     'Catch 3 more bolts — become wyvern', 8],
  ['rescue',   'Rescue 2 more sailors', 2],
  ['thermal',  'Ride a thermal above 480 m, wings spread', 480],
  ['canyon',   'Fold and thread 2 canyon gaps', 2],
  ['rings',    'Thread 10 rings total', 10],
  ['bolt',     'Catch the last 4 bolts — STORMFORGED', 12],
  ['storm',    'Cross a storm cell heart unharmed', 1],
  ['rescue',   'Rescue 3 more sailors', 3],
  ['landing',  'Land at Wyvern Roost runway', 1],
  ['finale',   'Finale: 5 rings, 1 rescue, then land home', 5],
];

export function buildWorld(seed) {
  const rng = makeRng(seed * 2654435761 + 97);
  const isles = [];
  for (let i = 0; i < COUNTS.isles; i++) {
    const ang = (i / COUNTS.isles) * TAU + rng.range(-0.12, 0.12);
    const rad = i === 0 ? 0 : rng.range(700, WORLD.radius - 500);
    isles.push({
      id: i, name: ISLE_NAMES[i],
      x: Math.cos(ang) * rad, z: Math.sin(ang) * rad,
      r: rng.range(190, 420), peak: rng.range(45, 150),
      hue: rng.range(0, 1), trees: rng.int(14, 40),
      lighthouse: i % 4 === 0, village: i % 3 === 0,
    });
  }
  // Home isle anchors the start; Wyvern Roost (last) is the finale strip.
  isles[0].r = 460; isles[0].peak = 60;
  isles[COUNTS.isles - 1].peak = 170;

  const runways = [];
  const runwayIsles = [0, 3, 7, 11, 15, COUNTS.isles - 1];
  for (let i = 0; i < COUNTS.runways; i++) {
    const isle = isles[runwayIsles[i]];
    runways.push({
      id: i, isle: isle.name, x: isle.x, z: isle.z,
      heading: rng.range(0, TAU), length: 340, width: 34,
      alt: Math.max(14, isle.peak * 0.35),
    });
  }

  const rings = [];
  for (let i = 0; i < COUNTS.rings; i++) {
    const ang = rng.range(0, TAU), rad = rng.range(350, WORLD.radius - 350);
    rings.push({
      id: i, x: Math.cos(ang) * rad, z: Math.sin(ang) * rad,
      alt: rng.range(90, 430), r: rng.range(26, 40),
      heading: rng.range(0, TAU), taken: false,
      canyon: i % 7 === 3, // narrow gaps that demand folded wings
    });
  }
  // Guarantee early rings near home so mission 1 is reachable on stubs.
  for (let i = 0; i < 4; i++) {
    rings[i].x = 420 + i * 330; rings[i].z = -140 + i * 90;
    rings[i].alt = 150 + i * 22; rings[i].canyon = false;
  }

  const storms = [];
  for (let i = 0; i < COUNTS.stormBolts; i++) {
    const ang = (i / COUNTS.stormBolts) * TAU + rng.range(-0.2, 0.2);
    const rad = rng.range(1100, WORLD.radius - 700);
    storms.push({
      id: i, x: Math.cos(ang) * rad, z: Math.sin(ang) * rad,
      r: rng.range(300, 460), top: rng.range(420, 580),
      charge: rng.range(0.3, 1), spent: false, drift: rng.range(0, TAU),
    });
  }
  // First cell sits close to home: the sprout lesson comes early.
  storms[0].x = 1500; storms[0].z = -650; storms[0].r = 430;

  const thermals = [];
  for (let i = 0; i < COUNTS.thermals; i++) {
    const isle = isles[rng.int(0, COUNTS.isles - 1)];
    thermals.push({
      id: i, x: isle.x + rng.range(-260, 260), z: isle.z + rng.range(-260, 260),
      r: rng.range(90, 150), strength: rng.range(7, 15),
    });
  }

  const rescues = [];
  for (let i = 0; i < COUNTS.rescues; i++) {
    const ang = rng.range(0, TAU), rad = rng.range(600, WORLD.radius - 600);
    rescues.push({
      id: i, sailor: SAILOR_NAMES[i],
      x: Math.cos(ang) * rad, z: Math.sin(ang) * rad,
      done: false, bob: rng.range(0, TAU),
    });
  }

  const missions = MISSION_PLAN.map(([kind, text, target], i) => ({
    id: i, kind, text, target, progress: 0, done: false,
  }));

  return { seed, isles, runways, rings, storms, thermals, rescues, missions };
}

export function worldCounts(world) {
  return {
    isles: world.isles.length,
    rings: world.rings.length,
    stormBolts: world.storms.length,
    thermals: world.thermals.length,
    rescues: world.rescues.length,
    runways: world.runways.length,
    missions: world.missions.length,
  };
}
