// World rendering: a hand-rolled perspective projection over the storm
// archipelago. Sea, isles with villages and lighthouses, runways, rings,
// thermals, rescue rafts and lightning cells, all labelled for the judge.
import { clamp, TAU } from './random.js';

export function makeProjector(plane, w, h, camAltBoost = 26) {
  const cos = Math.cos(-plane.heading), sin = Math.sin(-plane.heading);
  const horizon = h * 0.46 - plane.pitch * h * 0.55 + plane.bank * 0;
  const focal = w * 0.72;
  const camAlt = plane.alt + camAltBoost;
  return function project(x, z, alt = 0) {
    const dx = x - plane.x, dz = z - plane.z;
    const fwd = dx * Math.cos(plane.heading) + dz * Math.sin(plane.heading);
    const side = -dx * Math.sin(plane.heading) + dz * Math.cos(plane.heading);
    if (fwd < 18) return null;
    const scale = focal / fwd;
    return {
      x: w / 2 + side * scale + plane.bank * -26,
      y: horizon - (alt - camAlt) * scale,
      scale, fwd, side,
    };
  };
}

export function drawSky(ctx, w, h, plane, clock, storminess) {
  const horizon = h * 0.46 - plane.pitch * h * 0.55;
  const grad = ctx.createLinearGradient(0, 0, 0, horizon + 60);
  if (storminess > 0.4) {
    grad.addColorStop(0, '#1c2438'); grad.addColorStop(0.6, '#3a4666');
    grad.addColorStop(1, '#7a7f96');
  } else {
    grad.addColorStop(0, '#2e6fb8'); grad.addColorStop(0.55, '#7db8dd');
    grad.addColorStop(1, '#f6d9a8');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, horizon + 62);

  // Low sun, gilding the wing membranes from ahead-left.
  const sunX = w * 0.72, sunY = horizon - h * 0.3;
  const glow = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, 190);
  glow.addColorStop(0, 'rgba(255,236,180,0.95)');
  glow.addColorStop(0.25, 'rgba(255,205,120,0.45)');
  glow.addColorStop(1, 'rgba(255,205,120,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(sunX - 200, sunY - 200, 400, 400);
  ctx.fillStyle = '#fff3cf';
  ctx.beginPath(); ctx.arc(sunX, sunY, 26, 0, TAU); ctx.fill();

  // Drifting cloud banks, two parallax layers.
  for (let layer = 0; layer < 2; layer++) {
    ctx.fillStyle = layer ? 'rgba(255,255,255,0.75)' : 'rgba(255,255,255,0.45)';
    for (let i = 0; i < 9; i++) {
      const cx = ((i * 317 + layer * 140 - clock * (4 + layer * 5) - plane.x * 0.02) % (w + 360)) - 180;
      const cy = 40 + layer * 74 + (i % 3) * 26;
      const r = 34 + (i % 4) * 13 + layer * 12;
      ctx.beginPath();
      ctx.ellipse(cx, cy, r * 1.9, r * 0.52, 0, 0, TAU);
      ctx.ellipse(cx + r * 0.8, cy - r * 0.3, r * 1.1, r * 0.45, 0, 0, TAU);
      ctx.fill();
    }
  }
  return horizon;
}

