// Boot and the one loop: input is read every frame, the world advances in
// fixed 1/60 s steps (several in a slow frame, none in a fast one), and the
// renderer paints what is there. The game moves between screens: title,
// space, surface, star map, station shop, paused, victory and game over.
//
// ?seed=N fixes the galaxy. ?shot=start|space|surface|map|win (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot. window.__voyage exposes the world for
// play-testing (read-only state plus the actions the buttons call).
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_BEACON, EVENT_OVER, EVENT_WIN } from './world.js';
import { ACTION_CONFIRM, ACTION_FIRE, ACTION_INTERACT, ACTION_MAP, ACTION_PAUSE, createInput } from './input.js';
import {
  SCREEN_MAP, SCREEN_OVER, SCREEN_PAUSED, SCREEN_SHOP, SCREEN_SPACE,
  SCREEN_SURFACE, SCREEN_TITLE, SCREEN_WIN, createRenderer,
} from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall is dropped. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best then lasts this visit.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world, scene.screen, scene.best, { selected: scene.selected ?? world.state.systemIndex });
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let selected = 0;
  let accumulator = 0;
  let last = performance.now();

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    selected = 0;
    screen = SCREEN_SPACE;
    announce('Playing. Chart the five beacons and come home.');
  }

  function endGame(won) {
    screen = won ? SCREEN_WIN : SCREEN_OVER;
    if (world.state.stats.earned > best) {
      best = world.state.stats.earned;
      saveBest(best);
    }
    announce(won ? 'Chart complete! You won.' : `Voyage lost. ${world.state.lostReason}`);
  }

  /** Dispatch one clicked button by its id. */
  function clickButton(id) {
    if (id === 'start' && screen === SCREEN_TITLE) startGame();
    else if (id === 'restart' && (screen === SCREEN_WIN || screen === SCREEN_OVER)) startGame();
    else if (id === 'map' && (screen === SCREEN_SPACE || screen === SCREEN_SURFACE)) {
      selected = world.state.systemIndex;
      screen = SCREEN_MAP;
    } else if (id === 'close-map' && screen === SCREEN_MAP) {
      screen = world.state.mode === 'surface' ? SCREEN_SURFACE : SCREEN_SPACE;
    } else if (id === 'jump' && screen === SCREEN_MAP) {
      if (world.jumpTo(selected)) screen = SCREEN_SPACE;
    } else if (id.startsWith('map-') && screen === SCREEN_MAP) {
      selected = Number.parseInt(id.slice(4), 10);
    } else if (id === 'land' && screen === SCREEN_SPACE) {
      world.interact();
      if (world.state.mode === 'surface') screen = SCREEN_SURFACE;
    } else if (id === 'dock' && screen === SCREEN_SPACE) {
      world.interact();
      if (maybeWin()) return;
      if (world.state.docked) screen = SCREEN_SHOP;
    } else if (id === 'undock' && screen === SCREEN_SHOP) {
      world.state.docked = null;
      screen = SCREEN_SPACE;
    } else if (id === 'sell' && screen === SCREEN_SHOP) world.sellAll();
    else if (id === 'refuel' && screen === SCREEN_SHOP) world.refuel();
    else if (id === 'repair' && screen === SCREEN_SHOP) world.repair();
    else if (id.startsWith('buy-') && screen === SCREEN_SHOP) world.buyUpgrade(id.slice(4));
    else if (id === 'beacon' && screen === SCREEN_SURFACE) world.interact();
    else if (id === 'takeoff' && screen === SCREEN_SURFACE) {
      world.interact();
      if (world.state.mode === 'space') screen = SCREEN_SPACE;
    }
  }

  /** Docking at Home Station with every beacon lit wins the voyage. */
  function maybeWin() {
    const s = world.state;
    if (s.docked && s.beacons.length >= 5 && s.systemIndex === 0 && s.docked.station) {
      s.docked = null;
      s.won = true;
      endGame(true);
      return true;
    }
    return false;
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_CONFIRM) {
      if (screen === SCREEN_TITLE || screen === SCREEN_WIN || screen === SCREEN_OVER) startGame();
      else if (screen === SCREEN_PAUSED) screen = world.state.mode === 'surface' ? SCREEN_SURFACE : SCREEN_SPACE;
    }
    if (actions & ACTION_MAP) {
      if (screen === SCREEN_SPACE || screen === SCREEN_SURFACE) {
        selected = world.state.systemIndex;
        screen = SCREEN_MAP;
      } else if (screen === SCREEN_MAP) {
        screen = world.state.mode === 'surface' ? SCREEN_SURFACE : SCREEN_SPACE;
      }
    }
    if (actions & ACTION_PAUSE) {
      if (screen === SCREEN_SPACE || screen === SCREEN_SURFACE) screen = SCREEN_PAUSED;
      else if (screen === SCREEN_PAUSED) screen = world.state.mode === 'surface' ? SCREEN_SURFACE : SCREEN_SPACE;
    }
    if (actions & ACTION_INTERACT) {
      if (screen === SCREEN_SPACE) {
        world.interact();
        if (maybeWin()) return;
        if (world.state.mode === 'surface') screen = SCREEN_SURFACE;
        else if (world.state.docked) screen = SCREEN_SHOP;
      } else if (screen === SCREEN_SURFACE) {
        world.interact();
        if (world.state.mode === 'space') screen = SCREEN_SPACE;
      } else if (screen === SCREEN_SHOP) {
        world.state.docked = null;
        screen = SCREEN_SPACE;
      }
    }
    if (actions & ACTION_FIRE && screen === SCREEN_SPACE) world.fireBolt();
    for (const click of input.takeClicks()) {
      // Later-drawn buttons sit on top (map/shop overlays over the space
      // view), so check them first.
      for (let i = renderer.clickables.length - 1; i >= 0; i -= 1) {
        const b = renderer.clickables[i];
        if (click.x >= b.x && click.x <= b.x + b.w && click.y >= b.y && click.y <= b.y + b.h) {
          clickButton(b.id);
          break;
        }
      }
    }
  }

  function step() {
    const events = world.step(STEP, input.direction());
    if (events & EVENT_WIN) endGame(true);
    else if (events & EVENT_OVER) endGame(false);
    else if (events & EVENT_BEACON) {
      if (world.state.beacons.length >= 5) announce('All beacons lit — return to Home Station in Sol.');
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_SPACE || screen === SCREEN_SURFACE) {
      while (accumulator >= STEP && (screen === SCREEN_SPACE || screen === SCREEN_SURFACE)) {
        step();
        accumulator -= STEP;
      }
    } else if (screen === SCREEN_TITLE) {
      // The title's starfield shimmers: advance the clock without playing.
      while (accumulator >= STEP) {
        world.state.time += STEP;
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world, screen, best, { selected });
  }

  // Leaving the tab pauses a running game rather than letting pirates shoot unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && (screen === SCREEN_SPACE || screen === SCREEN_SURFACE)) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  // Play-test handle: the live state and the same actions the buttons call.
  window.__voyage = {
    state: world.state,
    galaxy: world.galaxy,
    screen: () => screen,
    selected: () => selected,
    start: startGame,
    interact: () => world.interact(),
    jumpTo: (i) => world.jumpTo(i),
    sellAll: () => world.sellAll(),
    refuel: () => world.refuel(),
    repair: () => world.repair(),
    buyUpgrade: (k) => world.buyUpgrade(k),
    fireBolt: () => world.fireBolt(),
    completeQuest: () => world.completeQuestForShot(),
    objective: () => world.objective(),
    clickables: () => renderer.clickables.slice(),
  };

  announce('Stellar Voyage. Press Enter or click Launch to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
