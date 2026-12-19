// Feedback you can see: a fixed pool of world-space particles
// (gate sparkle, landing dust, damage smoke, douse steam, contrail)
// and outlined score popups that rise and fade. Everything here is
// cosmetic — the flight model never reads it — but it is what tells
// the pilot, at a glance, that something just happened. A pilot who
// asked their system for reduced motion gets a quieter sky: fewer
// particles, no shake, popups that simply appear and leave.

const POOL_SIZE = 260;
const POPUP_LIFE = 1.7;

const KINDS = {
  spark: { colors: ['#ffd98a', '#ffb03c', '#fff3cf'], gravity: -14, drag: 0.92, size: 5 },
  dust: { colors: ['#d8c49a', '#bfa87c', '#efe3c4'], gravity: 3, drag: 0.94, size: 9 },
  smoke: { colors: ['#5a6672', '#3c4650', '#7a8794'], gravity: 9, drag: 0.97, size: 11 },
  steam: { colors: ['#eaf6f8', '#cfe8ee', '#ffffff'], gravity: 12, drag: 0.95, size: 12 },
  contrail: { colors: ['rgba(240,248,250,0.55)'], gravity: 1, drag: 0.99, size: 7 },
};

export function reducedMotion() {
  return typeof matchMedia !== 'undefined'
    && matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function newJuice() {
  return {
    particles: Array.from({ length: POOL_SIZE }, () => ({ life: 0 })),
    popups: [],
    shake: 0,
    contrailTimer: 0,
    quiet: reducedMotion(),
  };
}

// Scatter `count` particles of one kind around a world point.
// Velocities are in world units per second; life in seconds.
export function burst(state, kind, x, y, z, count, speed = 26) {
  const juice = state.juice;
  if (!juice) return;
  const want = juice.quiet ? Math.ceil(count / 4) : count;
  let placed = 0;
  for (const p of juice.particles) {
    if (placed >= want) break;
    if (p.life > 0) continue;
    const angle = Math.random() * Math.PI * 2;
    const lift = (Math.random() - 0.35) * speed;
    const out = (0.35 + Math.random() * 0.85) * speed;
    p.kind = kind;
    p.x = x + (Math.random() - 0.5) * 14;
    p.y = y + (Math.random() - 0.5) * 10;
    p.z = z + (Math.random() - 0.5) * 14;
    p.vx = Math.cos(angle) * out;
    p.vy = lift;
    p.vz = Math.sin(angle) * out * 0.6;
    p.maxLife = 0.7 + Math.random() * 0.9;
    p.life = p.maxLife;
    p.seed = Math.random();
    placed++;
  }
}

// A score popup, centred a little above the plane. At most three
// live at once; the oldest gives up its slot.
export function popup(state, text, color = '#ffd98a') {
  const juice = state.juice;
  if (!juice) return;
  juice.popups.push({ text, color, age: 0 });
  if (juice.popups.length > 3) juice.popups.shift();
}

// A short, decaying nudge of the world (never the HUD) for scrapes
// and heavy arrivals. Reduced motion turns it off entirely.
export function shake(state, amount) {
  if (state.juice && !state.juice.quiet) {
    state.juice.shake = Math.min(1, state.juice.shake + amount);
  }
}

export function stepJuice(state, dt) {
  const juice = state.juice;
  if (!juice) return;
  for (const p of juice.particles) {
    if (p.life <= 0) continue;
    p.life -= dt;
    const spec = KINDS[p.kind];
    p.vy += spec.gravity * dt;
    const drag = Math.pow(spec.drag, dt * 60);
    p.vx *= drag; p.vy *= drag; p.vz *= drag;
    p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
    if (p.y < 1) { p.y = 1; p.vy = Math.abs(p.vy) * 0.3; }
  }
  for (const pop of juice.popups) pop.age += dt;
  juice.popups = juice.popups.filter((pop) => pop.age < POPUP_LIFE);
  juice.shake = Math.max(0, juice.shake - dt * 1.9);

  // Contrail puffs off both wingtips while she is moving fast.
  const plane = state.plane;
  if (plane && state.screen === 'flight' && plane.speed > 38 && !plane.landed) {
    juice.contrailTimer -= dt;
    if (juice.contrailTimer <= 0) {
      juice.contrailTimer = juice.quiet ? 0.22 : 0.07;
      const side = Math.random() > 0.5 ? 46 : -46;
      burst(state, 'contrail', plane.x + side, plane.y - 2, plane.z - 18, 1, 3);
    }
  }
}

// Particles live in the world, so they take the same projection as
// everything else and shrink with distance like the gates do.
export function drawParticles(ctx, state, project) {
  const juice = state.juice;
  if (!juice) return;
  ctx.save();
  for (const p of juice.particles) {
    if (p.life <= 0) continue;
    const at = project(state, p.x, p.y, p.z);
    if (!at || at.dz < -60) continue;
    const spec = KINDS[p.kind];
    const fade = Math.min(1, p.life / (p.maxLife * 0.55));
    const grow = p.kind === 'smoke' || p.kind === 'steam' || p.kind === 'dust'
      ? 1 + (1 - p.life / p.maxLife) * 1.6 : 1;
    ctx.globalAlpha = fade * (p.kind === 'contrail' ? 0.5 : 0.92);
    ctx.fillStyle = spec.colors[Math.floor(p.seed * spec.colors.length)];
    ctx.beginPath();
    ctx.arc(at.x, at.y, Math.max(1.4, spec.size * at.scale * grow), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

// Popups are screen-space and outlined, so the score reads against
// sky, sea or storm wall alike. They rise unless motion is reduced.
export function drawPopups(ctx, state) {
  const juice = state.juice;
  if (!juice || juice.popups.length === 0) return;
  ctx.save();
  ctx.textAlign = 'center';
  juice.popups.forEach((pop, i) => {
    const t = pop.age / POPUP_LIFE;
    const rise = juice.quiet ? 0 : t * 64;
    const y = 392 - rise - i * 46;
    ctx.globalAlpha = t < 0.12 ? t / 0.12 : 1 - Math.max(0, (t - 0.62) / 0.38);
    ctx.font = '900 37px system-ui, sans-serif';
    ctx.lineWidth = 7;
    ctx.strokeStyle = 'rgba(8,20,30,0.92)';
    ctx.strokeText(pop.text, 640, y);
    ctx.fillStyle = pop.color;
    ctx.fillText(pop.text, 640, y);
  });
  ctx.restore();
}
