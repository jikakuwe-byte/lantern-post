// Instruments that look flown: one gauge painter reused for airspeed,
// altimeter, vertical speed, fuel and throttle, an attitude ball, and
// a heading ribbon. Needle plus digital readout, readable at thumbnail.

import { VIEW, PALETTE } from './config.js';
import { clamp } from './random.js';

export function gauge(ctx, x, y, r, frac, label, value, color = PALETTE.gold) {
  ctx.save();
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = '#0e212e'; ctx.fill();
  ctx.lineWidth = 3; ctx.strokeStyle = '#c8a24d'; ctx.stroke();
  // Tick ring.
  ctx.strokeStyle = 'rgba(244,233,212,0.75)';
  for (let i = 0; i <= 10; i++) {
    const a = Math.PI * 0.75 + (i / 10) * Math.PI * 1.5;
    const inner = i % 5 === 0 ? r * 0.74 : r * 0.84;
    ctx.lineWidth = i % 5 === 0 ? 3 : 1.6;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * inner, y + Math.sin(a) * inner);
    ctx.lineTo(x + Math.cos(a) * r * 0.94, y + Math.sin(a) * r * 0.94);
    ctx.stroke();
  }
  // Coloured arc to the needle.
  const start = Math.PI * 0.75;
  const end = start + clamp(frac, 0, 1) * Math.PI * 1.5;
  ctx.strokeStyle = color; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.arc(x, y, r * 0.88, start, end); ctx.stroke();
  // Needle.
  ctx.strokeStyle = '#fff6dd'; ctx.lineWidth = 4; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + Math.cos(end) * r * 0.78, y + Math.sin(end) * r * 0.78);
  ctx.stroke();
  ctx.fillStyle = '#c8a24d';
  ctx.beginPath(); ctx.arc(x, y, r * 0.13, 0, Math.PI * 2); ctx.fill();
  // Digital value and label, big enough to survive the contact sheet.
  ctx.fillStyle = PALETTE.paper;
  ctx.font = `800 ${Math.round(r * 0.52)}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText(value, x, y + r * 0.62);
  ctx.fillStyle = PALETTE.dim;
  ctx.font = `700 ${Math.max(13, Math.round(r * 0.3))}px system-ui, sans-serif`;
  ctx.fillText(label, x, y - r * 0.52);
  ctx.restore();
}

export function attitudeBall(ctx, x, y, r, plane) {
  ctx.save();
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.clip();
  ctx.translate(x, y);
  ctx.rotate(-plane.bank * 0.9);
  const pitchPx = clamp(plane.pitch, -0.7, 0.7) * r * 0.9;
  ctx.fillStyle = '#2a7d94'; ctx.fillRect(-r * 1.4, -r * 1.4 + pitchPx, r * 2.8, r * 1.4);
  ctx.fillStyle = '#6b4f2e'; ctx.fillRect(-r * 1.4, pitchPx, r * 2.8, r * 1.4);
  ctx.strokeStyle = '#f4e9d4'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(-r * 1.4, pitchPx); ctx.lineTo(r * 1.4, pitchPx); ctx.stroke();
  ctx.restore();
  ctx.save();
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.lineWidth = 3; ctx.strokeStyle = '#c8a24d'; ctx.stroke();
  // Fixed aeroplane symbol.
  ctx.strokeStyle = PALETTE.gold; ctx.lineWidth = 5; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x - r * 0.62, y); ctx.lineTo(x - r * 0.2, y); ctx.lineTo(x, y + r * 0.16);
  ctx.lineTo(x + r * 0.2, y); ctx.lineTo(x + r * 0.62, y);
  ctx.stroke();
  ctx.fillStyle = PALETTE.dim;
  ctx.font = `700 ${Math.max(13, Math.round(r * 0.3))}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText('ATTITUDE', x, y - r * 0.62);
  ctx.restore();
}

