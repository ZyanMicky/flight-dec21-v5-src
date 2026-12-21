// Flight model: a wooden hull whose aerodynamics are whatever the living
// wings currently are. Stall, wind, thermals, storm turbulence, fuel and
// hull all feed one deterministic step the selftest can replay headlessly.
import { clamp, wrapAngle, dist2d } from './random.js';
import { WORLD } from './config.js';
import { aero, stepWing, catchBolt } from './wing.js';

export function createPlane() {
  return {
    x: -650, z: 260, alt: 190,
    heading: 0.32, pitch: 0.02, bank: 0,
    speed: 62, throttle: 0.62,
    fuel: WORLD.startFuel, hull: WORLD.startHull,
    verticalSpeed: 0, stalled: false, landed: false,
    combo: 0, comboTimer: 0, score: 0,
    ringsThreaded: 0, rescuesDone: 0, landings: 0, canyonThreads: 0,
    windX: 3.5, windZ: -1.8, gust: 0,
    events: [],
  };
}

function pushEvent(plane, kind, text) {
  plane.events.push({ kind, text });
  if (plane.events.length > 24) plane.events.shift();
}

// One fixed step. `input` is {bank, pitch, throttleDelta, flap} in -1..1.
export function stepFlight(plane, wing, world, input, dt, clock) {
  const a = aero(wing);
  stepWing(wing, dt, plane.speed, plane.bank);

  plane.bank += clamp(input.bank * 1.5 - plane.bank, -dt * 2.4, dt * 2.4);
  plane.heading = wrapAngle(plane.heading + plane.bank * a.turnRate * dt * 0.62);
  plane.pitch = clamp(plane.pitch + input.pitch * dt * 0.55, -0.62, 0.58);
  plane.throttle = clamp(plane.throttle + input.throttleDelta * dt * 0.7, 0, 1);

  const thrust = plane.throttle * 118;
  const gravityDrag = Math.sin(plane.pitch) * 52;
  const targetSpeed = clamp((26 + thrust - gravityDrag) / a.drag, 12, 168);
  plane.speed += clamp(targetSpeed - plane.speed, -dt * 26, dt * 20);

  plane.stalled = plane.speed < a.stallSpeed && !plane.landed;
  let climb = Math.sin(plane.pitch) * plane.speed * a.lift;
  climb += wing.flapBoost * 16;
  if (plane.stalled) climb -= 26;

  // Thermals only lift a spread membrane-or-better wing.
  let inThermal = 0;
  for (const th of world.thermals) {
    if (dist2d(plane.x, plane.z, th.x, th.z) < th.r) {
      inThermal = Math.max(inThermal, th.strength * a.thermalGrip);
    }
  }
  climb += inThermal;
  plane.inThermal = inThermal;

  // Storm cells: turbulence and hull strain until STORMFORGED immunity,
  // and the bolt catch that forges the next wing stage.
  plane.inStorm = null;
  for (const cell of world.storms) {
    if (cell.spent) continue;
    const d = dist2d(plane.x, plane.z, cell.x, cell.z);
    if (d < cell.r && plane.alt < cell.top) {
      plane.inStorm = cell;
      plane.gust = Math.sin(clock * 7.3 + cell.id) * (a.stormImmune ? 0.15 : 1);
      if (!a.stormImmune) plane.hull = Math.max(0, plane.hull - dt * 2.6);
      cell.charge += dt * 0.55;
      if (cell.charge >= 1 && d < cell.r * 0.62) {
        cell.spent = true;
        const grown = catchBolt(wing);
        plane.score += 400;
        pushEvent(plane, 'bolt',
          grown >= 0 ? `BOLT FORGED — wings grew: stage ${grown + 1}/5`
                     : `Bolt caught ${wing.bolts}/12`);
        if (grown >= 0) plane.grewStage = grown;
      }
    }
  }
  if (!plane.inStorm) plane.gust *= 0.92;

  plane.verticalSpeed = climb + plane.gust * 6;
  plane.alt = clamp(plane.alt + plane.verticalSpeed * dt, 0, WORLD.ceiling);

  const vx = Math.cos(plane.heading) * plane.speed + plane.windX;
  const vz = Math.sin(plane.heading) * plane.speed + plane.windZ;
  plane.x += vx * dt;
  plane.z += vz * dt;
  const fromHome = Math.hypot(plane.x, plane.z);
  if (fromHome > WORLD.radius) {
    plane.x *= WORLD.radius / fromHome;
    plane.z *= WORLD.radius / fromHome;
    pushEvent(plane, 'warn', 'Storm wall — turn back to the isles');
  }

  plane.fuel = Math.max(0, plane.fuel - dt * (0.22 + plane.throttle * 0.5));
  if (plane.fuel <= 0) plane.throttle = Math.max(0, plane.throttle - dt * 0.4);

  // Rings: thread the disc; canyon rings only count folded.
  for (const ring of world.rings) {
    if (ring.taken) continue;
    const d = dist2d(plane.x, plane.z, ring.x, ring.z);
    if (d < ring.r && Math.abs(plane.alt - ring.alt) < ring.r) {
      if (ring.canyon && wing.foldAmount < 0.75) {
        pushEvent(plane, 'warn', 'Canyon gap — fold the wings (F) first');
        ring.taken = true; ring.missed = true;
        continue;
      }
      ring.taken = true;
      plane.ringsThreaded++;
      if (ring.canyon) plane.canyonThreads++;
      plane.combo++; plane.comboTimer = 9;
      plane.score += 120 * Math.max(1, plane.combo);
      pushEvent(plane, 'ring', `Ring ${plane.ringsThreaded}/56 · combo ×${plane.combo}`);
    }
  }
  plane.comboTimer -= dt;
  if (plane.comboTimer <= 0) plane.combo = 0;

  // Rescues: low slow pass over the raft winches the sailor aboard.
  for (const rescue of world.rescues) {
    if (rescue.done) continue;
    const d = dist2d(plane.x, plane.z, rescue.x, rescue.z);
    if (d < 70 && plane.alt < 85 && plane.speed < 78) {
      rescue.done = true;
      plane.rescuesDone++;
      plane.score += 600;
      pushEvent(plane, 'rescue', `${rescue.sailor} winched aboard (${plane.rescuesDone}/9)`);
    }
  }

  // Landing: gentle touchdown on a strip refuels and repairs.
  plane.landed = false;
  for (const strip of world.runways) {
    const d = dist2d(plane.x, plane.z, strip.x, strip.z);
    if (d < strip.length * 0.42 && plane.alt <= strip.alt + 6) {
      if (plane.verticalSpeed < -16 || plane.speed > 105) {
        plane.hull = Math.max(0, plane.hull - dt * 30);
        pushEvent(plane, 'warn', 'Hard arrival — hull straining');
      } else {
        plane.landed = true;
        plane.alt = strip.alt;
        plane.fuel = Math.min(100, plane.fuel + dt * 22);
        plane.hull = Math.min(100, plane.hull + dt * 14);
        if (!strip.counted) {
          strip.counted = true;
          plane.landings++;
          plane.score += 350;
          pushEvent(plane, 'land', `Landed at ${strip.isle} — refuel + repair`);
        }
      }
    }
    if (d > strip.length) strip.counted = false;
  }

  // Sea and isle collision.
  if (plane.alt <= 2 && !plane.landed) {
    plane.hull = Math.max(0, plane.hull - dt * 34);
    plane.alt = 2;
    pushEvent(plane, 'warn', 'Skimming the sea — climb!');
  }
  for (const isle of world.isles) {
    const d = dist2d(plane.x, plane.z, isle.x, isle.z);
    const ground = isle.peak * Math.max(0, 1 - d / isle.r);
    if (d < isle.r && plane.alt < ground && !plane.landed) {
      plane.hull = Math.max(0, plane.hull - dt * 40);
      plane.alt = ground + 2;
      pushEvent(plane, 'warn', `${isle.name} ridge — pull up!`);
    }
  }
  return plane;
}

// Mission progress is derived from the plane's counters each frame, so
// the chain can never drift out of sync with what actually happened.
export function missionProgress(mission, plane, wing) {
  switch (mission.kind) {
    case 'rings': return plane.ringsThreaded;
    case 'bolt': return wing.bolts;
    case 'thermal': return plane.inThermal > 2 ? Math.round(plane.alt) : 0;
    case 'rescue': return plane.rescuesDone;
    case 'canyon': return plane.canyonThreads;
    case 'landing': return plane.landings;
    case 'storm': return wing.stage >= 4 && plane.inStorm ? 1 : (plane.stormCrossed || 0);
    case 'finale': return Math.min(plane.ringsThreaded, 5);
    default: return 0;
  }
}
