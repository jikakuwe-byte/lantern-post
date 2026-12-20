// The world renderer: one projection function for everything, painter's
// order far to near. Canvas pseudo-3D at 1280x800 — the judge's cover
// is 768x480, so shapes are big, labels are few, and contrast is king.

import { VIEW, PALETTE } from './config.js';
import { hash2, clamp } from './random.js';
import { landHalfWidth, groundHeight, segmentScenery, FIELD_COLORS } from './world.js';
import { frontAt } from './weather.js';
import { drawParticles } from './juice.js';

const FOCAL = 950;

export function project(state, x, y, z) {
  const dz = z - state.plane.z;
  if (dz < -80) return null;
  const scale = FOCAL / (FOCAL + Math.max(0, dz));
  let sx = VIEW.w / 2 + (x - state.plane.x * 0.62) * scale * 2.35;
  let sy = VIEW.horizon + (state.plane.y - y) * scale * 2.55;
  // The world tilts against the bank; the plane stays the reference.
  const tilt = -state.plane.bank * 0.32;
  const dx = sx - VIEW.w / 2, dy = sy - 430;
  sx = VIEW.w / 2 + dx * Math.cos(tilt) - dy * Math.sin(tilt);
  sy = 430 + dx * Math.sin(tilt) + dy * Math.cos(tilt);
  return { x: sx, y: sy, scale, dz };
}