export function headingRibbon(ctx, plane) {
  const w = 460, x0 = VIEW.w / 2 - w / 2, y = 16;
  ctx.save();
  ctx.fillStyle = PALETTE.panel;
  ctx.strokeStyle = PALETTE.panelEdge; ctx.lineWidth = 2;
  roundRect(ctx, x0, y, w, 52, 10); ctx.fill(); ctx.stroke();
  ctx.beginPath(); roundRect(ctx, x0, y, w, 52, 10); ctx.clip();
  ctx.textAlign = 'center';
  for (let d = -60; d <= 60; d += 15) {
    const heading = ((Math.round(plane.heading / 15) * 15 + d) % 360 + 360) % 360;
    const offset = ((heading - plane.heading + 540) % 360) - 180;
    const x = VIEW.w / 2 + offset * 3.6;
    if (x < x0 + 14 || x > x0 + w - 14) continue;
    const label = { 0: 'N', 45: 'NE', 90: 'E', 135: 'SE', 180: 'S', 225: 'SW', 270: 'W', 315: 'NW' }[heading]
      || (heading % 30 === 0 ? String(heading / 10).padStart(2, '0') : '·');
    ctx.fillStyle = heading % 90 === 0 ? PALETTE.gold : PALETTE.paper;
    ctx.font = `800 ${heading % 90 === 0 ? 26 : 20}px system-ui, sans-serif`;
    ctx.fillText(label, x, y + 36);
  }
  ctx.restore();
  // Centre caret and the numeric heading the brief asks for.
  ctx.fillStyle = PALETTE.gold;
  ctx.beginPath();
  ctx.moveTo(VIEW.w / 2 - 11, y + 52); ctx.lineTo(VIEW.w / 2 + 11, y + 52);
  ctx.lineTo(VIEW.w / 2, y + 68); ctx.closePath(); ctx.fill();
  ctx.font = '800 24px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`HDG ${String(Math.round(plane.heading)).padStart(3, '0')}°`, VIEW.w / 2, y + 96);
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function fuelColor(state) {
  const frac = state.plane.fuel / state.stats.fuelCap;
  return frac < 0.18 ? PALETTE.red : frac < 0.35 ? PALETTE.amber : PALETTE.teal;
}

// Chase view: a lit instrument strip along the bottom, each number once.
export function gaugeStrip(ctx, state) {
  const p = state.plane;
  ctx.save();
  ctx.fillStyle = 'rgba(9,22,32,0.78)';
  ctx.fillRect(0, VIEW.h - 128, VIEW.w, 128);
  ctx.strokeStyle = '#c8a24d'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(0, VIEW.h - 128); ctx.lineTo(VIEW.w, VIEW.h - 128); ctx.stroke();
  const y = VIEW.h - 64, r = 52;
  gauge(ctx, 120, y, r, p.speed / 84, 'SPEED', String(Math.round(p.speed * 1.94)));
  gauge(ctx, 268, y, r, p.y / 460, 'ALT', String(Math.round(p.y * 3.28)));
  attitudeBall(ctx, 416, y, r, p);
  gauge(ctx, 564, y, r, clamp((p.vy + 14) / 28, 0, 1), 'VSI', (p.vy >= 0 ? '+' : '') + p.vy.toFixed(1),
    p.vy < -6 ? PALETTE.red : PALETTE.teal);
  gauge(ctx, 712, y, r, p.fuel / state.stats.fuelCap, 'FUEL', String(Math.round(p.fuel)), fuelColor(state));
  gauge(ctx, 860, y, r, p.throttle, 'THR', `${Math.round(p.throttle * 100)}%`, PALETTE.amber);
  // Damage and water readouts fill the strip's right end.
  const dmg = Math.round((p.damage.engine + p.damage.wingL + p.damage.wingR
    + p.damage.gear + p.damage.tail + p.damage.hull) / 6);
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.dim; ctx.font = '700 17px system-ui, sans-serif';
  ctx.fillText('AIRFRAME', 960, y - 26);
  ctx.fillStyle = dmg > 32 ? PALETTE.red : dmg > 14 ? PALETTE.amber : PALETTE.green;
  ctx.font = '800 34px system-ui, sans-serif';
  ctx.fillText(`${100 - dmg}%`, 960, y + 12);
  ctx.fillStyle = PALETTE.dim; ctx.font = '700 17px system-ui, sans-serif';
  const doneCount = state.objectives.filter((o) => o.done).length;
  ctx.fillText(state.sortie.kind === 'scoop' ? 'WATER TANK'
    : state.sortie.kind === 'drop' ? 'MAIL ABOARD' : 'OBJECTIVES', 1108, y - 26);
  ctx.fillStyle = '#7fd4ff'; ctx.font = '800 34px system-ui, sans-serif';
  ctx.fillText(state.sortie.kind === 'scoop' ? `${Math.round(state.water)}%`
    : state.sortie.kind === 'drop' ? `${state.sacks}` : `${doneCount}/${state.objectives.length - 1}`, 1108, y + 12);
  ctx.restore();
}

// Cockpit view: the same instruments, larger, on the dashboard.
export function dashGauges(ctx, state) {
  const p = state.plane;
  const y = 712, r = 62;
  gauge(ctx, 330, y, r, p.speed / 84, 'SPEED', String(Math.round(p.speed * 1.94)));
  gauge(ctx, 486, y, r, p.y / 460, 'ALT', String(Math.round(p.y * 3.28)));
  attitudeBall(ctx, 640, y, r, p);
  gauge(ctx, 794, y, r, clamp((p.vy + 14) / 28, 0, 1), 'VSI', (p.vy >= 0 ? '+' : '') + p.vy.toFixed(1),
    p.vy < -6 ? PALETTE.red : PALETTE.teal);
  gauge(ctx, 950, y, r, p.fuel / state.stats.fuelCap, 'FUEL', String(Math.round(p.fuel)), fuelColor(state));
}
