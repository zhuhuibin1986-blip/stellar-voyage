// Drawing only: the world's state and the current screen in, pixels out. The
// 1280x720 playfield is scaled to fit the window and centred, the margin
// filled with the backdrop colour. Canvas shapes and text only, system fonts,
// no images. Clickable buttons register themselves in `clickables` (logical
// coordinates) so the boot code can dispatch pointer clicks to them.
import { ECONOMY, FIELD, PALETTE, FONT, PLANET_TYPES, SPACE, SURFACE, UPGRADES } from './config.js';
import { planetPosition } from './galaxy.js';
import { createRandom } from './random.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_SPACE = 'space';
export const SCREEN_SURFACE = 'surface';
export const SCREEN_MAP = 'map';
export const SCREEN_SHOP = 'shop';
export const SCREEN_WIN = 'win';
export const SCREEN_OVER = 'over';
export const SCREEN_PAUSED = 'paused';

const BAR = { w: 150, h: 12 };

function hashSeed(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const clickables = [];
  const starfields = new Map();
  const terrains = new Map();
  const fonts = new Map();

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  function font(size, weight) {
    const key = `${weight || ''}${size}`;
    if (!fonts.has(key)) fonts.set(key, `${weight ? `${weight} ` : ''}${size}px ${FONT}`);
    return fonts.get(key);
  }

  function text(value, x, y, size, color, align, weight) {
    context.font = font(size, weight);
    context.fillStyle = color;
    context.textAlign = align || 'left';
    context.textBaseline = 'alphabetic';
    context.fillText(value, x, y);
  }

  function button(id, x, y, w, h, label, enabled) {
    if (enabled !== false) clickables.push({ id, x, y, w, h });
    context.fillStyle = enabled === false ? '#2a3040' : '#1d2b4a';
    context.strokeStyle = enabled === false ? '#3a4358' : PALETTE.cyan;
    context.lineWidth = 1.5;
    context.beginPath();
    context.roundRect(x, y, w, h, 8);
    context.fill();
    context.stroke();
    text(label, x + w / 2, y + h / 2 + 7, 20, enabled === false ? PALETTE.dim : PALETTE.text, 'center', '600');
  }

  function starfield(systemId) {
    if (!starfields.has(systemId)) {
      const rnd = createRandom(systemId * 7919 + 13);
      const stars = [];
      for (let i = 0; i < 170; i += 1) {
        stars.push({ x: rnd() * SPACE.width, y: rnd() * SPACE.height, r: 0.6 + rnd() * 1.7, tw: rnd() * Math.PI * 2 });
      }
      starfields.set(systemId, stars);
    }
    return starfields.get(systemId);
  }

  function terrain(planetId) {
    if (!terrains.has(planetId)) {
      const rnd = createRandom(hashSeed(planetId));
      const dots = [];
      for (let i = 0; i < 130; i += 1) {
        dots.push({ x: rnd() * SURFACE.width, y: 90 + rnd() * (SURFACE.height - 130), r: 1 + rnd() * 3 });
      }
      const patches = [];
      for (let i = 0; i < 7; i += 1) {
        patches.push({
          x: rnd() * SURFACE.width, y: 120 + rnd() * (SURFACE.height - 200),
          rx: 90 + rnd() * 160, ry: 40 + rnd() * 70, light: rnd() < 0.5,
        });
      }
      const craters = [];
      for (let i = 0; i < 8; i += 1) {
        craters.push({ x: 80 + rnd() * (SURFACE.width - 160), y: 130 + rnd() * (SURFACE.height - 220), r: 12 + rnd() * 26 });
      }
      terrains.set(planetId, { dots, patches, craters });
    }
    return terrains.get(planetId);
  }

  function bar(x, y, w, h, fraction, color, label) {
    context.fillStyle = '#1a2133';
    context.fillRect(x, y, w, h);
    context.fillStyle = color;
    context.fillRect(x, y, Math.max(0, Math.min(1, fraction)) * w, h);
    context.strokeStyle = '#3a4358';
    context.lineWidth = 1;
    context.strokeRect(x, y, w, h);
    if (label) text(label, x + w + 8, y + h - 1, 14, PALETTE.muted, 'left');
  }

  function drawHud(world, ui) {
    const s = world.state;
    context.fillStyle = PALETTE.hudBg;
    context.fillRect(0, 0, FIELD.width, 64);
    // Fuel + hull.
    text('FUEL', 16, 26, 13, PALETTE.muted, 'left', '600');
    bar(60, 14, BAR.w, BAR.h, s.fuel / ECONOMY.maxFuel, s.fuel < 25 ? PALETTE.red : PALETTE.orange, `${Math.floor(s.fuel)}`);
    text('HULL', 16, 48, 13, PALETTE.muted, 'left', '600');
    bar(60, 36, BAR.w, BAR.h, s.hull / ECONOMY.maxHull, s.hull < 30 ? PALETTE.red : PALETTE.green, `${Math.floor(s.hull)}`);
    // Credits + cargo.
    text(`◈ ${s.credits} cr`, 250, 30, 20, PALETTE.gold, 'left', '600');
    const used = s.cargo.ferrite + s.cargo.titanium + s.cargo.crystal;
    text(`CARGO ${used}/${s.cargoCap}`, 250, 52, 14, PALETTE.muted, 'left');
    text(`⬢ ${s.cargo.ferrite}`, 420, 30, 18, PALETTE.ferrite, 'left', '600');
    text(`⬢ ${s.cargo.titanium}`, 500, 30, 18, PALETTE.titanium, 'left', '600');
    text(`⬢ ${s.cargo.crystal}`, 580, 30, 18, PALETTE.crystal, 'left', '600');
    text('Ferrite  Titanium  Crystal', 420, 52, 12, PALETTE.dim, 'left');
    // Beacons + objective.
    text(`◆ Beacons ${s.beacons.length}/5`, 700, 30, 18, PALETTE.beacon, 'left', '600');
    text(world.objective(), 700, 52, 13, PALETTE.muted, 'left');
    button('map', 1150, 12, 114, 40, '★ MAP [M]', true);
  }

  function drawLog(world) {
    const s = world.state;
    context.fillStyle = PALETTE.hudBg;
    const lines = s.log.slice(-4);
    const h = 18 + lines.length * 20;
    context.fillRect(12, FIELD.height - h - 12, 560, h);
    lines.forEach((line, i) => {
      text(line, 24, FIELD.height - h + 12 + (i + 1) * 20 - 4, 15, i === lines.length - 1 ? PALETTE.text : PALETTE.muted, 'left');
    });
  }

  function drawMinimap(world) {
    const s = world.state;
    const sys = world.galaxy.systems[s.systemIndex];
    const mw = 200;
    const mh = 138;
    const mx = FIELD.width - mw - 12;
    const my = FIELD.height - mh - 12;
    context.fillStyle = PALETTE.hudBg;
    context.fillRect(mx, my, mw, mh);
    context.strokeStyle = PALETTE.panelEdge;
    context.strokeRect(mx, my, mw, mh);
    text(sys.name, mx + 8, my + 16, 12, PALETTE.muted, 'left', '600');
    const sx = mw / SPACE.width;
    const sy = mh / SPACE.height;
    context.fillStyle = PALETTE.star;
    context.beginPath();
    context.arc(mx + (SPACE.width / 2) * sx, my + (SPACE.height / 2) * sy, 4, 0, Math.PI * 2);
    context.fill();
    for (const planet of sys.planets) {
      const pos = planetPosition(planet, s.time);
      context.fillStyle = PLANET_TYPES[planet.type].color;
      context.beginPath();
      context.arc(mx + pos.x * sx, my + pos.y * sy, planet.beacon ? 5 : 3.5, 0, Math.PI * 2);
      context.fill();
      if (planet.beacon && !s.beacons.includes(sys.id)) {
        context.strokeStyle = PALETTE.beacon;
        context.beginPath();
        context.arc(mx + pos.x * sx, my + pos.y * sy, 8, 0, Math.PI * 2);
        context.stroke();
      }
    }
    context.fillStyle = PALETTE.cyan;
    context.beginPath();
    context.arc(mx + s.ship.x * sx, my + s.ship.y * sy, 4, 0, Math.PI * 2);
    context.fill();
  }

  function drawSpace(world) {
    const s = world.state;
    const sys = world.galaxy.systems[s.systemIndex];
    // Camera follows the ship, clamped to the system.
    const camX = Math.max(0, Math.min(SPACE.width - FIELD.width, s.ship.x - FIELD.width / 2));
    const camY = Math.max(0, Math.min(SPACE.height - FIELD.height, s.ship.y - FIELD.height / 2));
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    context.fillStyle = PALETTE.deepSpace;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    context.save();
    context.beginPath();
    context.rect(0, 0, FIELD.width, FIELD.height);
    context.clip();
    context.translate(-camX, -camY);
    // Stars.
    for (const star of starfield(sys.id)) {
      const twinkle = 0.5 + 0.5 * Math.sin(s.time * 2 + star.tw);
      context.fillStyle = `rgba(238, 241, 245, ${0.35 + 0.45 * twinkle})`;
      context.beginPath();
      context.arc(star.x, star.y, star.r, 0, Math.PI * 2);
      context.fill();
    }
    // The star.
    const cx = SPACE.width / 2;
    const cy = SPACE.height / 2;
    const glow = context.createRadialGradient(cx, cy, 10, cx, cy, 150);
    glow.addColorStop(0, sys.starColor);
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    context.fillStyle = glow;
    context.beginPath();
    context.arc(cx, cy, 150, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = sys.starColor;
    context.beginPath();
    context.arc(cx, cy, 46, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#05070f';
    text(sys.star, cx, cy + 5, 15, '#05070f', 'center', '700');
    // Planets.
    for (const planet of sys.planets) {
      const pos = planetPosition(planet, s.time);
      const type = PLANET_TYPES[planet.type];
      const g = context.createRadialGradient(pos.x - 10, pos.y - 12, 4, pos.x, pos.y, planet.radius);
      g.addColorStop(0, type.color);
      g.addColorStop(1, type.dark);
      context.fillStyle = g;
      context.beginPath();
      context.arc(pos.x, pos.y, planet.radius, 0, Math.PI * 2);
      context.fill();
      // Craters give the planet a face of its own.
      context.fillStyle = 'rgba(0,0,0,0.22)';
      const craterSeed = hashSeed(planet.id);
      for (let i = 0; i < 3; i += 1) {
        const cx = pos.x - planet.radius * 0.4 + ((craterSeed >> (i * 5)) % 10) * planet.radius * 0.07;
        const cy = pos.y - planet.radius * 0.3 + ((craterSeed >> (i * 3 + 2)) % 10) * planet.radius * 0.07;
        context.beginPath();
        context.arc(cx, cy, planet.radius * 0.16, 0, Math.PI * 2);
        context.fill();
      }
      text(planet.name, pos.x, pos.y - planet.radius - 8, 16, PALETTE.text, 'center', '600');
      if (planet.beacon && !s.beacons.includes(sys.id)) {
        text('◆ BEACON', pos.x, pos.y + planet.radius + 20, 13, PALETTE.beacon, 'center', '700');
      }
      if (planet.station) text('⬢ STATION', pos.x, pos.y + planet.radius + 20, 13, PALETTE.cyan, 'center', '700');
    }
    // Asteroids.
    for (const rock of sys.asteroids) {
      context.save();
      context.translate(rock.x, rock.y);
      context.rotate(rock.angle);
      context.fillStyle = '#8a7a66';
      context.beginPath();
      for (let i = 0; i < 7; i += 1) {
        const a = (i / 7) * Math.PI * 2;
        const r = rock.radius * (0.8 + 0.25 * Math.sin(i * 2.7));
        if (i === 0) context.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        else context.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      context.closePath();
      context.fill();
      context.restore();
    }
    // Pirates.
    for (const pirate of sys.pirates) {
      context.save();
      context.translate(pirate.x, pirate.y);
      context.rotate(pirate.angle);
      context.fillStyle = PALETTE.red;
      context.beginPath();
      context.moveTo(16, 0);
      context.lineTo(-12, -10);
      context.lineTo(-6, 0);
      context.lineTo(-12, 10);
      context.closePath();
      context.fill();
      context.restore();
      text('PIRATE', pirate.x, pirate.y - 22, 11, PALETTE.red, 'center', '700');
    }
    // Projectiles + bolts.
    for (const p of s.projectiles) {
      context.fillStyle = PALETTE.red;
      context.beginPath();
      context.arc(p.x, p.y, 4, 0, Math.PI * 2);
      context.fill();
    }
    for (const b of s.bolts) {
      context.fillStyle = PALETTE.cyan;
      context.beginPath();
      context.arc(b.x, b.y, 4, 0, Math.PI * 2);
      context.fill();
    }
    // The ship: a silhouette you know — swept delta with twin engines.
    context.save();
    context.translate(s.ship.x, s.ship.y);
    context.rotate(s.ship.angle + Math.PI / 2);
    if (s.invulnerable > 0 && Math.floor(s.invulnerable * 10) % 2 === 0) context.globalAlpha = 0.35;
    context.fillStyle = PALETTE.cyan;
    context.beginPath();
    context.moveTo(0, -18);
    context.lineTo(12, 12);
    context.lineTo(4, 8);
    context.lineTo(-4, 8);
    context.lineTo(-12, 12);
    context.closePath();
    context.fill();
    context.fillStyle = '#0a0f22';
    context.beginPath();
    context.arc(0, -4, 4, 0, Math.PI * 2);
    context.fill();
    context.restore();
    context.restore();

    // HUD on top (screen space).
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawHud(world);
    drawLog(world);
    drawMinimap(world);
    // Contextual action button.
    if (s.nearPlanet) {
      const label = s.nearStation ? `DOCK — ${s.nearPlanet.name} Station [E]` : `LAND ON ${s.nearPlanet.name} [E]`;
      button(s.nearStation ? 'dock' : 'land', FIELD.width / 2 - 170, FIELD.height - 84, 340, 44, label, true);
    }
    text('WASD / arrows: thrust · SPACE: fire · E: interact · M: star map · P: pause', FIELD.width - 16, FIELD.height - 8, 13, '#aab3c5', 'right');
  }

  function drawSurface(world) {
    const s = world.state;
    const surf = s.surface;
    const planet = surf.planet;
    const type = PLANET_TYPES[planet.type];
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    // Terrain: gradient ground + speckles + distant ridge.
    const g = context.createLinearGradient(0, 80, 0, FIELD.height);
    g.addColorStop(0, type.dark);
    g.addColorStop(1, type.color);
    context.fillStyle = g;
    context.fillRect(0, 80, FIELD.width, FIELD.height - 80);
    context.fillStyle = '#05070f';
    context.fillRect(0, 0, FIELD.width, 80);
    context.fillStyle = type.dark;
    context.beginPath();
    context.moveTo(0, 110);
    for (let x = 0; x <= FIELD.width; x += 80) context.lineTo(x, 96 + 18 * Math.sin(x / 170 + hashSeed(planet.id) % 7));
    context.lineTo(FIELD.width, 80);
    context.lineTo(0, 80);
    context.closePath();
    context.fill();
    for (const patch of terrain(planet.id).patches) {
      context.fillStyle = patch.light ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.07)';
      context.beginPath();
      context.ellipse(patch.x, patch.y, patch.rx, patch.ry, 0, 0, Math.PI * 2);
      context.fill();
    }
    for (const crater of terrain(planet.id).craters) {
      context.fillStyle = 'rgba(0,0,0,0.16)';
      context.beginPath();
      context.arc(crater.x, crater.y, crater.r, 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = 'rgba(255,255,255,0.10)';
      context.lineWidth = 2;
      context.beginPath();
      context.arc(crater.x, crater.y, crater.r, Math.PI, Math.PI * 1.7);
      context.stroke();
    }
    for (const dot of terrain(planet.id).dots) {
      context.fillStyle = 'rgba(0,0,0,0.18)';
      context.beginPath();
      context.arc(dot.x, dot.y, dot.r, 0, Math.PI * 2);
      context.fill();
    }
    // Landing pad.
    context.strokeStyle = PALETTE.cyan;
    context.lineWidth = 3;
    context.beginPath();
    context.arc(surf.pad.x, surf.pad.y, 34, 0, Math.PI * 2);
    context.stroke();
    text('LANDING PAD', surf.pad.x, surf.pad.y - 46, 12, PALETTE.cyan, 'center', '700');
    // Beacon site.
    if (planet.beacon) {
      const lit = s.beacons.includes(s.systemIndex);
      context.fillStyle = lit ? PALETTE.green : PALETTE.beacon;
      context.beginPath();
      context.arc(surf.beaconSite.x, surf.beaconSite.y, 10, 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = lit ? PALETTE.green : PALETTE.beacon;
      context.lineWidth = 2;
      context.beginPath();
      context.arc(surf.beaconSite.x, surf.beaconSite.y, 18 + 4 * Math.sin(s.time * 3), 0, Math.PI * 2);
      context.stroke();
      text(lit ? '◆ BEACON LIT' : '◆ BEACON — press E nearby', surf.beaconSite.x, surf.beaconSite.y - 30, 13, lit ? PALETTE.green : PALETTE.beacon, 'center', '700');
    }
    // Resource nodes.
    for (const node of surf.nodes) {
      if (node.taken) continue;
      const color = node.kind === 'ferrite' ? PALETTE.ferrite : node.kind === 'titanium' ? PALETTE.titanium : PALETTE.crystal;
      context.fillStyle = color;
      context.beginPath();
      context.moveTo(node.x, node.y - 13);
      context.lineTo(node.x + 10, node.y + 6);
      context.lineTo(node.x - 10, node.y + 6);
      context.closePath();
      context.fill();
      context.fillStyle = 'rgba(255,255,255,0.65)';
      context.beginPath();
      context.moveTo(node.x, node.y - 13);
      context.lineTo(node.x + 4, node.y + 2);
      context.lineTo(node.x - 4, node.y + 2);
      context.closePath();
      context.fill();
    }
    // Dust-storm hazards.
    for (const h of surf.hazards) {
      context.strokeStyle = 'rgba(229, 83, 75, 0.85)';
      context.lineWidth = 3;
      context.beginPath();
      context.arc(h.x, h.y, h.radius, s.time * 2, s.time * 2 + Math.PI * 1.4);
      context.stroke();
      context.beginPath();
      context.arc(h.x, h.y, h.radius * 0.6, s.time * 2 + Math.PI, s.time * 2 + Math.PI * 2.2);
      context.stroke();
      text('STORM', h.x, h.y - h.radius - 6, 11, PALETTE.red, 'center', '700');
    }
    // The rover.
    const r = surf.rover;
    context.save();
    context.translate(r.x, r.y);
    context.rotate(r.angle);
    context.fillStyle = '#e8b23a';
    context.fillRect(-14, -10, 28, 20);
    context.fillStyle = '#3a2f16';
    context.fillRect(-16, -13, 8, 26);
    context.fillRect(8, -13, 8, 26);
    context.fillStyle = PALETTE.cyan;
    context.fillRect(2, -4, 10, 8);
    context.restore();
    // Surface HUD.
    drawHud(world);
    const remaining = surf.nodes.filter((n) => !n.taken).length;
    text(`${planet.name} — ${type.label} · nodes left: ${remaining}`, 16, 96, 16, PALETTE.text, 'left', '600');
    drawLog(world);
    const nearBeacon = planet.beacon && !s.beacons.includes(s.systemIndex)
      && Math.hypot(r.x - surf.beaconSite.x, r.y - surf.beaconSite.y) < 52;
    const nearPad = Math.hypot(r.x - surf.pad.x, r.y - surf.pad.y) < 52;
    if (nearBeacon) button('beacon', FIELD.width / 2 - 170, FIELD.height - 84, 340, 44, 'LIGHT THE BEACON [E]', true);
    else if (nearPad) button('takeoff', FIELD.width / 2 - 170, FIELD.height - 84, 340, 44, 'RETURN TO SHIP [E]', true);
    text('WASD: drive · cross a node to survey it · avoid the storms', FIELD.width - 16, FIELD.height - 8, 13, '#aab3c5', 'right');
  }

  function drawPanel(title, lines, prompt, width) {
    const w = width || 640;
    const h = 150 + lines.length * 32;
    const x = (FIELD.width - w) / 2;
    const y = (FIELD.height - h) / 2;
    context.fillStyle = PALETTE.panel;
    context.fillRect(x, y, w, h);
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 2;
    context.strokeRect(x, y, w, h);
    text(title, FIELD.width / 2, y + 64, 40, PALETTE.text, 'center', '700');
    lines.forEach((line, i) => {
      text(line, FIELD.width / 2, y + 116 + i * 32, 19, PALETTE.muted, 'center');
    });
    if (prompt) text(prompt, FIELD.width / 2, y + h - 26, 18, PALETTE.gold, 'center');
    return { x, y, w, h };
  }

  function drawTitle(world, best) {
    const s = world.state;
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    for (const star of starfield(0)) {
      const twinkle = 0.5 + 0.5 * Math.sin(s.time * 2 + star.tw);
      context.fillStyle = `rgba(238, 241, 245, ${0.3 + 0.5 * twinkle})`;
      context.beginPath();
      context.arc((star.x / SPACE.width) * FIELD.width, (star.y / SPACE.height) * FIELD.height, star.r, 0, Math.PI * 2);
      context.fill();
    }
    // A hero planet and the ship, so the title reads as space at a glance.
    const g = context.createRadialGradient(1010, 190, 10, 1010, 190, 120);
    g.addColorStop(0, '#6fbf6a');
    g.addColorStop(1, '#2c5230');
    context.fillStyle = g;
    context.beginPath();
    context.arc(1010, 190, 110, 0, Math.PI * 2);
    context.fill();
    context.save();
    context.translate(300, 480);
    context.rotate(-0.5 + 0.1 * Math.sin(s.time));
    context.fillStyle = PALETTE.cyan;
    context.beginPath();
    context.moveTo(0, -26);
    context.lineTo(18, 18);
    context.lineTo(6, 12);
    context.lineTo(-6, 12);
    context.lineTo(-18, 18);
    context.closePath();
    context.fill();
    context.restore();
    text('STELLAR VOYAGE', FIELD.width / 2, 210, 64, PALETTE.text, 'center', '800');
    text('Chart five beacons. Come home.', FIELD.width / 2, 258, 24, PALETTE.gold, 'center');
    const lines = [
      'Fly between five star systems, land on alien worlds,',
      'survey ferrite, titanium and crystal — and light every beacon.',
      'Fuel is life: thrust burns it, jumps cost it, stations sell it.',
      'Pirates and asteroids will test your hull. Spend wisely.',
      '',
      'WASD / arrows thrust · SPACE fire · E land / dock · M star map · P pause',
    ];
    lines.forEach((line, i) => {
      text(line, FIELD.width / 2, 320 + i * 30, 19, i === 5 ? PALETTE.cyan : PALETTE.muted, 'center');
    });
    if (best > 0) text(`Best voyage: ${best} credits earned`, FIELD.width / 2, 520, 18, PALETTE.muted, 'center');
    button('start', FIELD.width / 2 - 130, 548, 260, 52, 'LAUNCH  ▶', true);
  }

  function drawMap(world, ui) {
    const s = world.state;
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    context.fillStyle = 'rgba(5, 7, 15, 0.92)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    text('STAR MAP', FIELD.width / 2, 70, 36, PALETTE.text, 'center', '700');
    text('Pick a system, then JUMP. Fuel is the price of distance.', FIELD.width / 2, 100, 17, PALETTE.muted, 'center');
    const systems = world.galaxy.systems;
    // Routes.
    context.strokeStyle = '#2c3550';
    context.lineWidth = 2;
    for (let i = 0; i < systems.length - 1; i += 1) {
      context.beginPath();
      context.moveTo(systems[i].mapX, systems[i].mapY);
      context.lineTo(systems[i + 1].mapX, systems[i + 1].mapY);
      context.stroke();
    }
    context.beginPath();
    context.moveTo(systems[2].mapX, systems[2].mapY);
    context.lineTo(systems[4].mapX, systems[4].mapY);
    context.stroke();
    for (const sys of systems) {
      const selected = ui.selected === sys.id;
      const lit = s.beacons.includes(sys.id);
      context.fillStyle = sys.starColor;
      context.beginPath();
      context.arc(sys.mapX, sys.mapY, selected ? 26 : 20, 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = selected ? PALETTE.cyan : PALETTE.panelEdge;
      context.lineWidth = selected ? 3 : 1.5;
      context.beginPath();
      context.arc(sys.mapX, sys.mapY, selected ? 30 : 24, 0, Math.PI * 2);
      context.stroke();
      clickables.push({ id: `map-${sys.id}`, x: sys.mapX - 34, y: sys.mapY - 34, w: 68, h: 68 });
      text(sys.name, sys.mapX, sys.mapY + 48, 16, PALETTE.text, 'center', '600');
      const cost = world.jumpCost(sys);
      const note = sys.id === s.systemIndex ? 'YOU ARE HERE'
        : lit ? '◆ BEACON LIT'
        : `${cost} fuel · ${sys.planets.length} planets${s.visited[sys.id] ? '' : ' · uncharted'}`;
      text(note, sys.mapX, sys.mapY + 68, 13, sys.id === s.systemIndex ? PALETTE.cyan : lit ? PALETTE.green : PALETTE.muted, 'center');
    }
    const target = systems[ui.selected];
    const cost = world.jumpCost(target);
    const canJump = ui.selected !== s.systemIndex && s.fuel >= cost;
    text(`Fuel ${Math.floor(s.fuel)} · Jump to ${target.name}: ${cost} fuel`, FIELD.width / 2, 600, 18, PALETTE.text, 'center');
    button('jump', FIELD.width / 2 - 200, 622, 180, 46, 'JUMP  ➤', canJump);
    button('close-map', FIELD.width / 2 + 20, 622, 180, 46, 'CLOSE [M]', true);
  }

  function drawShop(world) {
    const s = world.state;
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    context.fillStyle = 'rgba(5, 7, 15, 0.92)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    const w = 760;
    const h = 480;
    const x0 = (FIELD.width - w) / 2;
    const y0 = (FIELD.height - h) / 2;
    context.fillStyle = PALETTE.panel;
    context.fillRect(x0, y0, w, h);
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 2;
    context.strokeRect(x0, y0, w, h);
    text('STATION SERVICES', FIELD.width / 2, y0 + 56, 32, PALETTE.text, 'center', '700');
    const x = x0 + 40;
    let y = y0 + 96;
    text(`Credits: ${s.credits} cr   ·   Fuel ${Math.floor(s.fuel)}/${ECONOMY.maxFuel}   ·   Hull ${Math.floor(s.hull)}/${ECONOMY.maxHull}`, x, y, 18, PALETTE.text, 'left', '600');
    y += 46;
    const cargoValue = s.cargo.ferrite * ECONOMY.value.ferrite
      + s.cargo.titanium * ECONOMY.value.titanium
      + s.cargo.crystal * ECONOMY.value.crystal;
    button('sell', x, y, 200, 40, `SELL CARGO (+${cargoValue} cr)`, cargoValue > 0);
    button('refuel', x + 220, y, 200, 40, `REFUEL (${ECONOMY.fuelPrice} cr/unit)`, s.fuel < ECONOMY.maxFuel && s.credits >= ECONOMY.fuelPrice);
    button('repair', x + 440, y, 200, 40, `REPAIR (${ECONOMY.repairPrice} cr/pt)`, s.hull < ECONOMY.maxHull && s.credits >= ECONOMY.repairPrice);
    y += 66;
    text('UPGRADES', x, y, 16, PALETTE.muted, 'left', '700');
    y += 30;
    for (const key of Object.keys(UPGRADES)) {
      const def = UPGRADES[key];
      const owned = s.upgrades[key];
      const maxed = owned >= def.max;
      text(`${def.name} — ${def.desc}`, x, y + 24, 17, PALETTE.text, 'left');
      button(`buy-${key}`, x + 480, y, 160, 38, maxed ? 'OWNED' : `BUY ${def.price} cr`, !maxed && s.credits >= def.price);
      y += 52;
    }
    button('undock', FIELD.width / 2 - 110, y0 + h - 62, 220, 44, 'UNDOCK  [E]', true);
  }

  function drawEnd(world, screen, best) {
    const s = world.state;
    const won = screen === SCREEN_WIN;
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    context.fillStyle = 'rgba(5, 7, 15, 0.9)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    const title = won ? 'CHART COMPLETE!' : 'VOYAGE LOST';
    const lines = won
      ? ['All five beacons shine. The chart of the far systems is yours,', 'and Home Station throws a welcome-home party.', '']
      : [s.lostReason || 'The voyage ends here.', ''];
    lines.push(`Credits earned: ${s.stats.earned}   ·   Resources surveyed: ${s.stats.collected}`);
    lines.push(`Planets landed on: ${s.stats.landings}   ·   Jumps: ${s.stats.jumps}   ·   Pirates downed: ${s.stats.kills}`);
    lines.push(`Beacons lit: ${s.beacons.length}/5`);
    if (best > 0) lines.push(`Best voyage: ${best} credits earned`);
    const panel = drawPanel(title, lines, 'Press Space or click RESTART to fly again', 720);
    button('restart', FIELD.width / 2 - 110, panel.y + panel.h + 18, 220, 48, 'RESTART  ↻', true);
  }

  /** Paint one frame: the field, then the HUD or a panel for the screen. */
  function draw(world, screen, best, ui) {
    clickables.length = 0;
    const s = world.state;
    if (screen === SCREEN_TITLE) {
      drawTitle(world, best);
      return;
    }
    if (screen === SCREEN_MAP) {
      drawSpace(world);
      drawMap(world, ui || { selected: s.systemIndex });
      return;
    }
    if (screen === SCREEN_SHOP) {
      drawSpace(world);
      drawShop(world);
      return;
    }
    if (screen === SCREEN_WIN || screen === SCREEN_OVER) {
      drawEnd(world, screen, best);
      return;
    }
    if (screen === SCREEN_SURFACE) {
      drawSurface(world);
      return;
    }
    // Space, or paused over space.
    drawSpace(world);
    if (screen === SCREEN_PAUSED) {
      drawPanel('Paused', ['The stars will wait for you.'], 'Press P to resume');
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw, clickables };
}
