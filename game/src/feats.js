// Twenty feats: the career's second ledger. Every feat tests a number
// the settle sheet already keeps — sorties flown, butter landings,
// fronts pushed through, cash banked — so earning one is never a new
// grind, only proof the flying was good. Evaluated at each settle,
// kept across careers in localStorage, and printed in the logbook as
// a got/todo grid under the giant grade.

const KEY = 'lantern-post-feats-v1';

function log(career) { return career.log || []; }
function count(career, test) { return log(career).filter(test).length; }
function bestNet(career) {
  return log(career).reduce((m, e) => Math.max(m, e.net || 0), 0);
}
function perfect(career) {
  return count(career, (e) => e.total > 0 && e.done >= e.total);
}

// Each feat: id, the name printed in the logbook, what it asks, and a
// test over the career as settled so far.
export const FEATS = [
  { id: 'first-post', name: 'First Post', ask: 'land your first sortie',
    test: (c) => count(c, (e) => e.grade !== 'lost') >= 1 },
  { id: 'clean-sheet', name: 'Clean Sheet', ask: 'every objective, one sortie',
    test: (c) => perfect(c) >= 1 },
  { id: 'three-clean', name: 'Three Clean', ask: 'three perfect sorties',
    test: (c) => perfect(c) >= 3 },
  { id: 'butter-knife', name: 'Butter Knife', ask: 'one butter landing',
    test: (c) => count(c, (e) => e.grade === 'Butter') >= 1 },
  { id: 'butter-fleet', name: 'Butter Fleet', ask: 'five butter landings',
    test: (c) => count(c, (e) => e.grade === 'Butter') >= 5 },
  { id: 'never-swims', name: 'Never Swims', ask: 'nine sorties, none lost',
    test: (c) => log(c).length >= 9 && count(c, (e) => e.grade === 'lost') === 0 },
  { id: 'front-runner', name: 'Front Runner', ask: 'push through a storm front',
    test: (c) => count(c, (e) => (e.frontMinutes || 0) > 0.4) >= 1 },
  { id: 'storm-ledger', name: 'Storm Ledger', ask: 'push three fronts',
    test: (c) => count(c, (e) => (e.frontMinutes || 0) > 0.4) >= 3 },
  { id: 'no-waiting', name: 'No Waiting', ask: 'never wait out the weather',
    test: (c) => log(c).length >= 9
      && count(c, (e) => e.choice === 'wait') === 0 },
  { id: 'long-way', name: 'The Long Way', ask: 'divert once and still profit',
    test: (c) => count(c, (e) => e.choice === 'divert' && e.net > 0) >= 1 },
  { id: 'on-the-clock', name: 'On the Clock', ask: 'beat par three times',
    test: (c) => count(c, (e) => e.par && e.time <= e.par) >= 3 },
  { id: 'big-night', name: 'Big Night', ask: 'net 500 in one sortie',
    test: (c) => bestNet(c) >= 500 },
  { id: 'rich-post', name: 'Rich Post', ask: 'bank 2,400 cash',
    test: (c) => c.cash >= 2400 },
  { id: 'loved', name: 'Island-Loved', ask: 'reputation 4.5 stars',
    test: (c) => c.reputation >= 4.5 },
  { id: 'kestrel', name: 'Kestrel Earned', ask: 'unlock the Kestrel',
    test: (c) => c.airframeId === 'kestrel' || c.airframeId === 'albatross' },
  { id: 'albatross', name: 'Albatross Earned', ask: 'unlock the Albatross',
    test: (c) => c.airframeId === 'albatross' },
  { id: 'well-fitted', name: 'Well Fitted', ask: 'fit six refits',
    test: (c) => (c.refitsOwned || []).length >= 6 },
  { id: 'full-ledger', name: 'Full Ledger', ask: 'score 2,000',
    test: (c) => c.score >= 2000 },
  { id: 'grade-s', name: 'Signed S', ask: 'finish with career grade S',
    test: (c) => c.score >= 2600 },
  { id: 'everyone-home', name: 'Everyone Home', ask: 'finish all nine sorties',
    test: (c) => log(c).length >= 9 },
];

// Feats earned by this career, in table order.
export function earnedFeats(career) {
  return FEATS.filter((f) => {
    try { return f.test(career); } catch { return false; }
  });
}

export function featCount(career) { return earnedFeats(career).length; }

// The lifetime set, so a feat once earned stays earned next career.
export function loadLifetimeFeats() {
  try {
    const raw = localStorage.getItem(KEY);
    return new Set(raw ? JSON.parse(raw) : []);
  } catch { return new Set(); }
}

export function saveLifetimeFeats(ids) {
  try { localStorage.setItem(KEY, JSON.stringify([...ids])); } catch { /* private mode */ }
}

// Merge this career's feats into the lifetime set; returns the ids
// that are new this settle, for the banner.
export function bankFeats(career) {
  const lifetime = loadLifetimeFeats();
  const fresh = [];
  for (const feat of earnedFeats(career)) {
    if (!lifetime.has(feat.id)) { lifetime.add(feat.id); fresh.push(feat); }
  }
  if (fresh.length > 0) saveLifetimeFeats(lifetime);
  return fresh;
}

export function lifetimeFeatCount(career) {
  const ids = loadLifetimeFeats();
  for (const feat of earnedFeats(career)) ids.add(feat.id);
  return ids.size;
}
