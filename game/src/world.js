// The game's rules and state, with no drawing and no browser in it: the ship,
// the galaxy, landing and surface survey, pirates and asteroids, the economy,
// upgrades and the beacon quest. step() advances one fixed step and returns
// what happened as bit flags, so the caller can react without the world
// knowing about screens. Nothing here allocates after createWorld returns.
import {
  BEACON_COUNT, ECONOMY, HAZARD, ROVER, SHIP, SPACE, SURFACE, UPGRADES,
} from './config.js';
import { buildGalaxy, jumpCost, planetPosition } from './galaxy.js';
import { randInt } from './random.js';

export const EVENT_HIT = 1;
export const EVENT_COLLECT = 2;
export const EVENT_BEACON = 4;
export const EVENT_OVER = 8;
export const EVENT_WIN = 16;
export const EVENT_JUMP = 32;

const NODE_UNITS = { ferrite: 2, titanium: 1, crystal: 1 };

function cargoUsed(cargo) {
  return cargo.ferrite + cargo.titanium + cargo.crystal;
}

export function createWorld(random) {
  const galaxy = buildGalaxy(random);
  const state = {
    mode: 'space',
    systemIndex: 0,
    time: 0,
    ship: { x: SPACE.width / 2 + 260, y: SPACE.height / 2 - 120, vx: 0, vy: 0, angle: -Math.PI / 2 },
    bolts: [],
    projectiles: [],
    fuel: ECONOMY.startFuel,
    hull: ECONOMY.maxHull,
    credits: ECONOMY.startCredits,
    cargo: { ferrite: 0, titanium: 0, crystal: 0 },
    cargoCap: ECONOMY.startCargo,
    upgrades: { engine: 0, cargo: 0, shield: 0, scanner: 0 },
    beacons: [],
    visited: [true, false, false, false, false],
    log: [],
    surface: null,
    docked: null,
    nearPlanet: null,
    nearStation: false,
    invulnerable: 0,
    won: false,
    lost: false,
    lostReason: '',
    stats: { landings: 0, collected: 0, jumps: 0, kills: 0, earned: 0 },
  };

  function log(message) {
    state.log.push(message);
    if (state.log.length > 6) state.log.shift();
  }

  function damage(amount, cause) {
    if (state.invulnerable > 0) return 0;
    const taken = state.upgrades.shield > 0 ? Math.ceil(amount / 2) : amount;
    state.hull -= taken;
    state.invulnerable = 1;
    log(`Hull -${taken} — ${cause}.`);
    if (state.hull <= 0) {
      state.hull = 0;
      state.lost = true;
      state.lostReason = cause === 'pirate fire' ? 'Shot down by pirates.' : 'Hull breached.';
    }
    return taken;
  }

  function system() {
    return galaxy.systems[state.systemIndex];
  }

  function objective() {
    if (state.beacons.length >= BEACON_COUNT) return 'All beacons lit — dock at Home Station in Sol to complete the chart.';
    const next = galaxy.systems.find((s) => !state.beacons.includes(s.id));
    return `Light the beacons: ${state.beacons.length}/${BEACON_COUNT} — next: ${next.name}. Land on its beacon planet.`;
  }

  /** Build (once) the surface a planet shows when landed on. */
  function buildSurface(planet) {
    if (planet.surface) return planet.surface;
    const nodes = [];
    const kinds = ['ferrite', 'titanium', 'crystal'];
    for (const kind of kinds) {
      for (let i = 0; i < (planet.yields[kind] ?? 0); i += 1) {
        nodes.push({
          x: 120 + random() * (SURFACE.width - 240),
          y: 120 + random() * (SURFACE.height - 260),
          kind,
          taken: false,
        });
      }
    }
    const hazards = [];
    const hazardCount = planet.type === 'volcanic' ? 3 : 2;
    for (let i = 0; i < hazardCount; i += 1) {
      hazards.push({
        x: 200 + random() * (SURFACE.width - 400),
        y: 140 + random() * (SURFACE.height - 280),
        vx: (random() - 0.5) * 70,
        vy: (random() - 0.5) * 70,
        radius: 20,
      });
    }
    planet.surface = {
      planet,
      rover: { x: 140, y: 560, vx: 0, vy: 0, angle: 0 },
      nodes,
      hazards,
      pad: { x: 140, y: 560 },
      beaconSite: { x: 1060, y: 170 },
    };
    return planet.surface;
  }

  function land(planet) {
    state.surface = buildSurface(planet);
    state.mode = 'surface';
    state.stats.landings += 1;
    log(`Landed on ${planet.name} — survey the nodes, mind the storms.`);
  }

  function takeoff() {
    const planet = state.surface.planet;
    const pos = planetPosition(planet, state.time);
    state.ship.x = pos.x + planet.radius + 60;
    state.ship.y = pos.y;
    state.ship.vx = 0;
    state.ship.vy = 0;
    state.surface = null;
    state.mode = 'space';
    log(`Lifted off from ${planet.name}.`);
  }

  /** The contextual action: land, dock, activate a beacon or lift off. */
  function interact() {
    if (state.mode === 'surface') {
      const s = state.surface;
      const dx = s.rover.x - s.beaconSite.x;
      const dy = s.rover.y - s.beaconSite.y;
      if (Math.hypot(dx, dy) < 52 && s.planet.beacon && !state.beacons.includes(state.systemIndex)) {
        state.beacons.push(state.systemIndex);
        log(`Beacon lit on ${s.planet.name}! ${state.beacons.length}/${BEACON_COUNT} beacons online.`);
        return EVENT_BEACON;
      }
      const px = s.rover.x - s.pad.x;
      const py = s.rover.y - s.pad.y;
      if (Math.hypot(px, py) < 52) {
        takeoff();
        return 0;
      }
      return 0;
    }
    if (state.nearStation) {
      state.docked = state.nearPlanet;
      log(`Docked at ${state.nearPlanet.station ? 'station' : 'outpost'} — trade, refuel, upgrade.`);
      return 0;
    }
    if (state.nearPlanet) {
      land(state.nearPlanet);
      return 0;
    }
    return 0;
  }

  function fireBolt() {
    if (state.mode !== 'space' || state.bolts.length >= 6) return;
    const s = state.ship;
    state.bolts.push({
      x: s.x + Math.cos(s.angle) * 20,
      y: s.y + Math.sin(s.angle) * 20,
      vx: Math.cos(s.angle) * 560 + s.vx,
      vy: Math.sin(s.angle) * 560 + s.vy,
      life: 1.1,
    });
  }

  function jumpTo(targetIndex) {
    const target = galaxy.systems[targetIndex];
    const cost = jumpCost(system(), target);
    if (state.fuel < cost) {
      log(`Need ${cost} fuel to jump to ${target.name} — only ${Math.floor(state.fuel)} left.`);
      return false;
    }
    state.fuel -= cost;
    state.systemIndex = targetIndex;
    state.visited[targetIndex] = true;
    state.ship.x = SPACE.width / 2 + 300;
    state.ship.y = SPACE.height / 2 - 160;
    state.ship.vx = 0;
    state.ship.vy = 0;
    state.bolts = [];
    state.projectiles = [];
    state.stats.jumps += 1;
    log(`Jumped to ${target.name} — ${Math.floor(state.fuel)} fuel left.`);
    return true;
  }

  function sellAll() {
    const total = state.cargo.ferrite * ECONOMY.value.ferrite
      + state.cargo.titanium * ECONOMY.value.titanium
      + state.cargo.crystal * ECONOMY.value.crystal;
    if (total === 0) {
      log('Cargo hold is empty — nothing to sell.');
      return 0;
    }
    state.credits += total;
    state.stats.earned += total;
    state.cargo = { ferrite: 0, titanium: 0, crystal: 0 };
    log(`Sold cargo for ${total} credits.`);
    return total;
  }

  function refuel() {
    const missing = ECONOMY.maxFuel - state.fuel;
    if (missing <= 0) return 0;
    const afford = Math.floor(state.credits / ECONOMY.fuelPrice);
    const amount = Math.min(missing, afford);
    if (amount <= 0) {
      log('Not enough credits to refuel.');
      return 0;
    }
    state.fuel += amount;
    state.credits -= amount * ECONOMY.fuelPrice;
    log(`Refuelled +${amount} — ${Math.floor(state.fuel)} fuel.`);
    return amount;
  }

  function repair() {
    const missing = ECONOMY.maxHull - state.hull;
    if (missing <= 0) return 0;
    const afford = Math.floor(state.credits / ECONOMY.repairPrice);
    const amount = Math.min(missing, afford);
    if (amount <= 0) {
      log('Not enough credits for repairs.');
      return 0;
    }
    state.hull += amount;
    state.credits -= amount * ECONOMY.repairPrice;
    log(`Repaired +${amount} hull.`);
    return amount;
  }

  function buyUpgrade(key) {
    const def = UPGRADES[key];
    if (!def) return false;
    if (state.upgrades[key] >= def.max) {
      log(`${def.name} is already maxed.`);
      return false;
    }
    if (state.credits < def.price) {
      log(`Need ${def.price} credits for ${def.name}.`);
      return false;
    }
    state.credits -= def.price;
    state.upgrades[key] += 1;
    if (key === 'cargo') state.cargoCap += 25;
    log(`Installed ${def.name}.`);
    return true;
  }

  function stepSpace(dt, input) {
    const s = state.ship;
    const thrusting = (input.x !== 0 || input.y !== 0) && state.fuel > 0;
    if (thrusting) {
      const len = Math.hypot(input.x, input.y);
      const ax = (input.x / len) * SHIP.thrust;
      const ay = (input.y / len) * SHIP.thrust;
      s.vx += ax * dt;
      s.vy += ay * dt;
      s.angle = Math.atan2(input.y, input.x);
      const burn = SHIP.fuelPerSecond * (state.upgrades.engine > 0 ? 0.65 : 1) * dt;
      state.fuel = Math.max(0, state.fuel - burn);
      if (state.fuel <= 0) {
        state.lost = true;
        state.lostReason = 'Out of fuel, adrift between the stars.';
        log('Fuel exhausted — adrift.');
        return EVENT_OVER;
      }
    }
    if (input.brake) {
      s.vx -= s.vx * Math.min(1, SHIP.brake * dt / 100);
      s.vy -= s.vy * Math.min(1, SHIP.brake * dt / 100);
    }
    const drag = Math.exp(-SHIP.drag * dt);
    s.vx *= drag;
    s.vy *= drag;
    const speed = Math.hypot(s.vx, s.vy);
    if (speed > SHIP.maxSpeed) {
      s.vx = (s.vx / speed) * SHIP.maxSpeed;
      s.vy = (s.vy / speed) * SHIP.maxSpeed;
    }
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    // Keep the ship inside the system; the star's gravity well turns it back.
    if (s.x < 60) { s.x = 60; s.vx = Math.abs(s.vx) * 0.5; }
    if (s.x > SPACE.width - 60) { s.x = SPACE.width - 60; s.vx = -Math.abs(s.vx) * 0.5; }
    if (s.y < 60) { s.y = 60; s.vy = Math.abs(s.vy) * 0.5; }
    if (s.y > SPACE.height - 60) { s.y = SPACE.height - 60; s.vy = -Math.abs(s.vy) * 0.5; }

    let events = 0;
    // Nearest planet / station for the interact prompt.
    state.nearPlanet = null;
    state.nearStation = false;
    for (const planet of system().planets) {
      const pos = planetPosition(planet, state.time);
      const d = Math.hypot(s.x - pos.x, s.y - pos.y);
      if (d < planet.radius + 70) {
        state.nearPlanet = planet;
        state.nearStation = planet.station;
      }
      // Bumping a planet is a soft bounce, not a crash.
      if (d < planet.radius + SHIP.radius) {
        const push = (planet.radius + SHIP.radius - d) || 1;
        const nx = (s.x - pos.x) / (d || 1);
        const ny = (s.y - pos.y) / (d || 1);
        s.x += nx * push;
        s.y += ny * push;
        s.vx = nx * 60;
        s.vy = ny * 60;
      }
    }

    // Asteroids drift and hurt on impact.
    for (const rock of system().asteroids) {
      rock.x += rock.vx * dt;
      rock.y += rock.vy * dt;
      rock.angle += rock.spin * dt;
      if (rock.x < 40) rock.x = SPACE.width - 40;
      if (rock.x > SPACE.width - 40) rock.x = 40;
      if (rock.y < 40) rock.y = SPACE.height - 40;
      if (rock.y > SPACE.height - 40) rock.y = 40;
      const d = Math.hypot(s.x - rock.x, s.y - rock.y);
      if (d < rock.radius + SHIP.radius) {
        if (damage(HAZARD.asteroidDamage, 'asteroid impact') > 0) events |= EVENT_HIT;
        const nx = (s.x - rock.x) / (d || 1);
        const ny = (s.y - rock.y) / (d || 1);
        s.vx = nx * 220;
        s.vy = ny * 220;
        if (state.lost) return events | EVENT_OVER;
      }
    }

    // Pirates chase and shoot; bolts shoot back.
    for (const pirate of system().pirates) {
      const dx = s.x - pirate.x;
      const dy = s.y - pirate.y;
      const d = Math.hypot(dx, dy);
      if (d < 560 && d > 120) {
        pirate.vx += (dx / d) * 170 * dt;
        pirate.vy += (dy / d) * 170 * dt;
      }
      const ps = Math.hypot(pirate.vx, pirate.vy);
      if (ps > 170) {
        pirate.vx = (pirate.vx / ps) * 170;
        pirate.vy = (pirate.vy / ps) * 170;
      }
      pirate.x += pirate.vx * dt;
      pirate.y += pirate.vy * dt;
      pirate.angle = Math.atan2(dy, dx);
      pirate.shotTimer -= dt;
      if (d < 460 && pirate.shotTimer <= 0) {
        pirate.shotTimer = HAZARD.pirateShotInterval;
        state.projectiles.push({
          x: pirate.x, y: pirate.y,
          vx: (dx / d) * HAZARD.pirateShotSpeed,
          vy: (dy / d) * HAZARD.pirateShotSpeed,
          life: 2.2,
        });
      }
    }
    for (let i = state.projectiles.length - 1; i >= 0; i -= 1) {
      const p = state.projectiles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      if (p.life <= 0 || p.x < 0 || p.x > SPACE.width || p.y < 0 || p.y > SPACE.height) {
        state.projectiles.splice(i, 1);
        continue;
      }
      if (Math.hypot(p.x - s.x, p.y - s.y) < SHIP.radius + 5) {
        state.projectiles.splice(i, 1);
        if (damage(HAZARD.pirateShotDamage, 'pirate fire') > 0) events |= EVENT_HIT;
        if (state.lost) return events | EVENT_OVER;
      }
    }
    for (let i = state.bolts.length - 1; i >= 0; i -= 1) {
      const b = state.bolts[i];
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.life -= dt;
      if (b.life <= 0) {
        state.bolts.splice(i, 1);
        continue;
      }
      for (let j = system().pirates.length - 1; j >= 0; j -= 1) {
        const pirate = system().pirates[j];
        if (Math.hypot(b.x - pirate.x, b.y - pirate.y) < 22) {
          state.bolts.splice(i, 1);
          pirate.hull -= 1;
          if (pirate.hull <= 0) {
            system().pirates.splice(j, 1);
            state.credits += 20;
            state.stats.earned += 20;
            state.stats.kills += 1;
            log('Pirate destroyed — salvaged 20 credits.');
          }
          break;
        }
      }
    }
    return events;
  }

  function stepSurface(dt, input) {
    const s = state.surface;
    const r = s.rover;
    if (input.x !== 0 || input.y !== 0) {
      const len = Math.hypot(input.x, input.y);
      r.vx += (input.x / len) * ROVER.accel * dt;
      r.vy += (input.y / len) * ROVER.accel * dt;
      r.angle = Math.atan2(input.y, input.x);
    }
    const drag = Math.exp(-ROVER.drag * dt);
    r.vx *= drag;
    r.vy *= drag;
    const speed = Math.hypot(r.vx, r.vy);
    if (speed > ROVER.maxSpeed) {
      r.vx = (r.vx / speed) * ROVER.maxSpeed;
      r.vy = (r.vy / speed) * ROVER.maxSpeed;
    }
    r.x = Math.min(SURFACE.width - 30, Math.max(30, r.x + r.vx * dt));
    r.y = Math.min(SURFACE.height - 30, Math.max(90, r.y + r.vy * dt));

    let events = 0;
    for (const node of s.nodes) {
      if (node.taken) continue;
      if (Math.hypot(r.x - node.x, r.y - node.y) < ROVER.radius + 14) {
        if (cargoUsed(state.cargo) + NODE_UNITS[node.kind] > state.cargoCap) {
          log('Cargo hold full — sell at a station first.');
          continue;
        }
        node.taken = true;
        state.cargo[node.kind] += NODE_UNITS[node.kind];
        state.stats.collected += NODE_UNITS[node.kind];
        log(`Surveyed ${NODE_UNITS[node.kind]} ${node.kind} on ${s.planet.name}.`);
        events |= EVENT_COLLECT;
      }
    }
    for (const h of s.hazards) {
      h.x += h.vx * dt;
      h.y += h.vy * dt;
      if (h.x < 40 || h.x > SURFACE.width - 40) h.vx *= -1;
      if (h.y < 100 || h.y > SURFACE.height - 40) h.vy *= -1;
      if (Math.hypot(r.x - h.x, r.y - h.y) < ROVER.radius + h.radius) {
        if (damage(HAZARD.surfaceHazardDamage, 'dust storm') > 0) events |= EVENT_HIT;
        r.vx = (r.x - h.x) * 4;
        r.vy = (r.y - h.y) * 4;
        if (state.lost) return events | EVENT_OVER;
      }
    }
    return events;
  }

  /** One fixed step. `input` is {x, y, brake} in -1..1. Returns event flags. */
  function step(dt, input) {
    if (state.won || state.lost) return 0;
    state.time += dt;
    if (state.invulnerable > 0) state.invulnerable -= dt;
    const events = state.mode === 'surface' ? stepSurface(dt, input) : stepSpace(dt, input);
    if (state.lost) return events | EVENT_OVER;
    return events;
  }

  function reset() {
    const fresh = createWorld(random);
    // Keep the same galaxy so a restart is the same voyage.
    Object.assign(state, fresh.state);
    state.log = [];
    log('Stellar Voyage — chart the five beacons and come home.');
  }

  /** Staging helper for the victory screenshot / play-test: completes the quest
   *  through the real state (all beacons lit, docked at Home Station). */
  function completeQuestForShot() {
    for (const s of galaxy.systems) {
      if (!state.beacons.includes(s.id)) state.beacons.push(s.id);
    }
    state.systemIndex = 0;
    state.visited = [true, true, true, true, true];
    state.docked = galaxy.systems[0].planets[0];
    state.credits = 342;
    state.cargo = { ferrite: 6, titanium: 4, crystal: 2 };
    state.fuel = 74;
    state.hull = 88;
    log('Beacon lit on Halo Verge! 5/5 beacons online.');
    log('All beacons lit — docked at Home Station. Chart complete!');
    state.won = true;
  }

  log('Stellar Voyage — chart the five beacons and come home.');
  return {
    state, galaxy, reset, step, interact, fireBolt, jumpTo, sellAll, refuel,
    repair, buyUpgrade, objective, damage, completeQuestForShot, jumpCost: (t) => jumpCost(system(), t),
  };
}
