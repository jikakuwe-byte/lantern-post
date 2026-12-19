// The career ledger: cash, reputation, the settle sheet after every
// sortie, refit offers, and the logbook the career ends in.

import { AIRFRAMES, REFITS, SORTIES, gradeFor } from './config.js';
import { makeRng } from './random.js';
import { damageTotal } from './flight-model.js';

export function newCareer() {
  return {
    sortieIndex: 0, cash: 260, reputation: 3.0, score: 0,
    airframeId: 'moth', refitsOwned: [], log: [], finished: false,
  };
}

export function airframe(career) {
  return AIRFRAMES.find((a) => a.id === career.airframeId) || AIRFRAMES[0];
}

// The stats the flight model flies with: airframe plus every refit.
export function planeStats(career) {
  const a = airframe(career);
  const stats = {
    topSpeed: a.topSpeed, climb: a.climb, turn: a.turn, fuelCap: a.tank,
    toughness: a.toughness, burnMul: 1, accelMul: 1, gustMul: 1,
    objectiveBonus: 0, dropRadius: 1, photoCeiling: 0, repMul: 1, costMul: 1,
    gearGuard: false, flapBonus: false, lanterns: false, radio: false,
    scoopFast: false, plugGuard: false,
  };
  for (const id of career.refitsOwned) {
    const refit = REFITS.find((r) => r.id === id);
    if (refit) refit.apply(stats);
  }
  return stats;
}

// The settle sheet: every line is money the pilot can argue with.
export function settleSortie(career, sortie, result) {
  const stats = planeStats(career);
  const lines = [];
  const add = (label, amount) => lines.push({ label, amount: Math.round(amount) });
  if (result.landed) {
    add(`Contract: ${sortie.from} to ${sortie.to}`, sortie.pay);
    add(`Objectives ${result.done}/${result.total - 1}`,
      result.done * (34 + stats.objectiveBonus));
    if (result.time <= sortie.par) add('On time, lanterns still lit', 55);
    if (result.frontMinutes > 0.4) add('Flew the front instead of waiting', result.frontMinutes * 38);
    if (result.choice === 'wait') add('Waited out the weather', -45);
    if (result.choice === 'divert') add('Divert strip fees', -30);
    const gradePay = { Butter: 60, Smooth: 38, Firm: 14, Hard: 0 }[result.landed.grade];
    add(`Landing: ${result.landed.grade.toLowerCase()}`, gradePay);
  } else {
    add('Contract unpaid — the mail swims', 0);
    add(`Objectives ${result.done}/${result.total - 1}`, result.done * 18);
  }
  add('Fuel burned', -result.fuelBurned * 1.15 * stats.costMul);
  const repair = damageTotal(result.plane) * 2.6 * stats.costMul
    * (stats.plugGuard ? 0.7 : 1);
  if (repair > 1) add('Canvas, plugs and pride (repairs)', -repair);
  const net = lines.reduce((sum, l) => sum + l.amount, 0);
  const repDelta = (result.landed
    ? 0.25 + result.done * 0.06 + (result.landed.grade === 'Butter' ? 0.2 : 0)
    : -0.55) * stats.repMul;
  return { lines, net, repDelta };
}

export function applySettle(career, sortie, settled, result) {
  career.cash += settled.net;
  career.reputation = Math.max(0, Math.min(5, career.reputation + settled.repDelta));
  career.score += Math.max(0, settled.net) + result.done * 60
    + (result.landed && result.landed.grade === 'Butter' ? 120 : 0);
  career.log.push({
    sortie: sortie.name, to: sortie.to, net: settled.net,
    grade: result.landed ? result.landed.grade : 'lost',
    done: result.done, total: result.total - 1,
    // The feat ledger reads these: how the weather was answered,
    // how long the front held her, and whether par was beaten.
    choice: result.choice, frontMinutes: result.frontMinutes || 0,
    time: result.time, par: sortie.par,
  });
  // A richer career earns the faster airframes.
  for (const a of AIRFRAMES) {
    if (career.cash >= a.unlock) career.airframeId = a.id;
  }
}

export function refitOffers(career, seed) {
  const rng = makeRng(seed * 7919 + career.sortieIndex * 131);
  const pool = REFITS.filter((r) => !career.refitsOwned.includes(r.id));
  const offers = [];
  while (offers.length < 3 && pool.length > 0) {
    offers.push(pool.splice(Math.floor(rng() * pool.length), 1)[0]);
  }
  return offers;
}

export function careerGrade(career) { return gradeFor(career.score); }
export function sortieCount() { return SORTIES.length; }
