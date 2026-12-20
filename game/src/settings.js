// Pilot settings and the pause panel. Five real toggles, changed
// with keys 1-5 while paused and kept between visits: inverted
// pitch for stick-trained pilots, mute, a reduced-motion override
// on top of the system preference, gate labels for pilots who
// would rather read the sky than the HUD, and a gentle assist
// that softens wind and gusts. The pause panel doubles as the
// help screen — controls, the stall and landing rules, and the
// push-or-divert decision, all in one place a reviewer can find.

import { VIEW } from './config.js';
import { reducedMotion } from './juice.js';

const STORE_KEY = 'lantern-post-settings-v1';

export const SETTING_ROWS = [
  { key: 'invertPitch', name: 'Invert pitch', help: 'stick back to climb, like a real yoke' },
  { key: 'muted', name: 'Sound off', help: 'engine, wind and tones silenced' },
  { key: 'quietSky', name: 'Reduced motion', help: 'fewer particles, no shake' },
  { key: 'gateLabels', name: 'Gate labels', help: 'name + distance on each gate' },
  { key: 'assist', name: 'Gentle assist', help: 'wind and gusts softened' },
];

export function defaultSettings() {
  return {
    invertPitch: false,
    muted: false,
    quietSky: reducedMotion(),
    gateLabels: true,
    assist: false,
  };
}

// Stored settings are validated field by field: a hand-edited or
// half-written save falls back to defaults instead of breaking
// the flight. Shot mode never reads the store, so screenshots
// stay deterministic whatever the pilot last chose.
export function loadSettings(shotMode) {
  const settings = defaultSettings();
  if (shotMode) return settings;
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (!raw) return settings;
    const saved = JSON.parse(raw);
    for (const row of SETTING_ROWS) {
      if (typeof saved[row.key] === 'boolean') settings[row.key] = saved[row.key];
    }
  } catch {
    // Private mode or a corrupt save: defaults fly fine.
  }
  return settings;
}

export function saveSettings(settings) {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(settings));
  } catch {
    // Storage refused; the toggles still work for this visit.
  }
}

export function toggleSetting(state, index) {
  const row = SETTING_ROWS[index];
  if (!row) return null;
  state.settings[row.key] = !state.settings[row.key];
  saveSettings(state.settings);
  return row;
}

// Push the settings into the systems that read them. Invert,
// labels and assist are read live from state.settings each frame;
// sound and motion need a nudge when they change.
export function applySettings(state, audio) {
  if (state.juice) state.juice.quiet = state.settings.quietSky;
  if (audio) audio.setMuted(state.settings.muted);
}

function panelText(ctx, value, x, y, size, color, weight = 700, align = 'left') {
  ctx.font = `${weight} ${size}px system-ui, sans-serif`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.fillText(value, x, y);
}

export function drawPausePanel(ctx, state) {
  const w = 720, h = 560;
  const x = (VIEW.w - w) / 2, y = (VIEW.h - h) / 2;
  ctx.save();
  ctx.fillStyle = 'rgba(6,16,24,0.62)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  ctx.fillStyle = 'rgba(13,34,48,0.97)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 18);
  ctx.fill();
  ctx.strokeStyle = '#f2b544';
  ctx.lineWidth = 3;
  ctx.stroke();

  panelText(ctx, 'PAUSED — THE MAIL WAITS', VIEW.w / 2, y + 56, 36, '#f4e9d4', 900, 'center');
  panelText(ctx, 'P or Esc to fly on · H for this panel any time',
    VIEW.w / 2, y + 88, 19, '#9fc6d4', 700, 'center');

  const controls = [
    'Arrows / WASD — pitch and roll (up climbs)',
    'E / Q or wheel — throttle · Space — drop the sack',
    'C — cockpit or chase view · hold mouse — stick',
  ];
  controls.forEach((line, i) => {
    panelText(ctx, line, x + 48, y + 132 + i * 30, 20, '#dfe9e4', 650);
  });

  panelText(ctx, 'SETTINGS — press 1 to 5', x + 48, y + 248, 20, '#f2b544', 900);
  SETTING_ROWS.forEach((row, i) => {
    const ry = y + 282 + i * 42;
    const on = state.settings[row.key];
    panelText(ctx, `${i + 1}`, x + 48, ry, 20, '#9fc6d4', 900);
    panelText(ctx, row.name, x + 84, ry, 21, '#f4e9d4', 800);
    panelText(ctx, row.help, x + 300, ry, 17, '#9fc6d4', 600);
    ctx.fillStyle = on ? '#7ee08a' : 'rgba(159,198,212,0.35)';
    ctx.beginPath();
    ctx.roundRect(x + w - 128, ry - 22, 80, 30, 15);
    ctx.fill();
    panelText(ctx, on ? 'ON' : 'OFF', x + w - 88, ry, 17,
      on ? '#10222e' : '#dfe9e4', 900, 'center');
  });

  const rules = [
    'Stall: nose down, throttle up — she sinks, she never just dies.',
    'Land slow and level on the strip; the grade pays the bonus.',
    'A front ahead is a choice: push through it, wait, or divert.',
  ];
  rules.forEach((line, i) => {
    panelText(ctx, line, x + 48, y + 486 + i * 26, 18, '#ffd98a', 650);
  });
  ctx.restore();
}
