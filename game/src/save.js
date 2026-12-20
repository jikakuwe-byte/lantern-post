// The career save: one versioned key holding the whole ledger, so a
// refresh mid-career resumes at the briefing instead of sortie one.
// Loading never trusts the stored bytes — every field is checked and
// clamped, and a corrupt or foreign save simply starts a new career.
// Shot mode bypasses storage entirely so screenshots stay identical
// on every machine, whatever career the renderer last flew.

import { AIRFRAMES, REFITS, SORTIES } from './config.js';
import { newCareer } from './career.js';

export const SAVE_KEY = 'lantern-post-career-v1';
const SAVE_VERSION = 1;

function clampNumber(value, lo, hi, fallback) {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(lo, Math.min(hi, n));
}

function cleanLogEntry(row) {
  if (!row || typeof row !== 'object') return null;
  const sortie = SORTIES.find((s) => s.name === row.sortie);
  if (!sortie) return null;
  return {
    sortie: sortie.name,
    to: sortie.to,
    net: Math.round(clampNumber(row.net, -100000, 100000, 0)),
    grade: ['Butter', 'Smooth', 'Firm', 'Hard', 'lost'].includes(row.grade)
      ? row.grade : 'lost',
    done: Math.round(clampNumber(row.done, 0, 99, 0)),
    total: Math.round(clampNumber(row.total, 0, 99, 0)),
    choice: ['push', 'wait', 'divert'].includes(row.choice) ? row.choice : 'push',
    frontMinutes: clampNumber(row.frontMinutes, 0, 999, 0),
    time: clampNumber(row.time, 0, 99999, 0),
    par: sortie.par,
  };
}

// Turn untrusted stored data into a career the game can fly, or null
// when there is nothing worth resuming.
export function validateSave(data) {
  if (!data || typeof data !== 'object' || data.v !== SAVE_VERSION) return null;
  const raw = data.career;
  if (!raw || typeof raw !== 'object') return null;
  const career = newCareer();
  career.sortieIndex = Math.round(
    clampNumber(raw.sortieIndex, 0, SORTIES.length - 1, 0));
  career.cash = Math.round(clampNumber(raw.cash, -100000, 1000000, career.cash));
  career.reputation = clampNumber(raw.reputation, 0, 5, career.reputation);
  career.score = Math.round(clampNumber(raw.score, 0, 10000000, 0));
  career.airframeId = AIRFRAMES.some((a) => a.id === raw.airframeId)
    ? raw.airframeId : career.airframeId;
  const owned = Array.isArray(raw.refitsOwned) ? raw.refitsOwned : [];
  career.refitsOwned = [...new Set(owned)]
    .filter((id) => REFITS.some((r) => r.id === id));
  const log = Array.isArray(raw.log) ? raw.log : [];
  career.log = log.map(cleanLogEntry).filter(Boolean).slice(0, SORTIES.length);
  career.finished = Boolean(raw.finished);
  // A brand-new ledger is not a save worth offering to continue.
  if (career.sortieIndex === 0 && career.log.length === 0
    && career.refitsOwned.length === 0 && !career.finished) return null;
  return career;
}

export function loadCareer(shotMode) {
  if (shotMode) return null;
  try {
    const text = localStorage.getItem(SAVE_KEY);
    if (!text) return null;
    return validateSave(JSON.parse(text));
  } catch {
    return null; // private mode, quota, or corrupt JSON: fly fresh
  }
}

export function saveCareer(career, shotMode) {
  if (shotMode || !career) return false;
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify({
      v: SAVE_VERSION,
      career: {
        sortieIndex: career.sortieIndex,
        cash: career.cash,
        reputation: career.reputation,
        score: career.score,
        airframeId: career.airframeId,
        refitsOwned: career.refitsOwned,
        log: career.log,
        finished: career.finished,
      },
    }));
    return true;
  } catch {
    return false;
  }
}

export function eraseCareer(shotMode) {
  if (shotMode) return false;
  try {
    localStorage.removeItem(SAVE_KEY);
    return true;
  } catch {
    return false;
  }
}

// The one line the title shows a returning pilot.
export function continueLine(career) {
  if (!career) return null;
  if (career.finished) return 'CAREER SIGNED — ENTER FLIES IT AGAIN · X ERASES THE SAVE';
  return `CONTINUE — SORTIE ${career.sortieIndex + 1}/9 · CASH ${career.cash}`
    + ` · ★${career.reputation.toFixed(1)} · X ERASES THE SAVE`;
}
