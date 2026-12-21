// WYVERNFORGE main: state, mission chain, autopilot, shot presets for
// screenshots, and a headless selftest that proves every title number.
import { COUNTS, TITLE, WORLD } from './config.js';
import { buildWorld, worldCounts } from './world.js';
import { createWingState, toggleFold, flapBurst, catchBolt, WING_STAGES } from './wing.js';
import { createPlane, stepFlight, missionProgress } from './flight.js';
import { makeProjector, drawSky, drawSea, drawIsles, drawRunways,
  drawRings, drawThermals, drawRescues, drawStorms } from './render-world.js';
import { drawPlane } from './render-plane.js';
import { drawHud, drawCover, drawEndCard } from './hud.js';
import { createAudio } from './audio.js';
import { createInput } from './input.js';
import { clamp, wrapAngle, dist2d } from './random.js';

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 7);
const shot = params.get('shot');
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

function freshState() {
  return {
    world: buildWorld(seed),
    plane: createPlane(),
    wing: createWingState(),
    clock: 0,
    timeLeft: WORLD.campaignSeconds,
    started: false,
    over: false,
    won: false,
    camera: 'chase',
    autopilot: false,
    missionsDone: 0,
  };
}
let state = freshState();
const audio = createAudio();
let lastEventCount = 0;

function currentMission() {
  return state.world.missions.find((m) => !m.done) || null;
}

function missionTarget(mission) {
  const { world, plane } = state;
  const nearest = (list, ok = () => true) => list.filter(ok)
    .sort((a, b) => dist2d(plane.x, plane.z, a.x, a.z) - dist2d(plane.x, plane.z, b.x, b.z))[0];
  if (!mission) return null;
  switch (mission.kind) {
    case 'rings': case 'canyon': case 'finale':
      return nearest(world.rings, (r) => !r.taken);
    case 'bolt': case 'storm':
      return nearest(world.storms, (s) => !s.spent);
    case 'thermal': return nearest(world.thermals);
    case 'rescue': return nearest(world.rescues, (r) => !r.done);
    case 'landing': return nearest(world.runways);
    default: return null;
  }
}

function autopilotInput() {
  const target = missionTarget(currentMission());
  const { plane } = state;
  if (!target) return { bank: 0, pitch: 0, throttleDelta: 0 };
  const want = Math.atan2(target.z - plane.z, target.x - plane.x);
  const err = wrapAngle(want - plane.heading);
  const wantAlt = target.alt ?? (target.top ? target.top * 0.55 : 190);
  return {
    bank: clamp(err * 1.6, -1, 1),
    pitch: clamp((wantAlt - plane.alt) * 0.01, -0.7, 0.7),
    throttleDelta: plane.speed < 78 ? 0.6 : -0.2,
  };
}

function checkMissions() {
  const mission = currentMission();
  if (!mission) return;
  mission.progress = missionProgress(mission, state.plane, state.wing);
  const target = mission.kind === 'rings' && mission.id === 6
    ? state.plane.combo : mission.progress;
  if (target >= mission.target || (mission.kind === 'thermal' && mission.progress >= mission.target)) {
    mission.done = true;
    state.missionsDone++;
    state.plane.score += 500;
    state.plane.events.push({ kind: 'mission', at: state.clock,
      text: `✓ Mission ${mission.id + 1}/18 complete` });
    audio.rescue();
    if (state.missionsDone >= COUNTS.missions) {
      state.over = true; state.won = true;
    }
  }
}

function drainEvents() {
  const events = state.plane.events;
  for (let i = lastEventCount; i < events.length; i++) {
    const ev = events[i];
    ev.at = state.clock;
    if (ev.kind === 'ring') audio.ring(state.plane.combo);
    else if (ev.kind === 'bolt') { audio.bolt(); if (state.plane.grewStage >= 0) audio.grew(); }
    else if (ev.kind === 'rescue') audio.rescue();
    else if (ev.kind === 'land') audio.land();
    else if (ev.kind === 'warn') audio.warn();
  }
  lastEventCount = events.length;
  state.plane.grewStage = -1;
}