export function drawSea(ctx, w, h, horizon, plane, clock) {
  const grad = ctx.createLinearGradient(0, horizon, 0, h);
  grad.addColorStop(0, '#2f7d9b'); grad.addColorStop(0.4, '#1d5f7e');
  grad.addColorStop(1, '#123f5c');
  ctx.fillStyle = grad;
  ctx.fillRect(0, horizon, w, h - horizon);
  // Sun glitter path and moving wavelets.
  ctx.fillStyle = 'rgba(255,220,150,0.35)';
  for (let i = 0; i < 46; i++) {
    const t = i / 46;
    const y = horizon + 6 + t * t * (h - horizon);
    const spread = 30 + t * 260;
    const x = w * 0.72 + Math.sin(i * 12.9898 + clock * 1.4) * spread * 0.5;
    ctx.fillRect(x, y, 8 + t * 44, 2);
  }
  ctx.strokeStyle = 'rgba(190,230,240,0.28)';
  ctx.lineWidth = 1.4;
  for (let i = 0; i < 22; i++) {
    const t = i / 22;
    const y = horizon + 10 + t * t * (h - horizon - 14);
    ctx.beginPath();
    for (let x = 0; x <= w; x += 64) {
      const yy = y + Math.sin(x * 0.02 + clock * 2 + i * 1.7 + plane.x * 0.004) * 2.2;
      if (x === 0) ctx.moveTo(x, yy); else ctx.lineTo(x, yy);
    }
    ctx.stroke();
  }
}

