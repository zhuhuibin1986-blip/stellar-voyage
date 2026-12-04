// Stellar Voyage — every tuning number and colour in one place.
// The view is a fixed 1280x720 logical area; the renderer scales it to the
// window, so no rule below depends on the screen size. Each star system is a
// larger 2600x1800 space the camera follows the ship through.
export const FIELD = { width: 1280, height: 720 };
export const SPACE = { width: 2600, height: 1800 };
export const SURFACE = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second. */
export const STEP = 1 / 60;

export const SHIP = {
  radius: 14,
  thrust: 300,
  maxSpeed: 430,
  drag: 0.22,
  brake: 420,
  fuelPerSecond: 2.4,
};

export const ROVER = {
  radius: 13,
  accel: 520,
  maxSpeed: 250,
  drag: 1.6,
};

export const ECONOMY = {
  startCredits: 60,
  startFuel: 100,
  maxFuel: 100,
  maxHull: 100,
  startCargo: 30,
  fuelPrice: 2, // credits per unit of fuel
  repairPrice: 1, // credits per hull point
  value: { ferrite: 3, titanium: 9, crystal: 22 },
  jumpBase: 10,
  jumpPerHop: 5,
};

export const UPGRADES = {
  engine: { name: 'Ion Engine Mk II', desc: 'Thrust uses 35% less fuel', price: 120, max: 1 },
  cargo: { name: 'Cargo Racks', desc: '+25 cargo capacity', price: 90, max: 2 },
  shield: { name: 'Deflector Shield', desc: 'All damage halved', price: 150, max: 1 },
  scanner: { name: 'Deep Scanner', desc: 'Shows node values + rich planets', price: 80, max: 1 },
};

/** Beacons to activate (one per system) before the voyage is complete. */
export const BEACON_COUNT = 5;

export const HAZARD = {
  asteroidDamage: 12,
  pirateShotDamage: 8,
  surfaceHazardDamage: 10,
  pirateShotSpeed: 260,
  pirateShotInterval: 1.6,
};

export const PALETTE = {
  backdrop: '#05070f',
  deepSpace: '#0a0f22',
  star: '#ffd9a0',
  text: '#eef1f5',
  muted: '#9aa3b5',
  dim: '#6b7488',
  gold: '#f2c94c',
  cyan: '#4fc3f7',
  green: '#7ee787',
  red: '#e5534b',
  orange: '#ff9f43',
  panel: '#141a2b',
  panelEdge: '#2c3550',
  hudBg: 'rgba(10, 14, 28, 0.78)',
  ferrite: '#c98f5f',
  titanium: '#b8c4d4',
  crystal: '#7ef0d4',
  beacon: '#ffe066',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best result is kept between visits (this browser only). */
export const BEST_KEY = 'stellar-voyage.best';

/** Fixed galaxy layout: five systems, each with its own flavour. */
export const SYSTEM_DEFS = [
  { name: 'Sol', star: 'Sol', starColor: '#ffd27a', hops: 0 },
  { name: 'Vela Crossing', star: 'Vela Prime', starColor: '#ffb36b', hops: 1 },
  { name: 'Kestrel Reach', star: 'Kestrel', starColor: '#8fd0ff', hops: 2 },
  { name: 'Umbra Deep', star: 'Umbra', starColor: '#c9a7ff', hops: 2 },
  { name: 'Halo Verge', star: 'Halo', starColor: '#ffe9a8', hops: 3 },
];

export const PLANET_TYPES = {
  rocky: { color: '#b08968', dark: '#7d5f45', label: 'Rocky world' },
  desert: { color: '#e0a458', dark: '#a1763a', label: 'Desert world' },
  ice: { color: '#a8d8ea', dark: '#6fa8c0', label: 'Ice world' },
  jungle: { color: '#6fbf6a', dark: '#477d43', label: 'Jungle world' },
  volcanic: { color: '#d95f43', dark: '#8f3a28', label: 'Volcanic world' },
};

export const PLANET_NAMES = [
  'Astra', 'Boreas', 'Caldera', 'Dune', 'Erebus', 'Frostfall', 'Gaia Minor',
  'Helios', 'Io', 'Juno', 'Kappa', 'Lyra', 'Meridian', 'Nova', 'Onyx',
  'Pell', 'Quarry', 'Rhea', 'Solace', 'Tundra', 'Umbra', 'Vesta',
];
