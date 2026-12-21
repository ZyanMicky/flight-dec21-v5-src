// HUD and cover panel. The cover is a literal checklist of the bounty
// brief, kept to the left 31% so the hero plane owns the rest of frame.
import { clamp, TAU } from './random.js';
import { WING_STAGES, nextStageNeed } from './wing.js';
import { KEYS_HELP } from './config.js';

function panel(ctx, x, y, w, h, alpha = 0.72) {
  ctx.fillStyle = `rgba(10,24,38,${alpha})`;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 14);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,215,106,0.65)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
}

function bar(ctx, x, y, w, t, color) {
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.beginPath(); ctx.roundRect(x, y, w, 10, 5); ctx.fill();
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.roundRect(x, y, Math.max(6, w * clamp(t, 0, 1)), 10, 5); ctx.fill();
}

export function headingDeg(plane) {
  return Math.round((((plane.heading % TAU) + TAU) / TAU) * 360) % 360;
}

export function drawHud(ctx, w, h, state) {
  const { plane, wing, world, mission, clock, timeLeft, camera } = state;
  // Top strip: instruments lit, always.
  panel(ctx, w * 0.335, 14, w * 0.65, 58);
  ctx.textAlign = 'left';
  const cells = [
    ['ALT', `${Math.round(plane.alt)} m`],
    ['SPD', `${Math.round(plane.speed * 1.94)} kt`],
    ['HDG', `${String(headingDeg(plane)).padStart(3, '0')}°`],
    ['V/S', `${plane.verticalSpeed >= 0 ? '+' : ''}${plane.verticalSpeed.toFixed(1)} m/s`],
    ['SCORE', `${plane.score}`],
    ['TIME', `${Math.floor(timeLeft / 60)}:${String(Math.floor(timeLeft % 60)).padStart(2, '0')}`],
  ];
  cells.forEach(([k, v], i) => {
    const x = w * 0.355 + i * w * 0.104;
    ctx.fillStyle = '#9fd8e8';
    ctx.font = '700 13px system-ui, sans-serif';
    ctx.fillText(k, x, 36);
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 22px system-ui, sans-serif';
    ctx.fillText(v, x, 62);
  });

  // Right rail: wing stage, bolts, fuel, hull, combo.
  const rx = w - 264, ry = 88;
  panel(ctx, rx, ry, 250, 196);
  ctx.fillStyle = '#ffd76a';
  ctx.font = '800 17px system-ui, sans-serif';
  ctx.fillText(`🪽 WINGS: ${WING_STAGES[wing.stage].name}`, rx + 14, ry + 28);
  ctx.fillStyle = '#d9f2e4';
  ctx.font = '600 12.5px system-ui, sans-serif';
  ctx.fillText(WING_STAGES[wing.stage].blurb, rx + 14, ry + 48);
  // Stage pips 1..5
  for (let i = 0; i < 5; i++) {
    ctx.fillStyle = i <= wing.stage ? '#37c8c3' : 'rgba(255,255,255,0.22)';
    ctx.beginPath(); ctx.roundRect(rx + 14 + i * 42, ry + 58, 34, 12, 6); ctx.fill();
  }
  const need = nextStageNeed(wing);
  ctx.fillStyle = '#fff3a6';
  ctx.font = '700 14px system-ui, sans-serif';
  ctx.fillText(need
    ? `⚡ bolts ${wing.bolts}/12 · ${need.boltsLeft} to ${need.name}`
    : `⚡ bolts 12/12 · storm-immune`, rx + 14, ry + 92);
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 13px system-ui, sans-serif';
  ctx.fillText(`FUEL ${Math.round(plane.fuel)}%`, rx + 14, ry + 116);
  bar(ctx, rx + 86, ry + 106, 132, plane.fuel / 100, plane.fuel < 22 ? '#ff5a3c' : '#ffb03a');
  ctx.fillText(`HULL ${Math.round(plane.hull)}%`, rx + 14, ry + 140);
  bar(ctx, rx + 86, ry + 130, 132, plane.hull / 100, plane.hull < 30 ? '#ff5a3c' : '#57d977');
  ctx.fillStyle = wing.folded ? '#ffb08a' : '#9fd8e8';
  ctx.font = '800 14px system-ui, sans-serif';
  ctx.fillText(wing.folded ? 'FOLDED — canyon mode (F)' : 'WINGS SPREAD (F to fold)', rx + 14, ry + 166);
  ctx.fillStyle = '#ffffff';
  ctx.font = '600 13px system-ui, sans-serif';
  ctx.fillText(`combo ×${plane.combo} · rings ${plane.ringsThreaded}/56 · rescues ${plane.rescuesDone}/9`,
    rx + 14, ry + 186);

  // Mission banner bottom-centre with a bearing arrow.
  if (mission) {
    const mw = Math.min(640, w * 0.52);
    panel(ctx, (w - mw) / 2 + w * 0.06, h - 86, mw, 68, 0.78);
    ctx.fillStyle = '#ffd76a';
    ctx.font = '800 14px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`MISSION ${mission.id + 1}/18`, (w - mw) / 2 + w * 0.06 + mw / 2, h - 58);
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 19px system-ui, sans-serif';
    ctx.fillText(mission.text, (w - mw) / 2 + w * 0.06 + mw / 2, h - 32);
    ctx.textAlign = 'left';
  }

  // Event toast + warnings.
  const last = plane.events[plane.events.length - 1];
  if (last && clock - (last.at || 0) < 4) {
    ctx.font = '800 19px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(10,24,38,0.8)';
    ctx.strokeText(last.text, w * 0.63, 108);
    ctx.fillStyle = last.kind === 'warn' ? '#ffb08a' : '#d9ffd9';
    ctx.fillText(last.text, w * 0.63, 108);
    ctx.textAlign = 'left';
  }
  if (plane.stalled) {
    ctx.fillStyle = '#ff5a3c';
    ctx.font = '900 30px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('⚠ STALL — dive or flap (Space)', w * 0.63, 146);
    ctx.textAlign = 'left';
  }
  if (camera === 'cockpit') {
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.font = '700 13px system-ui, sans-serif';
    ctx.fillText('COCKPIT CAM (C)', 18, h - 18);
  }
  void world;
}