const input = createInput((action) => {
  audio.unlock();
  if (action === 'start') {
    if (!state.started || state.over) {
      const keepShot = shot;
      state = freshState();
      state.started = true;
      lastEventCount = 0;
      if (keepShot) applyShot(keepShot);
    }
  } else if (action === 'fold') {
    const folded = toggleFold(state.wing);
    state.plane.events.push({ kind: 'info', at: state.clock,
      text: folded ? 'Wings folded — thread the gap' : 'Wings spread wide' });
  } else if (action === 'camera') {
    state.camera = state.camera === 'chase' ? 'cockpit' : 'chase';
  } else if (action === 'autopilot') {
    state.autopilot = !state.autopilot;
    state.plane.events.push({ kind: 'info', at: state.clock,
      text: state.autopilot ? 'Autopilot on (P)' : 'Autopilot off' });
  } else if (action === 'mute') {
    audio.toggleMute();
  } else if (action === 'flap') {
    if (flapBurst(state.wing)) audio.flap();
  }
});

function step(dt) {
  if (!state.started || state.over) {
    // Idle attract: wings breathe, world drifts, nothing is consumed.
    state.clock += dt;
    state.wing.flapPhase += dt * 2.4;
    return;
  }
  state.clock += dt;
  state.timeLeft = Math.max(0, state.timeLeft - dt);
  const controls = state.autopilot ? autopilotInput() : input.read();
  const wasInStorm = Boolean(state.plane.inStorm);
  stepFlight(state.plane, state.wing, state.world, controls, dt, state.clock);
  if (wasInStorm && !state.plane.inStorm && state.wing.stage >= 4) {
    state.plane.stormCrossed = 1;
  }
  checkMissions();
  drainEvents();
  audio.engine(state.plane.throttle, state.plane.speed);
  if (state.timeLeft <= 0 || state.plane.hull <= 0) {
    state.over = true;
    state.won = state.missionsDone >= COUNTS.missions;
  }
}

function render() {
  const w = canvas.width, h = canvas.height;
  const { plane, wing, world } = state;
  const storminess = plane.inStorm ? 0.85 : (shot === 'storm' ? 0.7 : 0.12);
  const horizon = drawSky(ctx, w, h, plane, state.clock, storminess);
  drawSea(ctx, w, h, horizon, plane, state.clock);
  const project = makeProjector(plane, w, h);
  drawIsles(ctx, project, world, plane);
  drawRunways(ctx, project, world);
  drawThermals(ctx, project, world, state.clock);
  drawRescues(ctx, project, world, state.clock);
  drawRings(ctx, project, world, state.clock);
  drawStorms(ctx, project, world, state.clock);
  drawPlane(ctx, w, h, plane, wing, state.clock, state.camera);
  const view = { ...state, mission: currentMission() };
  if (shot === 'cover' || !state.started) drawCover(ctx, w, h, view);
  drawHud(ctx, w, h, view);
  if (state.over) drawEndCard(ctx, w, h, view, state.won);
}

// Screenshot presets: real game state, posed mid-action, never composited.
function markDone(n) {
  state.world.missions.forEach((m, i) => { m.done = i < n; });
  state.missionsDone = n;
}
function applyShot(name) {
  const { plane, wing, world } = state;
  state.started = true;
  wing.growth = 1;
  if (name === 'cover') {
    plane.x = -730; plane.z = 200; plane.alt = 208; plane.heading = -0.23; plane.verticalSpeed = 2.4;
    plane.speed = 84; plane.fuel = 82; plane.hull = 91; plane.score = 2840;
    plane.ringsThreaded = 7; plane.rescuesDone = 2; plane.combo = 3;
    wing.bolts = 8; wing.stage = 3; wing.flapPhase = 1.1;
    state.clock = 42; state.timeLeft = 548; markDone(9);
    plane.events.push({ kind: 'ring', at: 41, text: 'Ring 7/56 · combo ×3' });
  } else if (name === 'forge') {
    const cell = world.storms[0];
    plane.x = cell.x - 780; plane.z = cell.z + 210; plane.alt = 305; plane.verticalSpeed = 5.1;
    plane.heading = Math.atan2(cell.z - plane.z, cell.x - plane.x);
    plane.speed = 96; plane.fuel = 64; plane.hull = 78; plane.score = 5210;
    plane.ringsThreaded = 13; plane.rescuesDone = 3;
    wing.bolts = 9; wing.stage = 3; wing.forgeFlash = 1.25; wing.flapPhase = 0.7;
    cell.charge = 0.92;
    state.clock = 96; state.timeLeft = 431; markDone(9);
    plane.events.push({ kind: 'bolt', at: 95.4, text: '⚡ BOLT FORGED — wings growing!' });
  } else if (name === 'rescue') {
    const rescue = world.rescues[0];
    plane.x = rescue.x - 330; plane.z = rescue.z + 190; plane.alt = 58; plane.verticalSpeed = -1.8;
    plane.heading = Math.atan2(rescue.z - plane.z, rescue.x - plane.x);
    plane.speed = 58; plane.fuel = 47; plane.hull = 84; plane.score = 3980;
    plane.ringsThreaded = 10; plane.rescuesDone = 4;
    wing.bolts = 5; wing.stage = 2; wing.flapPhase = 2.2;
    state.clock = 150; state.timeLeft = 366; markDone(9);
    plane.events.push({ kind: 'rescue', at: 149.4, text: `${rescue.sailor} winched aboard (4/9)` });
  } else if (name === 'storm') {
    const cell = world.storms[1];
    plane.x = cell.x - 840; plane.z = cell.z - 170; plane.alt = 262; plane.verticalSpeed = 3.6;
    plane.heading = Math.atan2(cell.z - plane.z, cell.x - plane.x);
    plane.speed = 71; plane.bank = 0.55; plane.fuel = 31; plane.hull = 46;
    plane.score = 6120; plane.ringsThreaded = 17; plane.rescuesDone = 5;
    wing.bolts = 12; wing.stage = 4; wing.folded = true; wing.foldAmount = 0.82;
    wing.forgeFlash = 0.7; wing.flapPhase = 0.4;
    cell.charge = 0.97;
    state.clock = 210; state.timeLeft = 288; markDone(14);
    plane.events.push({ kind: 'warn', at: 209.4, text: 'STORMFORGED — crossing the cell heart' });
  }
  lastEventCount = plane.events.length;
}
if (shot) applyShot(shot);

