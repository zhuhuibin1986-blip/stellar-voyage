// The screenshot scenes behind ?shot=start|space|surface|map|win. Each one
// plays the real rules forward from a fresh world, steered by a simple
// autopilot (thrust toward the nearest planet, land, drive the rover over
// nodes, open the map), so the frame is what a real game looks like and the
// same seed always gives the same frame. The win scene completes the quest
// through the world's own quest-completion helper and docks at Home Station.
import { FIELD, STEP } from './config.js';
import { planetPosition } from './galaxy.js';
import {
  SCREEN_MAP, SCREEN_OVER, SCREEN_SPACE, SCREEN_SURFACE, SCREEN_TITLE, SCREEN_WIN,
} from './render.js';

const START_SECONDS = 6;
const SPACE_SECONDS = 24;
const SURFACE_SECONDS = 26;

/** Steer the ship toward a point, with a little braking as it closes in. */
function steerShip(state, tx, ty) {
  const s = state.ship;
  const dx = tx - s.x;
  const dy = ty - s.y;
  const d = Math.hypot(dx, dy);
  if (d < 30) return { x: 0, y: 0, brake: true };
  const wantVx = (dx / d) * 260;
  const wantVy = (dy / d) * 260;
  return {
    x: wantVx - s.vx > 40 ? 1 : wantVx - s.vx < -40 ? -1 : 0,
    y: wantVy - s.vy > 40 ? 1 : wantVy - s.vy < -40 ? -1 : 0,
    brake: false,
  };
}

/** Steer the rover toward a point. */
function steerRover(surface, tx, ty) {
  const r = surface.rover;
  const dx = tx - r.x;
  const dy = ty - r.y;
  const d = Math.hypot(dx, dy);
  if (d < 16) return { x: 0, y: 0, brake: false };
  return {
    x: dx > 24 ? 1 : dx < -24 ? -1 : 0,
    y: dy > 24 ? 1 : dy < -24 ? -1 : 0,
    brake: false,
  };
}

/**
 * Set `world` to the named scene and return the screen to draw over it and
 * the best score to show. Unknown names stage the title scene.
 */
export function stageShot(name, world) {
  const s = world.state;
  world.reset();
  if (name === 'win') {
    world.completeQuestForShot();
    return { screen: SCREEN_WIN, best: 342 };
  }
  if (name !== 'space' && name !== 'surface' && name !== 'map') {
    for (let i = 0; i < START_SECONDS / STEP; i += 1) world.step(STEP, { x: 0, y: 0, brake: false });
    return { screen: SCREEN_TITLE, best: 0 };
  }
  // Fly to a planet of the home system and land on it. The surface and map
  // scenes use the beacon planet, so the beacon site shows in frame.
  const planet = name === 'surface'
    ? world.galaxy.systems[0].planets[world.galaxy.systems[0].planets.length - 1]
    : world.galaxy.systems[0].planets[1];
  for (let i = 0; i < SPACE_SECONDS / STEP; i += 1) {
    const pos = planetPosition(planet, s.time);
    const input = steerShip(s, pos.x, pos.y);
    world.step(STEP, input);
    if (s.mode === 'surface') break;
    const d = Math.hypot(s.ship.x - pos.x, s.ship.y - pos.y);
    if (d < planet.radius + 60) {
      world.interact();
      break;
    }
  }
  if (name === 'space') {
    // Back in space, mid-flight toward the planet, HUD full of life.
    if (s.mode === 'surface') {
      // Already landed: take off again and fly a little so the shot is space.
      world.interact();
    }
    for (let i = 0; i < 3 / STEP; i += 1) {
      const pos = planetPosition(planet, s.time);
      world.step(STEP, steerShip(s, pos.x, pos.y));
    }
    return { screen: SCREEN_SPACE, best: 0 };
  }
  // Surface or map: stay landed, drive the rover over the nearest nodes.
  if (s.mode !== 'surface') {
    // Autopilot missed the landing window: nudge the ship alongside the
    // planet (staging only) and land for real through interact().
    const pos = planetPosition(planet, s.time);
    s.ship.x = pos.x + planet.radius + 50;
    s.ship.y = pos.y;
    s.ship.vx = 0;
    s.ship.vy = 0;
    world.step(STEP, { x: 0, y: 0, brake: false });
    world.interact();
  }
  const surf = s.surface;
  // Survey a few nodes, then drive toward the beacon site so the shot shows
  // the rover, the beacon and nodes still waiting to be surveyed.
  const collectUntil = name === 'surface' ? 11 : 26;
  let elapsed = 0;
  for (let i = 0; i < SURFACE_SECONDS / STEP; i += 1) {
    elapsed += STEP;
    if (elapsed < collectUntil) {
      const next = surf.nodes.find((n) => !n.taken);
      if (!next) break;
      world.step(STEP, steerRover(surf, next.x, next.y));
    } else {
      world.step(STEP, steerRover(surf, surf.beaconSite.x, surf.beaconSite.y));
      if (Math.hypot(surf.rover.x - surf.beaconSite.x, surf.rover.y - surf.beaconSite.y) < 120) break;
    }
  }
  if (name === 'surface') return { screen: SCREEN_SURFACE, best: 0 };
  // Map: lift off, then open the star map with two systems charted.
  if (s.mode === 'surface') {
    surf.rover.x = surf.pad.x;
    surf.rover.y = surf.pad.y;
    world.interact();
  }
  world.state.visited[1] = true;
  return { screen: SCREEN_MAP, best: 0, selected: 1 };
}
