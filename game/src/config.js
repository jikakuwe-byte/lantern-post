// Lantern Post — the tables the whole career is built from.
// Nine sorties of different kinds, three airframes, eighteen refits.
// Adding a sortie is adding a row: missions.js runs every row on one machine.

export const VIEW = { w: 1280, h: 800, horizon: 302 };

export const PALETTE = {
  ink: '#0d1b26', panel: 'rgba(10,24,36,0.82)', panelEdge: '#2e5a6e',
  paper: '#f4e9d4', dim: '#b9cdd6', gold: '#ffc857', amber: '#ff9e45',
  teal: '#35c4b5', red: '#ff6b5e', green: '#7ee08a', skyTop: '#123a52',
  skyMid: '#2a7d8f', skyLow: '#f2a65a', sea: '#14506b', seaDeep: '#0d3a52',
};

// kind: what the sortie asks for. wind: crosswind m/s. front: 0 none, 1..3 fronts.
// par: seconds for the on-time bonus. pay: base cash for completing it.
export const SORTIES = [
  { name: 'First Lanterns', from: 'Kala Bay', to: 'Ternwick', kind: 'rings', count: 5,
    length: 6200, wind: 0, fronts: 0, par: 150, pay: 120, brief: 'Five lit rings over the bay. Learn the stick.' },
  { name: 'Mail for the Lighthouse', from: 'Ternwick', to: 'Gull Rock', kind: 'drop', count: 3,
    length: 7000, wind: 3, fronts: 0, par: 160, pay: 150, brief: 'Drop three sacks on the painted circles. Space lets go.' },
  { name: 'The Photographer', from: 'Gull Rock', to: 'Sable Town', kind: 'photo', count: 4,
    length: 7400, wind: 4, fronts: 1, par: 170, pay: 180, brief: 'Four landmarks, low and slow. The camera does the rest.' },
  { name: 'Water for the Fire Line', from: 'Sable Town', to: 'Ember Flats', kind: 'scoop', count: 3,
    length: 7800, wind: 5, fronts: 1, par: 175, pay: 210, brief: 'Skim the lake to fill, then rain it on the fire line.' },
  { name: 'Medicine Run', from: 'Ember Flats', to: 'Port Anise', kind: 'rings', count: 7,
    length: 8400, wind: 6, fronts: 1, par: 185, pay: 240, brief: 'Seven rings, one crate of medicine, no dawdling.' },
  { name: 'The Squall Ledger', from: 'Port Anise', to: 'Hollow Reef', kind: 'storm', count: 6,
    length: 8800, wind: 8, fronts: 2, par: 195, pay: 290, brief: 'Two fronts on the route. Push through or pay to wait.' },
  { name: 'Night Ferry Post', from: 'Hollow Reef', to: 'Vesper Isle', kind: 'drop', count: 5,
    length: 9200, wind: 7, fronts: 2, par: 200, pay: 320, brief: 'Five drops by lantern light, crosswind off the reef.' },
  { name: 'The Long Dark', from: 'Vesper Isle', to: 'Cinder Cay', kind: 'photo', count: 6,
    length: 9800, wind: 9, fronts: 2, par: 215, pay: 370, brief: 'Six photographs in the dark, weather closing in.' },
  { name: 'Everyone Home', from: 'Cinder Cay', to: 'Kala Bay', kind: 'storm', count: 8,
    length: 10400, wind: 11, fronts: 3, par: 230, pay: 460, brief: 'Three fronts between you and home. Bring everyone home.' },
];

// Three airframes, unlocked as the career pays. Each flies differently:
// top speed, climb, turn, tank and how much weather it shrugs off.
export const AIRFRAMES = [
  { id: 'moth', name: 'Moth', unlock: 0, topSpeed: 58, climb: 9, turn: 1.0, tank: 100,
    toughness: 1.0, blurb: 'Slow, honest, forgiving. The plane you learn on.' },
  { id: 'kestrel', name: 'Kestrel', unlock: 900, topSpeed: 68, climb: 12, turn: 1.18, tank: 115,
    toughness: 0.9, blurb: 'Quicker and keener, but the weather bites harder.' },
  { id: 'albatross', name: 'Albatross', unlock: 2400, topSpeed: 64, climb: 11, turn: 0.92, tank: 150,
    toughness: 1.35, blurb: 'A big wing and a bigger tank. Built for the long dark.' },
];

// Eighteen refits. Every one changes how the plane flies or how a sortie pays;
// none is decoration. Offered three at a time between sorties, pick one.
export const REFITS = [
  { id: 'tank', name: 'Belly Tank', blurb: '+30 fuel capacity', apply: (s) => { s.fuelCap += 30; } },
  { id: 'winglets', name: 'Winglets', blurb: 'fuel burn -20%', apply: (s) => { s.burnMul *= 0.8; } },
  { id: 'engine', name: 'Fresh Engine', blurb: 'top speed +6, climb +2', apply: (s) => { s.topSpeed += 6; s.climb += 2; } },
  { id: 'gear', name: 'Sprung Gear', blurb: 'firm landings cost no repair', apply: (s) => { s.gearGuard = true; } },
  { id: 'flaps', name: 'Wide Flaps', blurb: 'landing grade +1 step', apply: (s) => { s.flapBonus = true; } },
  { id: 'lanterns', name: 'Storm Lanterns', blurb: 'see farther inside a front', apply: (s) => { s.lanterns = true; } },
  { id: 'rack', name: 'Mail Rack', blurb: 'each objective pays +15', apply: (s) => { s.objectiveBonus += 15; } },
  { id: 'hull', name: 'Canvas & Dope', blurb: 'damage taken -30%', apply: (s) => { s.toughness *= 1.4; } },
  { id: 'prop', name: 'Carved Prop', blurb: 'acceleration +40%', apply: (s) => { s.accelMul *= 1.4; } },
  { id: 'rudder', name: 'Big Rudder', blurb: 'turn rate +25%', apply: (s) => { s.turn *= 1.25; } },
  { id: 'compass', name: 'True Compass', blurb: 'gusts push you half as far', apply: (s) => { s.gustMul *= 0.5; } },
  { id: 'radio', name: 'Crackle Radio', blurb: 'front ETA always on the HUD', apply: (s) => { s.radio = true; } },
  { id: 'sacks', name: 'Padded Sacks', blurb: 'drops count from twice as far', apply: (s) => { s.dropRadius *= 2; } },
  { id: 'camera', name: 'Fast Camera', blurb: 'photos count higher and faster', apply: (s) => { s.photoCeiling += 90; } },
  { id: 'scoop', name: 'Deep Scoop', blurb: 'one skim fills the tank', apply: (s) => { s.scoopFast = true; } },
  { id: 'sparks', name: 'Spare Plugs', blurb: 'engine damage halves your losses', apply: (s) => { s.plugGuard = true; } },
  { id: 'paint', name: 'Lantern Paint', blurb: 'reputation gains +50%', apply: (s) => { s.repMul *= 1.5; } },
  { id: 'ledger', name: 'Sharp Ledger', blurb: 'fuel and repairs cost -25%', apply: (s) => { s.costMul *= 0.75; } },
];

export const GRADES = ['S', 'A', 'B', 'C', 'D'];

export function gradeFor(score) {
  if (score >= 2600) return 'S';
  if (score >= 2000) return 'A';
  if (score >= 1400) return 'B';
  if (score >= 800) return 'C';
  return 'D';
}
