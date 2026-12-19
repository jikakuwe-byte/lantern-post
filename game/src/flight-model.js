// The aeroplane: an arcade model that is flown, not drawn. Pitch and
// roll are rate-limited toward the stick, gravity trades height for
// speed, the stall sinks and warns instead of killing, and damage is
// tracked per part because the repair bill reads it.

import { clamp } from './random.js';
import { groundHeight } from './world.js';

export const STALL_SPEED = 19;

export function newPlane(stats) {
  return {
    x: 0, y: 150, z: 0, speed: 34, vy: 0, bank: 0, pitch: 0,
    throttle: 0.72, heading: 42, fuel: stats.fuelCap, time: 0,
    damage: { engine: 0, wingL: 0, wingR: 0, gear: 0, tail: 0, hull: 0 },
    stallWarn: false, inFront: 0, gust: 0, landed: null, crashed: null,
    recorder: [], // altitude/speed samples for the logbook graph
  };
}

export function damageTotal(plane) {
  const d = plane.damage;
  return d.engine + d.wingL + d.wingR + d.gear + d.tail + d.hull;
}

// One fixed step. input: {pitch -1..1 (up positive), roll -1..1,
// throttleDelta, drop}. env: {wind, frontDepth, length, stats}.
export function stepPlane(plane, input, env, dt) {
  const s = env.stats;
  plane.time += dt;
  plane.throttle = clamp(plane.throttle + input.throttleDelta * dt * 0.55, 0, 1);

  // Stick moves surfaces at a rate; the plane follows, never snaps.
  const targetBank = input.roll * 1.02;
  plane.bank += clamp(targetBank - plane.bank, -1.7 * s.turn * dt, 1.7 * s.turn * dt);
  const targetPitch = input.pitch * 0.62;
  plane.pitch += clamp(targetPitch - plane.pitch, -1.15 * dt, 1.15 * dt);

  // Engine pulls toward throttle speed; climbing bleeds it, diving feeds it.
  const engineHealth = 1 - plane.damage.engine / 220;
  const cruise = (16 + plane.throttle * (s.topSpeed - 16)) * engineHealth;
  plane.speed += (cruise - plane.speed) * 0.35 * s.accelMul * dt;
  plane.speed -= plane.pitch * 11 * dt;
  plane.speed = clamp(plane.speed, 9, s.topSpeed + 16);

  // Lift: pitch climbs only while the wing is flying.
  const flying = clamp((plane.speed - STALL_SPEED) / 14, 0, 1);
  plane.stallWarn = plane.speed < STALL_SPEED + 3 && plane.y > groundHeight(plane.x, plane.z, env.length) + 6;
  const climb = plane.pitch * s.climb * (0.35 + flying);
  const sink = (1 - flying) * 7.5;
  plane.vy += (climb - sink - plane.vy) * Math.min(1, 2.6 * dt);
  plane.y += plane.vy * dt;

  // Bank turns the heading and drifts the plane sideways; wind adds up.
  plane.heading = (plane.heading + plane.bank * 21 * s.turn * dt + 360) % 360;
  const drift = Math.sin(plane.bank) * plane.speed * 0.62;
  plane.x += (drift + env.wind * 0.55 + plane.gust * s.gustMul) * dt;
  plane.x = clamp(plane.x, -640, 640);
  plane.z += plane.speed * Math.cos(plane.bank * 0.35) * dt;

  // Fuel: throttle and storm both burn. Empty is a glide, not a death.
  const burn = (0.045 + plane.throttle * 0.23) * s.burnMul * (1 + plane.inFront * 0.6);
  plane.fuel = Math.max(0, plane.fuel - burn * dt);
  if (plane.fuel <= 0) plane.throttle = Math.min(plane.throttle, 0.12);

  // Ground contact: a landing to grade, or a scrape that costs canvas.
  const ground = groundHeight(plane.x, plane.z, env.length);
  if (plane.y <= ground + 1.5) {
    plane.y = ground + 1.5;
    return touchdown(plane, env, ground);
  }
  if (plane.time * 2 % 1 < dt * 2) {
    plane.recorder.push({ t: plane.time, alt: plane.y, spd: plane.speed });
    if (plane.recorder.length > 480) plane.recorder.shift();
  }
  return null;
}

function touchdown(plane, env, ground) {
  const onStrip = plane.z > env.length - 1500 && Math.abs(plane.x) < 95;
  const sink = -plane.vy;
  if (onStrip && sink < 11 && plane.speed < 63 && Math.abs(plane.bank) < 0.55) {
    let grade = sink < 2.2 && Math.abs(plane.x) < 34 ? 'Butter'
      : sink < 4.5 ? 'Smooth' : sink < 7.5 ? 'Firm' : 'Hard';
    if (env.stats.flapBonus && grade !== 'Butter') {
      grade = { Hard: 'Firm', Firm: 'Smooth', Smooth: 'Butter' }[grade];
    }
    plane.landed = { grade, sink, offset: Math.abs(plane.x), speed: plane.speed };
    if (grade === 'Hard' || (grade === 'Firm' && !env.stats.gearGuard)) {
      plane.damage.gear += grade === 'Hard' ? 26 : 10;
      plane.damage.hull += grade === 'Hard' ? 12 : 4;
    }
    return 'landed';
  }
  if (sink >= 11 || plane.speed >= 63 || Math.abs(plane.bank) >= 0.9) {
    plane.crashed = sink >= 11 ? 'You arrived faster than the ground forgives.'
      : plane.speed >= 63 ? 'Too fast to stop. The fence did it for you.'
      : 'A wingtip caught and swung the nose around.';
    plane.damage.hull += 60; plane.damage.wingL += 30; plane.damage.gear += 30;
    return 'crashed';
  }
  // A gentle scrape away from the strip: bounce, pay in canvas, fly on.
  plane.vy = 4.5; plane.y = ground + 7; plane.speed = Math.max(24, plane.speed - 6);
  plane.damage.hull += 7 / env.stats.toughness;
  plane.damage.gear += 5 / env.stats.toughness;
  return 'scrape';
}

// Storm wear: minutes inside a front shake fittings loose, slowly.
export function stormWear(plane, depth, dt, toughness) {
  if (depth <= 0) return;
  const wear = depth * dt * 0.55 / toughness;
  plane.damage.tail += wear * 0.5;
  plane.damage.engine += wear * 0.3;
  plane.damage.wingL += wear * 0.2;
  plane.damage.wingR += wear * 0.2;
}
