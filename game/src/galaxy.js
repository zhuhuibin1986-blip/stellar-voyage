// The galaxy: five star systems built deterministically from one seed.
// Each system has a star at its centre, 2-4 planets on slow orbits, asteroid
// fields, and (in the rougher systems) pirate drones. One planet per system
// carries the system's beacon; Sol also carries Home Station, the only place
// to buy upgrades, refuel and sell cargo at the start.
import { PLANET_NAMES, PLANET_TYPES, SPACE, SYSTEM_DEFS } from './config.js';
import { randInt, randPick } from './random.js';

const TYPE_KEYS = Object.keys(PLANET_TYPES);

/** Where a planet sits right now, from its orbit. */
export function planetPosition(planet, time) {
  const angle = planet.angle + planet.orbitSpeed * time;
  return {
    x: SPACE.width / 2 + Math.cos(angle) * planet.orbitRadius,
    y: SPACE.height / 2 + Math.sin(angle) * planet.orbitRadius * 0.72,
  };
}

/** Richness 1-3: how much a planet's surface nodes are worth. */
function richnessFor(random, type) {
  const base = type === 'volcanic' || type === 'ice' ? 2 : 1;
  return Math.min(3, base + (random() < 0.35 ? 1 : 0));
}

export function buildGalaxy(seed) {
  const random = seed;
  const usedNames = new Set();
  const systems = SYSTEM_DEFS.map((def, systemIndex) => {
    const planetCount = systemIndex === 0 ? 3 : randInt(random, 2, 4);
    const planets = [];
    for (let p = 0; p < planetCount; p += 1) {
      let name = randPick(random, PLANET_NAMES);
      while (usedNames.has(name)) name = randPick(random, PLANET_NAMES);
      usedNames.add(name);
      const type = randPick(random, TYPE_KEYS);
      const rich = richnessFor(random, type);
      planets.push({
        id: `s${systemIndex}p${p}`,
        name,
        type,
        orbitRadius: 300 + p * 210 + randInt(random, 0, 60),
        orbitSpeed: (0.02 + random() * 0.03) * (random() < 0.5 ? 1 : -1),
        angle: random() * Math.PI * 2,
        radius: 34 + randInt(random, 0, 22),
        richness: rich,
        beacon: false,
        station: false,
        // Surface yields: how many nodes of each resource the planet holds.
        yields: {
          ferrite: 3 + randInt(random, 0, 3) + rich,
          titanium: 1 + randInt(random, 0, 2) + (rich >= 2 ? 1 : 0),
          crystal: rich >= 2 ? 1 + randInt(random, 0, 2) : (random() < 0.4 ? 1 : 0),
        },
      });
    }
    // One beacon planet per system: the farthest planet out.
    planets[planets.length - 1].beacon = true;
    const system = {
      id: systemIndex,
      name: def.name,
      star: def.star,
      starColor: def.starColor,
      hops: def.hops,
      planets,
      // Map position for the star map (fixed layout, readable at a glance).
      mapX: [150, 430, 700, 950, 1130][systemIndex],
      mapY: [360, 210, 420, 180, 330][systemIndex],
      asteroids: [],
      pirates: [],
    };
    // Asteroid fields: more, faster rocks the further from Sol.
    const rockCount = 4 + systemIndex * 3;
    for (let i = 0; i < rockCount; i += 1) {
      system.asteroids.push({
        x: 250 + random() * (SPACE.width - 500),
        y: 200 + random() * (SPACE.height - 400),
        vx: (random() - 0.5) * 36,
        vy: (random() - 0.5) * 36,
        radius: 10 + random() * 16,
        spin: (random() - 0.5) * 1.2,
        angle: random() * Math.PI * 2,
      });
    }
    // Pirates haunt the two roughest systems.
    if (systemIndex >= 2) {
      const count = systemIndex === 4 ? 3 : 2;
      for (let i = 0; i < count; i += 1) {
        system.pirates.push({
          x: 400 + random() * (SPACE.width - 800),
          y: 300 + random() * (SPACE.height - 600),
          vx: 0,
          vy: 0,
          angle: 0,
          shotTimer: 1 + random(),
          hull: 2,
        });
      }
    }
    return system;
  });

  // Home Station orbits Sol's first planet; Kestrel Reach has a small outpost.
  systems[0].planets[0].station = true;
  systems[2].planets[0].station = true;
  return { systems, seed };
}

/** Fuel cost of a jump, in units: base + per hop of galaxy distance. */
export function jumpCost(from, to) {
  const hops = Math.abs(from.hops - to.hops) + (from.id === to.id ? 0 : 1);
  return 10 + 5 * Math.max(1, hops);
}