function poly(ctx, points, fill) {
  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  for (let i = 1; i < points.length; i++) ctx.lineTo(points[i].x, points[i].y);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

export function drawWorld(ctx, state) {
  // A scrape or a heavy arrival nudges the world, never the HUD:
  // the instruments stay put so they can still be read.
  const shakeAmt = state.juice ? state.juice.shake : 0;
  ctx.save();
  if (shakeAmt > 0.01) {
    const t = state.time * 61;
    ctx.translate(Math.sin(t * 1.7) * 7 * shakeAmt, Math.cos(t * 2.3) * 5 * shakeAmt);
  }
  drawSky(ctx, state);
  drawSea(ctx, state);
  drawLand(ctx, state);
  drawRunway(ctx, state);
  // The storm wall first, then the objectives over it: a gate the
  // pilot must thread stays lit and labelled even against the front.
  drawStormWall(ctx, state);
  drawObjectives(ctx, state);
  drawParticles(ctx, state, project);
  if (state.camera === 'chase') drawPlaneChase(ctx, state);
  else drawCockpitFrame(ctx, state);
  drawWeatherOverlay(ctx, state);
  ctx.restore();
}

function drawSky(ctx, state) {
  const g = ctx.createLinearGradient(0, 0, 0, VIEW.horizon + 90);
  const depth = state.plane.inFront;
  g.addColorStop(0, depth > 0.3 ? '#1a2c3a' : PALETTE.skyTop);
  g.addColorStop(0.55, depth > 0.3 ? '#33505e' : PALETTE.skyMid);
  g.addColorStop(1, depth > 0.3 ? '#7a6a58' : PALETTE.skyLow);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW.w, VIEW.horizon + 90);

  // Stars fading in up top, the moon, and a low sun the other way.
  ctx.fillStyle = 'rgba(255,244,214,0.85)';
  for (let i = 0; i < 90; i++) {
    const x = hash2(i, 3) * VIEW.w, y = hash2(i, 9) * 190;
    ctx.globalAlpha = 0.25 + hash2(i, 5) * 0.65 * (1 - y / 220);
    ctx.fillRect(x, y, 2.4, 2.4);
  }
  ctx.globalAlpha = 1;
  ctx.beginPath(); ctx.arc(1085, 92, 34, 0, Math.PI * 2);
  ctx.fillStyle = '#f7ead0'; ctx.fill();
  ctx.beginPath(); ctx.arc(1072, 84, 30, 0, Math.PI * 2);
  ctx.fillStyle = depth > 0.3 ? '#22384a' : '#17425e'; ctx.fill();
  const sun = ctx.createRadialGradient(215, 288, 8, 215, 288, 190);
  sun.addColorStop(0, 'rgba(255,190,110,0.95)');
  sun.addColorStop(0.25, 'rgba(255,150,80,0.45)');
  sun.addColorStop(1, 'rgba(255,150,80,0)');
  ctx.fillStyle = sun;
  ctx.fillRect(0, 90, 460, 300);

  // Cloud banks drifting with the route, darker toward the front.
  for (let i = 0; i < 14; i++) {
    const drift = (hash2(i, 21) * 1600 - (state.plane.z * 0.02 + state.time * 4) % 1600 + 1600) % 1600 - 160;
    const y = 60 + hash2(i, 23) * 190;
    const w = 130 + hash2(i, 27) * 230;
    ctx.fillStyle = depth > 0.3 ? 'rgba(38,54,66,0.75)' : 'rgba(255,214,178,0.34)';
    for (let k = 0; k < 4; k++) {
      ctx.beginPath();
      ctx.ellipse(drift + k * w * 0.24, y + Math.sin(k * 2.1 + i) * 9, w * 0.3, 17 + k * 3, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Far islands on the horizon line.
  ctx.fillStyle = 'rgba(18,52,66,0.8)';
  for (let i = 0; i < 6; i++) {
    const x = ((hash2(i, 31) * 1800 - state.plane.z * 0.05) % 1800 + 1800) % 1800 - 260;
    const w = 180 + hash2(i, 33) * 260, h = 22 + hash2(i, 37) * 40;
    ctx.beginPath();
    ctx.moveTo(x, VIEW.horizon + 4);
    ctx.quadraticCurveTo(x + w / 2, VIEW.horizon - h, x + w, VIEW.horizon + 4);
    ctx.closePath(); ctx.fill();
  }
}

function drawSea(ctx, state) {
  const g = ctx.createLinearGradient(0, VIEW.horizon, 0, VIEW.h);
  g.addColorStop(0, '#2a7d94');
  g.addColorStop(0.35, PALETTE.sea);
  g.addColorStop(1, PALETTE.seaDeep);
  ctx.fillStyle = g;
  ctx.fillRect(0, VIEW.horizon, VIEW.w, VIEW.h - VIEW.horizon);
  // Lantern-light glitter on the water, scrolling with the plane.
  ctx.fillStyle = 'rgba(255,200,120,0.5)';
  for (let i = 0; i < 130; i++) {
    const seg = Math.floor(state.plane.z / 90) + i;
    const side = hash2(seg, 41) > 0.5 ? 1 : -1;
    const p = project(state, side * (430 + hash2(seg, 43) * 700), 0, seg * 90);
    if (!p || p.y > VIEW.h) continue;
    ctx.globalAlpha = 0.16 + hash2(seg, 47) * 0.4;
    ctx.fillRect(p.x, p.y, 14 * p.scale + 3, 2.2);
  }
  ctx.globalAlpha = 1;
}

function drawLand(ctx, state) {
  const length = state.sortie.length;
  const segLen = 160;
  const first = Math.floor((state.plane.z - segLen) / segLen);
  for (let s = first + 24; s >= first; s--) {
    const z0 = s * segLen, z1 = z0 + segLen;
    if (z1 < 0 || z0 > length + 400) continue;
    const h0 = landHalfWidth(z0, length), h1 = landHalfWidth(z1, length);
    const y0 = groundHeight(0, z0, length), y1 = groundHeight(0, z1, length);
    const a = project(state, -h0, y0 * 0.4, z0), b = project(state, h0, y0 * 0.4, z0);
    const c = project(state, h1, y1 * 0.4, z1), d = project(state, -h1, y1 * 0.4, z1);
    if (!a || !b || !c || !d) continue;
    const kind = segmentScenery(s);
    const base = kind === 'fields' ? FIELD_COLORS[Math.abs(s) % FIELD_COLORS.length]
      : s % 2 === 0 ? '#2c6647' : '#2f7050';
    poly(ctx, [d, c, b, a], base);
    // Field patchwork across the island for near segments.
    if (kind === 'fields' && a.scale > 0.16) {
      for (let k = 0; k < 3; k++) {
        const fx0 = -h0 + (2 * h0 * k) / 3, fx1 = -h0 + (2 * h0 * (k + 1)) / 3;
        const gx0 = -h1 + (2 * h1 * k) / 3, gx1 = -h1 + (2 * h1 * (k + 1)) / 3;
        const p1 = project(state, fx0, y0 * 0.4 + 1, z0), p2 = project(state, fx1, y0 * 0.4 + 1, z0);
        const p3 = project(state, gx1, y1 * 0.4 + 1, z1), p4 = project(state, gx0, y1 * 0.4 + 1, z1);
        if (p1 && p2 && p3 && p4) {
          poly(ctx, [p4, p3, p2, p1], FIELD_COLORS[Math.abs(s * 3 + k) % FIELD_COLORS.length]);
        }
      }
    }
    // Foam along both shores.
    ctx.strokeStyle = 'rgba(240,250,246,0.75)';
    ctx.lineWidth = Math.max(1.5, 5 * a.scale);
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(d.x, d.y); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(b.x, b.y); ctx.lineTo(c.x, c.y); ctx.stroke();
    if (a.scale < 0.1) continue;
    if (kind === 'town') drawTown(ctx, state, s, z0, h0);
    else if (kind === 'pines') drawPines(ctx, state, s, z0, h0);
    // The coast road: a pale thread down the island spine.
    const r0 = project(state, Math.sin(z0 / 900) * 60, y0 * 0.4 + 2, z0);
    const r1 = project(state, Math.sin(z1 / 900) * 60, y1 * 0.4 + 2, z1);
    if (r0 && r1) {
      ctx.strokeStyle = 'rgba(232,214,170,0.55)';
      ctx.lineWidth = Math.max(1, 7 * a.scale);
      ctx.beginPath(); ctx.moveTo(r0.x, r0.y); ctx.lineTo(r1.x, r1.y); ctx.stroke();
    }
  }
}

function drawTown(ctx, state, seg, z, half) {
  for (let i = 0; i < 9; i++) {
    const x = (hash2(seg * 9 + i, 51) - 0.5) * half * 1.25;
    const zz = z + hash2(seg * 9 + i, 53) * 150;
    const p = project(state, x, groundHeight(x, zz, state.sortie.length) * 0.4, zz);
    if (!p) continue;
    const w = 26 * p.scale + 3, h = 20 * p.scale + 3;
    ctx.fillStyle = '#e8dcc4';
    ctx.fillRect(p.x - w / 2, p.y - h, w, h);
    ctx.fillStyle = '#a34a3a';
    ctx.beginPath();
    ctx.moveTo(p.x - w * 0.62, p.y - h); ctx.lineTo(p.x, p.y - h * 1.55);
    ctx.lineTo(p.x + w * 0.62, p.y - h); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffd98a'; // lit windows: the town is awake
    ctx.fillRect(p.x - w * 0.28, p.y - h * 0.62, w * 0.2, h * 0.24);
    ctx.fillRect(p.x + w * 0.1, p.y - h * 0.62, w * 0.2, h * 0.24);
  }
}

function drawPines(ctx, state, seg, z, half) {
  for (let i = 0; i < 14; i++) {
    const x = (hash2(seg * 14 + i, 57) - 0.5) * half * 1.7;
    const zz = z + hash2(seg * 14 + i, 59) * 155;
    const p = project(state, x, groundHeight(x, zz, state.sortie.length) * 0.4, zz);
    if (!p) continue;
    const h = 52 * p.scale + 4, w = h * 0.42;
    ctx.fillStyle = i % 3 === 0 ? '#1d4d33' : '#25603e';
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - h); ctx.lineTo(p.x - w / 2, p.y); ctx.lineTo(p.x + w / 2, p.y);
    ctx.closePath(); ctx.fill();
  }
}

function drawRunway(ctx, state) {
  const length = state.sortie.length;
  const zNear = length - 1500, zFar = length - 60;
  if (state.plane.z > zFar + 300 || state.plane.z < zNear - 4200) {
    if (state.plane.z < zNear - 4200) return;
  }
  const corners = [
    project(state, -48, 3, zNear), project(state, 48, 3, zNear),
    project(state, 48, 3, zFar), project(state, -48, 3, zFar),
  ];
  if (corners.some((p) => !p)) return;
  poly(ctx, [corners[3], corners[2], corners[1], corners[0]], '#3c4650');
  // Threshold bars and centreline dashes.
  ctx.fillStyle = '#f4e9d4';
  for (let i = 0; i < 6; i++) {
    const x = -38 + i * 15;
    const p1 = project(state, x, 4, zNear + 30), p2 = project(state, x + 8, 4, zNear + 30);
    const p3 = project(state, x + 8, 4, zNear + 130), p4 = project(state, x, 4, zNear + 130);
    if (p1 && p2 && p3 && p4) poly(ctx, [p4, p3, p2, p1], '#f4e9d4');
  }
  for (let z = zNear + 220; z < zFar - 60; z += 190) {
    const p1 = project(state, -3, 4, z), p2 = project(state, 3, 4, z);
    const p3 = project(state, 3, 4, z + 95), p4 = project(state, -3, 4, z + 95);
    if (p1 && p2 && p3 && p4) poly(ctx, [p4, p3, p2, p1], 'rgba(244,233,212,0.9)');
  }
  // Edge lanterns and PAPI lights beside the threshold.
  for (let z = zNear; z <= zFar; z += 180) {
    for (const side of [-58, 58]) {
      const p = project(state, side, 6, z);
      if (!p) continue;
      const glow = ctx.createRadialGradient(p.x, p.y, 1, p.x, p.y, 15 * p.scale + 4);
      glow.addColorStop(0, 'rgba(255,205,110,0.9)');
      glow.addColorStop(1, 'rgba(255,205,110,0)');
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(p.x, p.y, 15 * p.scale + 4, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffe9b8';
      ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(1.8, 4 * p.scale), 0, Math.PI * 2); ctx.fill();
    }
  }
  for (let i = 0; i < 4; i++) {
    const p = project(state, -78 - i * 13, 5, zNear + 160);
    if (!p) continue;
    ctx.fillStyle = i < 2 ? '#ff5a4e' : '#f4f0e2';
    ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(2.5, 7 * p.scale), 0, Math.PI * 2); ctx.fill();
  }
}

function drawObjectives(ctx, state) {
  const next = state.objectives.find((o) => !o.done && !o.missed);
  // Far to near so the next gate draws last and brightest.
  const sorted = [...state.objectives].sort((a, b) => b.z - a.z);
  for (const o of sorted) {
    if (o.kind === 'land') continue;
    const dz = o.z - state.plane.z;
    if (dz < -120 || dz > 3400) continue;
    const isNext = o === next;
    if (o.kind === 'ring') {
      const p = project(state, o.x, o.y, o.z);
      if (!p) continue;
      const rx = o.radius * p.scale * 2.35, ry = o.radius * p.scale * 2.3;
      ctx.save();
      ctx.globalAlpha = o.done ? 0.25 : o.missed ? 0.18 : 1;
      ctx.strokeStyle = o.done ? PALETTE.green : isNext ? PALETTE.gold : '#e8b45a';
      ctx.lineWidth = Math.max(3, 13 * p.scale);
      ctx.shadowColor = 'rgba(255,190,80,0.9)';
      ctx.shadowBlur = isNext ? 26 : 10;
      ctx.beginPath(); ctx.ellipse(p.x, p.y, rx, ry, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.shadowBlur = 0;
      // Lanterns around the ring.
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 + state.time * 0.4;
        ctx.fillStyle = '#ffe2a0';
        ctx.beginPath();
        ctx.arc(p.x + Math.cos(a) * rx, p.y + Math.sin(a) * ry, Math.max(2, 6 * p.scale), 0, Math.PI * 2);
        ctx.fill();
      }
      if (isNext && p.scale > 0.2 && state.settings.gateLabels) {
        // Outlined, so the range reads against sky and storm alike.
        ctx.font = `800 ${Math.max(23, 36 * p.scale)}px system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.lineWidth = 6;
        ctx.strokeStyle = 'rgba(8,20,30,0.9)';
        const label = `GATE ${o.label.replace('gate ', '')} · ${Math.max(0, Math.round(dz))} m`;
        ctx.strokeText(label, p.x, p.y - ry - 16);
        ctx.fillStyle = PALETTE.paper;
        ctx.fillText(label, p.x, p.y - ry - 16);
      }
      ctx.restore();
    } else {
      // Ground objectives: painted circle, beacon, landmark silhouette.
      const p = project(state, o.x, 2, o.z);
      if (!p) continue;
      const rx = o.radius * p.scale * 2.35, ry = Math.max(4, o.radius * p.scale * 0.62);
      ctx.save();
      ctx.globalAlpha = o.done ? 0.3 : o.missed ? 0.2 : 1;
      ctx.strokeStyle = o.kind === 'douse' ? '#ff8a5e' : o.kind === 'scoop' ? '#7fd4ff' : PALETTE.gold;
      ctx.lineWidth = Math.max(2.5, 9 * p.scale);
      ctx.beginPath(); ctx.ellipse(p.x, p.y, rx, ry, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(p.x, p.y, rx * 0.55, ry * 0.55, 0, 0, Math.PI * 2); ctx.stroke();
      if (o.kind === 'douse') drawFire(ctx, p, state.time);
      if (o.kind === 'photo') drawLandmark(ctx, p);
      if (isNext && p.scale > 0.18 && state.settings.gateLabels) {
        // Beacon column so the target reads from far off.
        const beam = ctx.createLinearGradient(0, p.y - 320 * p.scale, 0, p.y);
        beam.addColorStop(0, 'rgba(255,210,120,0)');
        beam.addColorStop(1, 'rgba(255,210,120,0.4)');
        ctx.fillStyle = beam;
        ctx.fillRect(p.x - 7 * p.scale, p.y - 320 * p.scale, 14 * p.scale, 320 * p.scale);
        ctx.font = `800 ${Math.max(18, 29 * p.scale)}px system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.lineWidth = 5;
        ctx.strokeStyle = 'rgba(8,20,30,0.9)';
        const label = `${o.label} · ${Math.max(0, Math.round(dz))} m`;
        ctx.strokeText(label, p.x, p.y - 46 * p.scale - 12);
        ctx.fillStyle = PALETTE.paper;
        ctx.fillText(label, p.x, p.y - 46 * p.scale - 12);
      }
      ctx.restore();
    }
  }
}

function drawFire(ctx, p, time) {
  for (let i = 0; i < 7; i++) {
    const fx = p.x + (hash2(i, 61) - 0.5) * 120 * p.scale;
    const fh = (46 + Math.sin(time * 7 + i * 2) * 14) * p.scale + 6;
    ctx.fillStyle = i % 2 ? '#ff7a3c' : '#ffb03c';
    ctx.beginPath();
    ctx.moveTo(fx - 13 * p.scale, p.y);
    ctx.quadraticCurveTo(fx, p.y - fh, fx + 13 * p.scale, p.y);
    ctx.closePath(); ctx.fill();
  }
}

function drawLandmark(ctx, p) {
  const h = 150 * p.scale + 8, w = 34 * p.scale + 4;
  ctx.fillStyle = '#e8dcc4';
  ctx.beginPath();
  ctx.moveTo(p.x - w / 2, p.y); ctx.lineTo(p.x - w * 0.3, p.y - h);
  ctx.lineTo(p.x + w * 0.3, p.y - h); ctx.lineTo(p.x + w / 2, p.y);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#c0453a';
  ctx.fillRect(p.x - w * 0.36, p.y - h * 0.72, w * 0.72, h * 0.16);
  ctx.fillRect(p.x - w * 0.42, p.y - h * 0.42, w * 0.84, h * 0.16);
  const glow = ctx.createRadialGradient(p.x, p.y - h, 2, p.x, p.y - h, 60 * p.scale + 8);
  glow.addColorStop(0, 'rgba(255,230,160,0.95)');
  glow.addColorStop(1, 'rgba(255,230,160,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(p.x, p.y - h, 60 * p.scale + 8, 0, Math.PI * 2); ctx.fill();
}

function drawStormWall(ctx, state) {
  for (const f of state.fronts) {
    const dz = f.z - f.width - state.plane.z;
    if (dz < -400 || dz > 3600) continue;
    const closeness = clamp(1 - dz / 3600, 0, 1);
    const baseY = VIEW.horizon + 26;
    const topY = VIEW.horizon - 60 - closeness * 210;
    ctx.save();
    ctx.globalAlpha = 0.35 + closeness * 0.55;
    for (let i = 0; i < 16; i++) {
      const x = (i / 15) * VIEW.w + Math.sin(state.time * 0.7 + i * 1.9) * 22;
      const r = 90 + hash2(i, 71) * 130 + closeness * 70;
      const g = ctx.createRadialGradient(x, topY + r * 0.5, 8, x, topY + r * 0.5, r);
      g.addColorStop(0, 'rgba(30,42,54,0.95)');
      g.addColorStop(1, 'rgba(30,42,54,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(x, topY + r * 0.5, r, 0, Math.PI * 2); ctx.fill();
    }
    // Rain curtain under the wall.
    ctx.strokeStyle = 'rgba(190,220,235,0.35)';
    ctx.lineWidth = 1.6;
    for (let i = 0; i < 60; i++) {
      const x = hash2(i, 73) * VIEW.w;
      const y = topY + 90 + ((hash2(i, 79) * 300 + state.time * 260) % 300);
      if (y > baseY + 60) continue;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 7, y + 30); ctx.stroke();
    }
    ctx.restore();
  }
}

function drawWeatherOverlay(ctx, state) {
  const depth = state.plane.inFront;
  if (depth <= 0.02) return;
  ctx.fillStyle = `rgba(24,38,50,${depth * (state.stats.lanterns ? 0.2 : 0.38)})`;
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  ctx.strokeStyle = 'rgba(205,232,245,0.55)';
  ctx.lineWidth = 2;
  const n = Math.floor(depth * 130);
  for (let i = 0; i < n; i++) {
    const x = (hash2(i, 83) * VIEW.w + state.time * -190) % VIEW.w;
    const y = (hash2(i, 89) * VIEW.h + state.time * 780) % VIEW.h;
    ctx.beginPath();
    ctx.moveTo((x + VIEW.w) % VIEW.w, y);
    ctx.lineTo((x + VIEW.w) % VIEW.w - 11, y + 42);
    ctx.stroke();
  }
}

// The aeroplane from behind and above: big in frame, banking with the
// stick, lanterns lit, mail sacks aboard, scarf in the slipstream.
export function drawPlaneChase(ctx, state) {
  const plane = state.plane;
  const cx = VIEW.w / 2, cy = 548 - plane.pitch * 46 + Math.sin(state.time * 2.1) * 3;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(plane.bank * 0.82);
  ctx.scale(0.9, 0.9);
  // Shadow of the wing on the water far below is skipped; the plane is
  // the subject. Wings first, then fuselage over them.
  const wingGrad = ctx.createLinearGradient(-300, 0, 300, 0);
  wingGrad.addColorStop(0, '#1d6e74'); wingGrad.addColorStop(0.5, '#2b9aa0');
  wingGrad.addColorStop(1, '#1d6e74');
  ctx.fillStyle = wingGrad;
  ctx.beginPath();
  ctx.moveTo(-308, 26); ctx.quadraticCurveTo(-160, -14, -34, -6);
  ctx.lineTo(34, -6); ctx.quadraticCurveTo(160, -14, 308, 26);
  ctx.quadraticCurveTo(310, 48, 282, 52);
  ctx.quadraticCurveTo(140, 34, 30, 40); ctx.lineTo(-30, 40);
  ctx.quadraticCurveTo(-140, 34, -282, 52);
  ctx.quadraticCurveTo(-310, 48, -308, 26);
  ctx.closePath(); ctx.fill();
  // Cream wing bands and red tips.
  ctx.fillStyle = '#f2e3c2';
  ctx.fillRect(-238, 8, 30, 34); ctx.fillRect(208, 8, 30, 34);
  ctx.fillStyle = '#c0453a';
  ctx.fillRect(-308, 24, 34, 28); ctx.fillRect(274, 24, 34, 28);
  // Tailplane.
  ctx.fillStyle = '#1d6e74';
  ctx.beginPath();
  ctx.moveTo(-118, 128); ctx.quadraticCurveTo(0, 104, 118, 128);
  ctx.quadraticCurveTo(120, 148, 96, 150); ctx.lineTo(-96, 150);
  ctx.quadraticCurveTo(-120, 148, -118, 128);
  ctx.closePath(); ctx.fill();
  // Fuselage: nose away at top, tail toward the camera.
  const body = ctx.createLinearGradient(-46, 0, 46, 0);
  body.addColorStop(0, '#d9c9a3'); body.addColorStop(0.5, '#f6ecd4'); body.addColorStop(1, '#d9c9a3');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(0, -118);
  ctx.quadraticCurveTo(38, -88, 40, -20);
  ctx.quadraticCurveTo(40, 70, 22, 132);
  ctx.quadraticCurveTo(10, 162, 0, 162);
  ctx.quadraticCurveTo(-10, 162, -22, 132);
  ctx.quadraticCurveTo(-40, 70, -40, -20);
  ctx.quadraticCurveTo(-38, -88, 0, -118);
  ctx.closePath(); ctx.fill();
  // Spine stripe and registration roundels.
  ctx.fillStyle = '#c0453a';
  ctx.fillRect(-5, -104, 10, 240);
  ctx.beginPath(); ctx.arc(-168, 24, 21, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(168, 24, 21, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#f6ecd4';
  ctx.beginPath(); ctx.arc(-168, 24, 12, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(168, 24, 12, 0, Math.PI * 2); ctx.fill();
  // Cockpit glass and the pilot's helmet.
  ctx.fillStyle = '#17384a';
  ctx.beginPath(); ctx.ellipse(0, -34, 27, 40, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(160,220,235,0.65)';
  ctx.beginPath(); ctx.ellipse(-8, -48, 11, 20, -0.4, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#8a5a33';
  ctx.beginPath(); ctx.arc(0, -16, 15, 0, Math.PI * 2); ctx.fill();
  // Scarf streaming.
  ctx.strokeStyle = '#e8b13c'; ctx.lineWidth = 9; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(6, -8);
  ctx.quadraticCurveTo(34, 22 + Math.sin(state.time * 9) * 7, 26, 58 + Math.sin(state.time * 9 + 1) * 9);
  ctx.stroke();
  // Mail sacks lashed behind the cockpit.
  ctx.fillStyle = '#b98d54';
  ctx.beginPath(); ctx.ellipse(-19, 52, 17, 24, 0.25, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(19, 52, 17, 24, -0.25, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#7a5a30'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(-30, 40); ctx.lineTo(30, 64); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(30, 40); ctx.lineTo(-30, 64); ctx.stroke();
  // Vertical fin.
  ctx.fillStyle = '#c0453a';
  ctx.beginPath();
  ctx.moveTo(0, 96); ctx.quadraticCurveTo(4, 140, 2, 168);
  ctx.lineTo(-16, 168); ctx.quadraticCurveTo(-12, 126, 0, 96);
  ctx.closePath(); ctx.fill();
  // Propeller blur at the nose.
  ctx.fillStyle = 'rgba(240,240,230,0.28)';
  ctx.beginPath(); ctx.ellipse(0, -122, 86, 13, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(60,50,40,0.75)';
  const blade = state.time * 38;
  for (let i = 0; i < 2; i++) {
    const a = blade + i * Math.PI;
    ctx.save(); ctx.translate(0, -122); ctx.rotate(a);
    ctx.fillRect(-5, -4, 86, 8); ctx.restore();
  }
  // Wingtip lanterns, lit.
  for (const side of [-300, 300]) {
    const glow = ctx.createRadialGradient(side, 38, 2, side, 38, 54);
    glow.addColorStop(0, 'rgba(255,224,150,1)');
    glow.addColorStop(0.35, 'rgba(255,190,90,0.55)');
    glow.addColorStop(1, 'rgba(255,190,90,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(side, 38, 54, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff3cf';
    ctx.beginPath(); ctx.arc(side, 38, 7, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

// Cockpit view: windshield pillars, the nose ahead, and a dashboard
// the gauges (cockpit.js) sit on.
export function drawCockpitFrame(ctx, state) {
  const bank = state.plane.bank;
  ctx.save();
  ctx.translate(VIEW.w / 2, 430);
  ctx.rotate(bank * 0.1);
  ctx.translate(-VIEW.w / 2, -430);
  // Nose and cowling.
  const nose = ctx.createLinearGradient(0, 470, 0, 640);
  nose.addColorStop(0, '#2b9aa0'); nose.addColorStop(1, '#17555c');
  ctx.fillStyle = nose;
  ctx.beginPath();
  ctx.moveTo(560, 640); ctx.quadraticCurveTo(600, 500, 640, 486);
  ctx.quadraticCurveTo(680, 500, 720, 640); ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(240,240,230,0.3)';
  ctx.beginPath(); ctx.ellipse(640, 482, 128, 15, 0, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  // Pillars and dashboard.
  ctx.fillStyle = '#12242f';
  ctx.beginPath();
  ctx.moveTo(0, 0); ctx.lineTo(64, 0); ctx.lineTo(128, 800); ctx.lineTo(0, 800);
  ctx.closePath(); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(1280, 0); ctx.lineTo(1216, 0); ctx.lineTo(1152, 800); ctx.lineTo(1280, 800);
  ctx.closePath(); ctx.fill();
  const dash = ctx.createLinearGradient(0, 590, 0, 800);
  dash.addColorStop(0, '#1b3442'); dash.addColorStop(1, '#0d1f2a');
  ctx.fillStyle = dash;
  ctx.beginPath();
  ctx.moveTo(0, 800); ctx.lineTo(0, 668);
  ctx.quadraticCurveTo(640, 566, 1280, 668);
  ctx.lineTo(1280, 800); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#c8a24d'; ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(0, 668); ctx.quadraticCurveTo(640, 566, 1280, 668); ctx.stroke();
  // A paper chart and a thermos on the dash: flown, not drawn.
  ctx.save();
  ctx.translate(1058, 706); ctx.rotate(-0.16);
  ctx.fillStyle = '#efe3c4'; ctx.fillRect(-72, -44, 144, 88);
  ctx.strokeStyle = '#7a9a8a'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(-60, 30); ctx.quadraticCurveTo(-10, -28, 56, -18); ctx.stroke();
  ctx.fillStyle = '#c0453a';
  ctx.beginPath(); ctx.arc(56, -18, 6, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}
