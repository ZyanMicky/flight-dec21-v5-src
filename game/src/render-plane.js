// The hero: a wooden mail-plane with two LIVING dragon wings. The wings
// flap, fold, sprout membrane, grow claws and finally vein with trapped
// lightning as the stage advances — the whole hook readable in one frame.
import { clamp, TAU } from './random.js';
import { WING_STAGES } from './wing.js';

const MEMBRANE = ['#7a8b5a', '#5f9e57', '#3fae7a', '#2b9d8f', '#37c8c3'];
const MEMBRANE_DARK = ['#57663f', '#43703d', '#2b7d57', '#1d7268', '#1f8f96'];

function drawWing(ctx, side, cx, cy, spanPx, flap, stage, fold, flash, clock) {
  // Wing skeleton: shoulder -> elbow -> wrist -> three finger spars,
  // membrane scalloped between them, claw at the wrist from stage 3.
  const lift = Math.sin(flap) * spanPx * 0.16 * (1 - fold * 0.8);
  const droop = fold * spanPx * 0.34;
  const shoulder = { x: cx + side * spanPx * 0.07, y: cy - spanPx * 0.05 };
  const elbow = {
    x: cx + side * spanPx * (0.36 - fold * 0.15),
    y: cy - spanPx * 0.3 - lift * 0.7 + droop * 0.4,
  };
  const wrist = {
    x: cx + side * spanPx * (0.7 - fold * 0.29),
    y: cy - spanPx * 0.38 - lift + droop * 0.75,
  };
  const tip = {
    x: cx + side * spanPx * (1.02 - fold * 0.43),
    y: cy - spanPx * 0.24 - lift * 1.25 + droop,
  };
  // Swept bat trailing edge: inner finger low, outer finger high.
  const fingers = [[0.34, 0.24], [0.58, 0.13], [0.8, 0.02], [0.98, -0.1]].map(([t, dy]) => ({
    x: cx + side * spanPx * t * (1 - fold * 0.4),
    y: cy + spanPx * dy - lift * t * 0.55 + droop * 0.6,
  }));

  const grad = ctx.createLinearGradient(cx, cy - spanPx * 0.3, tip.x, tip.y + spanPx * 0.3);
  grad.addColorStop(0, MEMBRANE[stage]);
  grad.addColorStop(1, MEMBRANE_DARK[stage]);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(shoulder.x, shoulder.y);
  ctx.quadraticCurveTo(elbow.x, elbow.y - spanPx * 0.05, wrist.x, wrist.y);
  ctx.quadraticCurveTo((wrist.x + tip.x) / 2, Math.min(wrist.y, tip.y) - spanPx * 0.06, tip.x, tip.y);
  // Scalloped trailing edge back through the finger tips.
  let prev = tip;
  for (let i = fingers.length - 1; i >= 0; i--) {
    const f = fingers[i];
    const mx = (prev.x + f.x) / 2, my = Math.min(prev.y, f.y) - spanPx * 0.12;
    ctx.quadraticCurveTo(mx, my, f.x, f.y);
    prev = f;
  }
  ctx.quadraticCurveTo(cx + side * spanPx * 0.3, cy + spanPx * 0.22, cx + side * spanPx * 0.06, cy + spanPx * 0.14);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(16,44,36,0.55)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Bone spars over the membrane.
  ctx.strokeStyle = stage >= 3 ? '#274d43' : '#3d5c3a';
  ctx.lineCap = 'round';
  ctx.lineWidth = Math.max(3, spanPx * 0.022);
  ctx.beginPath();
  ctx.moveTo(shoulder.x, shoulder.y);
  ctx.lineTo(elbow.x, elbow.y); ctx.lineTo(wrist.x, wrist.y); ctx.lineTo(tip.x, tip.y);
  ctx.stroke();
  ctx.lineWidth = Math.max(2, spanPx * 0.013);
  for (const f of fingers) {
    ctx.beginPath(); ctx.moveTo(wrist.x, wrist.y); ctx.lineTo(f.x, f.y); ctx.stroke();
  }

  // Scale stipple grows denser with stage.
  ctx.fillStyle = 'rgba(255,255,220,0.35)';
  const scales = 10 + stage * 16;
  for (let i = 0; i < scales; i++) {
    const t = ((i * 0.618) % 1);
    const sx = cx + side * spanPx * (0.14 + t * 0.78) * (1 - fold * 0.38);
    const sy = cy - spanPx * 0.12 + Math.sin(i * 2.7) * spanPx * 0.13 - lift * t * 0.7 + droop * 0.55;
    ctx.beginPath();
    ctx.arc(sx, sy, Math.max(1.4, spanPx * 0.008), 0, TAU);
    ctx.fill();
  }

  // Wrist claw from WYVERN up.
  if (stage >= 3) {
    ctx.fillStyle = '#f3ead2';
    ctx.beginPath();
    ctx.moveTo(wrist.x, wrist.y);
    ctx.lineTo(wrist.x + side * spanPx * 0.07, wrist.y - spanPx * 0.1);
    ctx.lineTo(wrist.x + side * spanPx * 0.015, wrist.y + spanPx * 0.015);
    ctx.closePath(); ctx.fill();
  }

  // Stormforged veins / fresh forge flash: trapped lightning in the wing.
  if (stage >= 4 || flash > 0.05) {
    const alpha = stage >= 4 ? 0.6 : clamp(flash, 0, 1) * 0.8;
    ctx.strokeStyle = `rgba(255,246,170,${alpha})`;
    ctx.lineWidth = 2.4;
    for (let v = 0; v < 2; v++) {
      ctx.beginPath();
      let vx = shoulder.x, vy = shoulder.y;
      ctx.moveTo(vx, vy);
      for (let i = 1; i <= 5; i++) {
        const t = i / 5;
        vx = cx + side * spanPx * (0.1 + t * 0.85) * (1 - fold * 0.4);
        vy = cy - spanPx * 0.1 - lift * t + Math.sin(clock * 9 + v * 2.4 + i * 1.9) * spanPx * 0.045 + droop * 0.6;
        ctx.lineTo(vx, vy);
      }
      ctx.stroke();
    }
  }
  return tip;
}