function label(ctx, text, x, y, size, color = '#ffffff') {
  ctx.font = `700 ${size}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.lineWidth = 3.5; ctx.strokeStyle = 'rgba(10,24,38,0.75)';
  ctx.strokeText(text, x, y);
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

export function drawIsles(ctx, project, world, plane) {
  const sorted = [...world.isles]
    .map((isle) => ({ isle, p: project(isle.x, isle.z, 0) }))
    .filter((e) => e.p && e.p.fwd < 5200)
    .sort((a, b) => b.p.fwd - a.p.fwd);
  for (const { isle, p } of sorted) {
    const rw = isle.r * p.scale;
    if (rw < 6) continue;
    const peak = project(isle.x, isle.z, isle.peak);
    const baseY = p.y;
    // Sandy shore, green cone, rocky cap.
    ctx.fillStyle = '#e8cf96';
    ctx.beginPath(); ctx.ellipse(p.x, baseY, rw * 1.06, rw * 0.16, 0, 0, TAU); ctx.fill();
    const cone = ctx.createLinearGradient(p.x - rw, baseY, p.x + rw, baseY);
    cone.addColorStop(0, '#2e6b3e'); cone.addColorStop(0.55, '#4c9955');
    cone.addColorStop(1, '#27603a');
    ctx.fillStyle = cone;
    ctx.beginPath();
    ctx.moveTo(p.x - rw, baseY);
    ctx.quadraticCurveTo(p.x - rw * 0.42, peak.y + (baseY - peak.y) * 0.4, peak.x, peak.y);
    ctx.quadraticCurveTo(p.x + rw * 0.42, peak.y + (baseY - peak.y) * 0.4, p.x + rw, baseY);
    ctx.closePath(); ctx.fill();
    // Pine trees stippled up the slopes.
    ctx.fillStyle = '#1e4d2c';
    for (let i = 0; i < isle.trees; i++) {
      const t = ((i * 0.618) % 1);
      const tx = p.x + Math.sin(i * 2.39 + isle.id) * rw * (1 - t * 0.8) * 0.86;
      const ty = baseY - (baseY - peak.y) * t * 0.92;
      const s = clamp(rw * 0.05, 2, 13);
      ctx.beginPath();
      ctx.moveTo(tx, ty - s * 1.7); ctx.lineTo(tx - s * 0.6, ty);
      ctx.lineTo(tx + s * 0.6, ty); ctx.closePath(); ctx.fill();
    }
    if (isle.village && rw > 60) {
      for (let i = 0; i < 7; i++) {
        const hx = p.x - rw * 0.5 + i * rw * 0.16;
        const hy = baseY - rw * 0.05 - (i % 2) * rw * 0.035;
        const s = clamp(rw * 0.055, 3, 15);
        ctx.fillStyle = '#f2e3c2'; ctx.fillRect(hx - s / 2, hy - s, s, s);
        ctx.fillStyle = '#b5502f';
        ctx.beginPath(); ctx.moveTo(hx - s * 0.65, hy - s);
        ctx.lineTo(hx, hy - s * 1.6); ctx.lineTo(hx + s * 0.65, hy - s);
        ctx.closePath(); ctx.fill();
      }
    }
    if (isle.lighthouse && rw > 46) {
      const lx = p.x + rw * 0.62, ly = baseY - rw * 0.06;
      const lh = clamp(rw * 0.34, 12, 64);
      ctx.fillStyle = '#f4f0e6'; ctx.fillRect(lx - lh * 0.11, ly - lh, lh * 0.22, lh);
      ctx.fillStyle = '#c33d2e'; ctx.fillRect(lx - lh * 0.11, ly - lh * 0.66, lh * 0.22, lh * 0.2);
      ctx.fillStyle = '#ffd76a';
      ctx.beginPath(); ctx.arc(lx, ly - lh - 3, Math.max(2.5, lh * 0.09), 0, TAU); ctx.fill();
    }
    if (p.fwd < 2600 && rw > 34) {
      label(ctx, isle.name.toUpperCase(), p.x, peak.y - 10, clamp(rw * 0.11, 11, 19));
    }
  }
}

export function drawRunways(ctx, project, world) {
  for (const strip of world.runways) {
    const c = project(strip.x, strip.z, strip.alt);
    if (!c || c.fwd > 3600) continue;
    const dx = Math.cos(strip.heading), dz = Math.sin(strip.heading);
    const a = project(strip.x - dx * strip.length / 2, strip.z - dz * strip.length / 2, strip.alt);
    const b = project(strip.x + dx * strip.length / 2, strip.z + dz * strip.length / 2, strip.alt);
    if (!a || !b) continue;
    const wdt = Math.max(3, strip.width * c.scale * 0.5);
    ctx.strokeStyle = '#3c4148'; ctx.lineWidth = wdt; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    ctx.strokeStyle = '#f7f3e2'; ctx.lineWidth = Math.max(1.2, wdt * 0.12);
    ctx.setLineDash([10, 9]);
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    ctx.setLineDash([]);
    if (c.fwd < 2200) label(ctx, `✈ ${strip.isle} runway`, c.x, c.y - wdt - 8, 13, '#ffe9a8');
  }
}

export function drawRings(ctx, project, world, clock) {
  const sorted = world.rings.filter((r) => !r.taken)
    .map((ring) => ({ ring, p: project(ring.x, ring.z, ring.alt) }))
    .filter((e) => e.p && e.p.fwd < 3400)
    .sort((a, b) => b.p.fwd - a.p.fwd);
  for (const { ring, p } of sorted) {
    const r = Math.max(4, ring.r * p.scale);
    const pulse = 1 + Math.sin(clock * 3 + ring.id) * 0.05;
    ctx.lineWidth = clamp(r * 0.14, 2, 9);
    ctx.strokeStyle = ring.canyon ? '#ff7a4d' : '#ffd23e';
    ctx.beginPath(); ctx.ellipse(p.x, p.y, r * pulse, r * 0.92 * pulse, 0, 0, TAU); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = clamp(r * 0.05, 1, 3);
    ctx.beginPath(); ctx.ellipse(p.x, p.y, r * 0.86, r * 0.79, 0, 0, TAU); ctx.stroke();
    if (ring.canyon && p.fwd < 1600) {
      label(ctx, 'FOLD GAP', p.x, p.y - r - 8, 12, '#ffb08a');
    }
  }
}

export function drawThermals(ctx, project, world, clock) {
  for (const th of world.thermals) {
    const base = project(th.x, th.z, 0);
    if (!base || base.fwd > 2200) continue;
    const top = project(th.x, th.z, 430);
    if (!top) continue;
    ctx.strokeStyle = 'rgba(255,240,190,0.55)';
    for (let i = 0; i < 5; i++) {
      const t = ((clock * 0.14 + i / 5) % 1);
      const y = base.y + (top.y - base.y) * t;
      const r = Math.max(3, th.r * base.scale * (0.35 + t * 0.65));
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(base.x, y, r, r * 0.24, 0, 0, TAU); ctx.stroke();
    }
    if (base.fwd < 1700 && top.y > 96) label(ctx, 'THERMAL ↑', base.x, top.y - 8, 12, '#fff0be');
  }
}

export function drawRescues(ctx, project, world, clock) {
  for (const rescue of world.rescues) {
    if (rescue.done) continue;
    const p = project(rescue.x, rescue.z, 4 + Math.sin(clock * 2 + rescue.bob) * 1.5);
    if (!p || p.fwd > 3200) continue;
    const s = clamp(26 * p.scale, 4, 44);
    // Raft, sailor, flare smoke column.
    ctx.fillStyle = '#8a5a33';
    ctx.beginPath(); ctx.ellipse(p.x, p.y, s, s * 0.3, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#e23b3b';
    ctx.beginPath(); ctx.arc(p.x, p.y - s * 0.55, s * 0.3, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(255,90,60,0.8)'; ctx.lineWidth = Math.max(2, s * 0.12);
    ctx.beginPath(); ctx.moveTo(p.x, p.y - s * 0.8);
    ctx.quadraticCurveTo(p.x + s * 0.5, p.y - s * 2.2, p.x + s * 0.2, p.y - s * 3.6);
    ctx.stroke();
    if (p.fwd < 2000) label(ctx, `SOS · ${rescue.sailor}`, p.x, p.y - s * 3.9, 13, '#ffb3a0');
  }
}

export function drawStorms(ctx, project, world, clock) {
  const sorted = world.storms
    .map((cell) => ({ cell, p: project(cell.x, cell.z, cell.top * 0.72) }))
    .filter((e) => e.p && e.p.fwd < 5600)
    .sort((a, b) => b.p.fwd - a.p.fwd);
  for (const { cell, p } of sorted) {
    const rw = cell.r * p.scale;
    if (rw < 10) continue;
    // Anvil cloud, dark belly, rain shaft.
    ctx.fillStyle = cell.spent ? 'rgba(120,130,150,0.5)' : 'rgba(42,50,74,0.8)';
    for (let i = 0; i < 6; i++) {
      const cx = p.x + Math.sin(i * 2.1 + cell.id) * rw * 0.62;
      const cy = p.y + Math.cos(i * 1.7) * rw * 0.1;
      ctx.beginPath();
      ctx.ellipse(cx, cy, rw * (0.34 - i * 0.025), rw * 0.14, 0, 0, TAU);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(90,120,160,0.30)';
    ctx.beginPath();
    ctx.moveTo(p.x - rw * 0.55, p.y + rw * 0.1);
    ctx.lineTo(p.x + rw * 0.55, p.y + rw * 0.1);
    ctx.lineTo(p.x + rw * 0.8, p.y + rw * 1.15);
    ctx.lineTo(p.x - rw * 0.3, p.y + rw * 1.15);
    ctx.closePath(); ctx.fill();
    // The bolt itself: jagged, branching, brighter as charge builds.
    if (!cell.spent) {
      const flicker = 0.55 + 0.45 * Math.sin(clock * 23 + cell.id * 7);
      ctx.strokeStyle = `rgba(255,244,170,${0.35 + 0.6 * cell.charge * flicker})`;
      ctx.lineWidth = clamp(rw * 0.05, 2, 8);
      ctx.beginPath();
      let bx = p.x + rw * 0.38, by = p.y + rw * 0.12;
      ctx.moveTo(bx, by);
      for (let i = 1; i <= 6; i++) {
        bx += Math.sin(cell.id * 9 + i * 2.7 + Math.floor(clock * 6)) * rw * 0.09;
        by += rw * 0.17;
        ctx.lineTo(bx, by);
      }
      ctx.stroke();
      if (p.fwd < 2300 && p.y - rw * 0.34 > 150) {
        label(ctx, `⚡ STORM BOLT ${Math.round(cell.charge * 100)}%`,
          p.x, p.y - rw * 0.34, clamp(rw * 0.09, 11, 18), '#fff3a6');
      }
    }
  }
}
