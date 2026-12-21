// The hook: two living dragon wings sprout from the wooden hull and are
// forged, stage by stage, by catching lightning inside storm cells.
// Each stage is a different aeroplane: lift, stall speed, turn rate and
// flap power all change, and folding the wings trades span for speed so
// the plane can thread canyons a full wyvern span cannot enter.
import { clamp } from './random.js';

export const WING_STAGES = [
  { name: 'STUB',        span: 0.34, lift: 0.62, stall: 46, turn: 0.55, flap: 0.0,  bolts: 0,
    blurb: 'bare spars, barely a wing' },
  { name: 'SPROUT',      span: 0.55, lift: 0.78, stall: 40, turn: 0.72, flap: 0.35, bolts: 2,
    blurb: 'green shoots, first weak beats' },
  { name: 'MEMBRANE',    span: 0.78, lift: 0.95, stall: 33, turn: 0.92, flap: 0.65, bolts: 5,
    blurb: 'membrane catches thermals' },
  { name: 'WYVERN',      span: 1.0,  lift: 1.12, stall: 27, turn: 1.12, flap: 1.0,  bolts: 8,
    blurb: 'clawed wings, full living span' },
  { name: 'STORMFORGED', span: 1.18, lift: 1.3,  stall: 22, turn: 1.3,  flap: 1.45, bolts: 12,
    blurb: 'lightning veins, storm-immune' },
];

export function stageForBolts(bolts) {
  let stage = 0;
  for (let i = 0; i < WING_STAGES.length; i++) {
    if (bolts >= WING_STAGES[i].bolts) stage = i;
  }
  return stage;
}

export function createWingState() {
  return {
    bolts: 0,            // lightning strikes caught and forged in
    stage: 0,            // index into WING_STAGES
    growth: 0,           // 0..1 animated progress toward the stage span
    folded: false,       // F toggles the fold
    foldAmount: 0,       // 0 spread .. 1 fully folded, animated
    flapPhase: 0,        // wingbeat clock, radians
    flapBoost: 0,        // decaying lift from a Space flap burst
    forgeFlash: 0,       // seconds of lightning glow after a catch
    scalesShed: 0,       // cosmetic counter: scales lost to hard turns
  };
}

// Catch one bolt. Returns the new stage index if the wings just grew.
export function catchBolt(wing) {
  wing.bolts = Math.min(12, wing.bolts + 1);
  wing.forgeFlash = 1.6;
  const grown = stageForBolts(wing.bolts);
  if (grown > wing.stage) {
    wing.stage = grown;
    return grown;
  }
  return -1;
}

export function toggleFold(wing) {
  wing.folded = !wing.folded;
  return wing.folded;
}

// Effective aerodynamics right now, fold and growth included.
export function aero(wing) {
  const s = WING_STAGES[wing.stage];
  const fold = wing.foldAmount;
  const span = s.span * (1 - 0.72 * fold) * (0.55 + 0.45 * wing.growth);
  return {
    span,
    lift: s.lift * (1 - 0.55 * fold),
    stallSpeed: s.stall * (1 + 0.65 * fold),
    turnRate: s.turn * (1 - 0.35 * fold),
    flapPower: s.flap * (1 - fold),
    drag: 1 + 0.5 * (s.span - 0.34) - 0.35 * fold,
    stormImmune: wing.stage >= 4,
    thermalGrip: clamp((wing.stage - 1) / 3, 0, 1) * (1 - fold),
  };
}

export function stepWing(wing, dt, airspeed, bank) {
  const targetGrowth = 1;
  wing.growth += clamp(targetGrowth - wing.growth, -dt * 0.25, dt * 0.25);
  const foldTarget = wing.folded ? 1 : 0;
  wing.foldAmount += clamp(foldTarget - wing.foldAmount, -dt * 1.8, dt * 1.8);
  const beat = 2.2 + airspeed * 0.012 + wing.stage * 0.35;
  wing.flapPhase += dt * beat * (1 - 0.8 * wing.foldAmount);
  wing.flapBoost = Math.max(0, wing.flapBoost - dt * 0.9);
  wing.forgeFlash = Math.max(0, wing.forgeFlash - dt);
  if (Math.abs(bank) > 0.85 && wing.stage >= 2) wing.scalesShed += dt * 2;
}

export function flapBurst(wing) {
  const a = aero(wing);
  if (a.flapPower <= 0.05) return false;
  wing.flapBoost = Math.min(1.4, wing.flapBoost + a.flapPower);
  wing.flapPhase = Math.PI * 0.5; // restart the beat at full raise
  return true;
}

export function nextStageNeed(wing) {
  const next = WING_STAGES[wing.stage + 1];
  if (!next) return null;
  return { name: next.name, boltsLeft: next.bolts - wing.bolts };
}