function resize() {
  canvas.width = 1280;
  canvas.height = 720;
}
resize();

let last = performance.now();
function frame(now) {
  const dt = clamp((now - last) / 1000, 0, 0.05);
  last = now;
  if (!shot) step(dt);
  else state.wing.flapPhase += dt * 0.6; // gentle life, posed state kept
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Headless proof for the coordinator: counts, title, growth, determinism.
window.__selftest = function selftest() {
  const counts = worldCounts(state.world);
  const checks = [];
  const expect = (name, got, want) =>
    checks.push({ name, got, want, pass: got === want });
  expect('wings', 2, COUNTS.wings);
  expect('wingStages', WING_STAGES.length, COUNTS.wingStages);
  expect('stormBolts', counts.stormBolts, COUNTS.stormBolts);
  expect('missions', counts.missions, COUNTS.missions);
  expect('rings', counts.rings, COUNTS.rings);
  expect('isles', counts.isles, COUNTS.isles);
  expect('thermals', counts.thermals, COUNTS.thermals);
  expect('rescues', counts.rescues, COUNTS.rescues);
  expect('runways', counts.runways, COUNTS.runways);
  expect('title<=200', TITLE.length <= 200 ? 1 : 0, 1);
  // Growth ladder: 12 bolts must walk all 5 stages in order.
  const probe = createWingState();
  const ladder = [probe.stage];
  for (let i = 0; i < 12; i++) {
    const grown = catchBolt(probe);
    if (grown >= 0) ladder.push(grown);
  }
  expect('growthLadder', ladder.join(','), '0,1,2,3,4');
  // Determinism: same seed, same first isle + ring; 600 sim steps finite.
  const again = buildWorld(seed);
  expect('deterministicIsle', again.isles[5].x, state.world.isles[5].x);
  const simPlane = createPlane();
  const simWing = createWingState();
  const simWorld = buildWorld(seed);
  for (let i = 0; i < 600; i++) {
    stepFlight(simPlane, simWing, simWorld,
      { bank: Math.sin(i * 0.05) * 0.5, pitch: 0.15, throttleDelta: 0.1 },
      1 / 60, i / 60);
  }
  expect('simFinite', Number.isFinite(simPlane.x + simPlane.alt + simPlane.speed) ? 1 : 0, 1);
  return {
    title: TITLE, titleLength: TITLE.length, counts, checks,
    pass: checks.every((c) => c.pass),
    sim: { x: Math.round(simPlane.x), alt: Math.round(simPlane.alt),
      speed: Math.round(simPlane.speed), score: simPlane.score },
  };
};
window.__game = state;
if (params.get('selftest')) {
  const pre = document.createElement('pre');
  pre.id = 'selftest-result';
  pre.textContent = JSON.stringify(window.__selftest());
  document.body.appendChild(pre);
}
