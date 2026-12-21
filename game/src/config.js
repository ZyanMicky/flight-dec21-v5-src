// WYVERNFORGE configuration: every number in the entry title lives here
// first, and the runtime selftest proves the world really contains them.
export const TITLE =
  'WYVERNFORGE — grow 2 living dragon wings through 5 stages by catching 12 storm bolts: ' +
  '18 missions, 56 rings, 20 isles, 14 thermals, 9 rescues, 6 runways, fold-to-thread canyons';

export const COUNTS = Object.freeze({
  wings: 2,          // one living dragon wing sprouts from each side of the hull
  wingStages: 5,     // stub -> sprout -> membrane -> wyvern -> stormforged
  stormBolts: 12,    // lightning cells whose bolts forge the next stage
  missions: 18,      // chained contracts, each demanding a wing state
  rings: 56,         // sky rings threaded for combo score
  isles: 20,         // named islands in the archipelago
  thermals: 14,      // rising-air columns only a full span can ride well
  rescues: 9,        // stranded sailors waiting on beacons
  runways: 6,        // landing strips that refuel and repair
});

export const WORLD = Object.freeze({
  radius: 5200,          // playable disc, metres from the home isle
  seaLevel: 0,
  ceiling: 640,          // soft altitude cap, metres
  campaignSeconds: 720,  // 12-minute storm season
  startFuel: 100,
  startHull: 100,
});

export const KEYS_HELP = [
  ['Arrows / A D', 'bank and turn'],
  ['Up Dn / W S', 'climb / dive'],
  ['Shift / Ctrl', 'throttle up / down'],
  ['F', 'fold / spread the dragon wings'],
  ['Space', 'flap burst (living wings beat)'],
  ['C', 'chase / cockpit camera'],
  ['P', 'autopilot to mission marker'],
  ['M', 'mute the storm choir'],
  ['Enter', 'start / restart the season'],
];