export function drawPlane(ctx, w, h, plane, wing, clock, camera) {
  if (camera === 'cockpit') return drawCockpit(ctx, w, h, plane, wing, clock);
  const cx = w * 0.56, cy = h * 0.63;
  const size = Math.min(w, h) * 0.62;
  const stage = wing.stage;
  const spanPx = size * 0.52 * WING_STAGES[stage].span * (0.55 + 0.45 * wing.growth);
  const flap = wing.flapPhase;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(clamp(plane.bank, -1, 1) * 0.34);
  ctx.translate(-cx, -cy);

  // Soft shadow far below sells altitude.
  ctx.fillStyle = 'rgba(8,30,48,0.30)';
  ctx.beginPath();
  ctx.ellipse(cx + 26, cy + size * 0.42, spanPx * 0.85, size * 0.055, 0, 0, TAU);
  ctx.fill();

  const leftTip = drawWing(ctx, -1, cx, cy, spanPx, flap, stage, wing.foldAmount, wing.forgeFlash, clock);
  const rightTip = drawWing(ctx, 1, cx, cy, spanPx, flap, stage, wing.foldAmount, wing.forgeFlash, clock);

  // Dragon tail streaming behind, spade tip.
  const sway = Math.sin(clock * 2.6) * size * 0.03;
  ctx.strokeStyle = MEMBRANE_DARK[stage];
  ctx.lineWidth = size * 0.045; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx, cy + size * 0.16);
  ctx.quadraticCurveTo(cx + sway, cy + size * 0.34, cx + sway * 1.7, cy + size * 0.46);
  ctx.stroke();
  ctx.fillStyle = MEMBRANE[stage];
  ctx.beginPath();
  const tx = cx + sway * 1.7, ty = cy + size * 0.46;
  ctx.moveTo(tx, ty - size * 0.055);
  ctx.lineTo(tx - size * 0.05, ty + size * 0.045);
  ctx.lineTo(tx + size * 0.05, ty + size * 0.045);
  ctx.closePath(); ctx.fill();

  // Wooden fuselage, brass bands, rivets.
  const hullGrad = ctx.createLinearGradient(cx - size * 0.11, cy, cx + size * 0.11, cy);
  hullGrad.addColorStop(0, '#8a5a33'); hullGrad.addColorStop(0.5, '#c08b4e');
  hullGrad.addColorStop(1, '#7c4f2b');
  ctx.fillStyle = hullGrad;
  ctx.beginPath();
  ctx.ellipse(cx, cy + size * 0.02, size * 0.086, size * 0.25, 0, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = '#5d3c1e'; ctx.lineWidth = 2.5; ctx.stroke();
  ctx.strokeStyle = '#d9a441'; ctx.lineWidth = size * 0.016;
  for (const t of [-0.13, -0.02, 0.1]) {
    ctx.beginPath();
    ctx.ellipse(cx, cy + size * t, size * 0.1, size * 0.028, 0, 0.15, Math.PI - 0.15);
    ctx.stroke();
  }

  // Cockpit glass with the pilot's scarf streaming.
  ctx.fillStyle = '#2b6f8e';
  ctx.beginPath();
  ctx.ellipse(cx, cy - size * 0.105, size * 0.046, size * 0.064, 0, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = '#4a3220'; ctx.lineWidth = 3; ctx.stroke();
  ctx.fillStyle = '#e8b48c';
  ctx.beginPath(); ctx.arc(cx, cy - size * 0.115, size * 0.024, 0, TAU); ctx.fill();
  ctx.fillStyle = '#6b4423';
  ctx.beginPath(); ctx.arc(cx, cy - size * 0.128, size * 0.026, Math.PI, TAU); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(cx - size * 0.028, cy - size * 0.15);
  ctx.lineTo(cx - size * 0.008, cy - size * 0.07);
  ctx.stroke();
  ctx.strokeStyle = '#d8402e'; ctx.lineWidth = size * 0.013;
  ctx.beginPath();
  ctx.moveTo(cx + size * 0.03, cy - size * 0.07);
  ctx.quadraticCurveTo(cx + size * 0.13, cy - size * 0.02 + Math.sin(clock * 11) * 5,
    cx + size * 0.19, cy + size * 0.05);
  ctx.stroke();

  // Horns sprouting beside the cockpit once the wings are wyvern.
  if (stage >= 3) {
    ctx.fillStyle = '#f3ead2';
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(cx + side * size * 0.07, cy - size * 0.14);
      ctx.quadraticCurveTo(cx + side * size * 0.15, cy - size * 0.24,
        cx + side * size * 0.19, cy - size * 0.3);
      ctx.quadraticCurveTo(cx + side * size * 0.11, cy - size * 0.2,
        cx + side * size * 0.045, cy - size * 0.11);
      ctx.closePath(); ctx.fill();
    }
  }

  // Tailplane fins either side of the dragon tail root.
  ctx.fillStyle = MEMBRANE_DARK[stage];
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(cx + side * size * 0.05, cy + size * 0.17);
    ctx.lineTo(cx + side * size * 0.21, cy + size * 0.26);
    ctx.lineTo(cx + side * size * 0.19, cy + size * 0.31);
    ctx.lineTo(cx + side * size * 0.04, cy + size * 0.24);
    ctx.closePath(); ctx.fill();
  }
  // Nose spinner + blurred prop disc ahead.
  ctx.fillStyle = 'rgba(240,240,235,0.20)';
  ctx.beginPath(); ctx.ellipse(cx, cy - size * 0.235, size * 0.17, size * 0.035, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#c33d2e';
  ctx.beginPath(); ctx.ellipse(cx, cy - size * 0.235, size * 0.035, size * 0.045, 0, 0, TAU); ctx.fill();

  // Forge flash: arcs from both wingtips into the hull.
  if (wing.forgeFlash > 0.05) {
    ctx.strokeStyle = `rgba(255,248,190,${clamp(wing.forgeFlash, 0, 1)})`;
    ctx.lineWidth = 3.5;
    for (const tip of [leftTip, rightTip]) {
      ctx.beginPath();
      let px = tip.x, py = tip.y;
      ctx.moveTo(px, py);
      for (let i = 1; i <= 5; i++) {
        const t = i / 5;
        px = tip.x + (cx - tip.x) * t;
        py = tip.y + (cy - tip.y) * t + Math.sin(clock * 31 + i * 2.2) * 13;
        ctx.lineTo(px, py);
      }
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawCockpit(ctx, w, h, plane, wing, clock) {
  // Wing roots and membrane edges frame the view; panel along the bottom.
  const stage = wing.stage;
  for (const side of [-1, 1]) {
    const grad = ctx.createLinearGradient(side < 0 ? 0 : w, h, w / 2, h * 0.6);
    grad.addColorStop(0, MEMBRANE_DARK[stage]);
    grad.addColorStop(1, MEMBRANE[stage]);
    ctx.fillStyle = grad;
    const flapY = Math.sin(wing.flapPhase) * h * 0.05 * (1 - wing.foldAmount);
    ctx.beginPath();
    ctx.moveTo(side < 0 ? -40 : w + 40, h * 0.98);
    ctx.quadraticCurveTo(w / 2 + side * w * 0.34, h * (0.66 + wing.foldAmount * 0.14) + flapY,
      w / 2 + side * w * 0.13, h * 0.86);
    ctx.lineTo(w / 2 + side * w * 0.13, h + 10);
    ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = '#4a3220';
  ctx.beginPath();
  ctx.ellipse(w / 2, h * 1.04, w * 0.34, h * 0.2, 0, Math.PI, TAU);
  ctx.fill();
  ctx.strokeStyle = '#d9a441'; ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(w / 2, h * 1.04, w * 0.34, h * 0.2, 0, Math.PI * 1.08, Math.PI * 1.92);
  ctx.stroke();
  // Lit gauges: altitude, speed, heading needles.
  const gauges = [
    ['ALT', plane.alt / 640], ['SPD', plane.speed / 170],
    ['HDG', ((plane.heading % TAU) + TAU) / TAU], ['FUEL', plane.fuel / 100],
  ];
  gauges.forEach(([name, t], i) => {
    const gx = w / 2 + (i - 1.5) * w * 0.11, gy = h * 0.93, r = h * 0.052;
    ctx.fillStyle = '#16222e';
    ctx.beginPath(); ctx.arc(gx, gy, r, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#ffd76a'; ctx.lineWidth = 2.5; ctx.stroke();
    const ang = Math.PI * 0.75 + clamp(t, 0, 1) * Math.PI * 1.5;
    ctx.strokeStyle = '#ff5a3c'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(gx, gy);
    ctx.lineTo(gx + Math.cos(ang) * r * 0.8, gy + Math.sin(ang) * r * 0.8);
    ctx.stroke();
    ctx.fillStyle = '#ffe9a8';
    ctx.font = `700 ${Math.round(h * 0.02)}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText(name, gx, gy + r * 0.62);
  });
  void clock;
}