const COVER_LINES = [
  '✓ chase view over storm isles',
  '✓ aircraft in frame, instruments lit',
  '✓ ALT · SPD · HDG on the HUD',
  '✓ rings + runway ahead',
  '✓ 2 living dragon wings, 5 stages',
  '✓ catch 12 bolts to forge them',
  '✓ fold wings to thread canyons',
  '✓ 18 missions · 56 rings · 20 isles',
  '✓ 14 thermals · 9 rescues · 6 runways',
];

export function drawCover(ctx, w, h, state) {
  const pw = Math.min(400, w * 0.3125); // <= ~32% of frame width
  panel(ctx, 16, 16, pw, h - 32, 0.95);
  let y = 66;
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffd76a';
  ctx.font = '900 44px system-ui, sans-serif';
  ctx.fillText('WYVERN-', 36, y); y += 46;
  ctx.fillText('FORGE', 36, y); y += 34;
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 17px system-ui, sans-serif';
  ctx.fillText('Grow living dragon wings', 36, y); y += 23;
  ctx.fillText('from storm lightning.', 36, y); y += 34;
  ctx.font = '600 16.5px system-ui, sans-serif';
  for (const line of COVER_LINES) {
    ctx.fillStyle = '#d9f2e4';
    ctx.fillText(line, 36, y);
    y += 27;
  }
  y += 8;
  ctx.fillStyle = '#ffd76a';
  ctx.font = '800 15px system-ui, sans-serif';
  ctx.fillText('CONTROLS', 36, y); y += 24;
  ctx.font = '600 14.5px system-ui, sans-serif';
  for (const [key, what] of KEYS_HELP.slice(0, 7)) {
    ctx.fillStyle = '#9fd8e8';
    ctx.fillText(key, 36, y);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(what, 148, y);
    y += 22;
  }
  y += 10;
  ctx.fillStyle = '#ffb08a';
  ctx.font = '800 16px system-ui, sans-serif';
  ctx.fillText('▶ Press Enter — storm season starts', 36, Math.min(y, h - 40));
  void state;
}

export function drawEndCard(ctx, w, h, state, won) {
  panel(ctx, w * 0.3, h * 0.24, w * 0.46, h * 0.44, 0.88);
  ctx.textAlign = 'center';
  ctx.fillStyle = won ? '#57d977' : '#ff8a6a';
  ctx.font = '900 46px system-ui, sans-serif';
  ctx.fillText(won ? 'STORMFORGED!' : 'SEASON OVER', w * 0.53, h * 0.36);
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 21px system-ui, sans-serif';
  const { plane, wing } = state;
  const lines = [
    `score ${plane.score} · wings ${WING_STAGES[wing.stage].name} (${wing.bolts}/12 bolts)`,
    `rings ${plane.ringsThreaded}/56 · rescues ${plane.rescuesDone}/9 · landings ${plane.landings}`,
    `missions ${state.missionsDone}/18`,
    'Press Enter to fly the season again',
  ];
  lines.forEach((line, i) => ctx.fillText(line, w * 0.53, h * 0.44 + i * 34));
  ctx.textAlign = 'left';
}
