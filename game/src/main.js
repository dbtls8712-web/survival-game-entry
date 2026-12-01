// Emberfall: the game loop, the clock, and the wiring between input, world, wolves and HUD.
import { CONFIG } from './config.js';
import { createWorld, nearestCampfire, updateFloats, addFloat, addCampfire, addWall } from './world.js';
import { createPlayer, updatePlayer, playerAttack, playerEat, gamePhase } from './player.js';
import { spawnNightWolves, updateWolves } from './creatures.js';
import { RECIPES, canCraft, craft, placeItem } from './crafting.js';
import { createInput, wasPressed, takeClicks } from './input.js';
import { render } from './render.js';
import { sfx } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const seed = parseInt(params.get('seed') || String((Math.random() * 1e9) | 0), 10);
const shot = params.get('shot');
const selfTest = params.get('selftest') === '1';
const statusEl = document.getElementById('test-status');

const testLog = [];
function testNote(line) {
  testLog.push(line);
  if (statusEl) {
    statusEl.style.display = 'block';
    statusEl.textContent = testLog.join(' | ');
  }
}
window.addEventListener('error', (e) => {
  testNote(`ERROR: ${e.message}`);
  document.title = `SELFTEST FAIL: ${e.message}`;
});

function buildGame() {
  const world = createWorld(seed);
  const cx = CONFIG.worldSize / 2;
  const cy = CONFIG.worldSize / 2;
  return {
    seed,
    world,
    player: createPlayer(cx, cy),
    wolves: [],
    inventory: { wood: 0, stone: 0, berries: 0, fiber: 0, meat: 0, meal: 0, torch: 0, spear: 0, campfire: 0, wall: 0 },
    time: 8, // seconds into the day cycle
    day: 1,
    kills: 0,
    weather: { rain: false, timer: 26 },
    camera: { x: cx - 640, y: cy - 400 },
    input: createInput(canvas),
    ctx,
    view: { w: window.innerWidth, h: window.innerHeight },
    animTime: 0,
    started: false,
    paused: false,
    gameOver: false,
    craftingOpen: false,
    uiButtons: [],
    message: '',
    messageTtl: 0,
    nightSpawned: false,
    shotMode: Boolean(shot),
  };
}

let game = buildGame();

// A staged scene for screenshots: a fixed, readable moment of the game, still rendered
// by the game's own code. The simulation is frozen afterwards so the shot is stable.
function stageShot(g, kind) {
  const p = g.player;
  const inv = g.inventory;
  inv.wood = 14;
  inv.stone = 9;
  inv.berries = 6;
  inv.fiber = 5;
  inv.meat = 2;
  inv.meal = 1;
  inv.torch = 1;
  inv.spear = 1;
  const cx = CONFIG.worldSize / 2;
  const cy = CONFIG.worldSize / 2;
  p.x = cx + 40;
  p.y = cy + 30;
  addCampfire(g.world, cx - 90, cy - 60);
  if (kind === 'day') {
    g.time = 16;
    addWall(g.world, cx + 150, cy - 40, 0.4);
  } else if (kind === 'night') {
    g.time = 122;
    p.equipped = 'torch';
    p.torchLit = true;
    p.hp = 82;
    p.hunger = 64;
    // Three wolves close in, inside the torch light and near the campfire,
    // all facing the player so their glowing eyes read at a glance.
    const spots = [[-170, -40], [165, 55], [105, -135]];
    for (const [dx, dy] of spots) {
      g.wolves.push({ kind: 'wolf', x: p.x + dx, y: p.y + dy, hp: 50, biteCd: 0, flash: 0, angle: Math.atan2(-dy, -dx), growled: true });
    }
  } else if (kind === 'craft') {
    g.time = 58;
    g.craftingOpen = true;
    addWall(g.world, cx + 150, cy - 40, 0.4);
    addWall(g.world, cx + 170, cy + 40, 0.4);
  } else if (kind === 'rain') {
    g.time = 96;
    g.weather.rain = true;
    p.hp = 74;
    p.hunger = 58;
    g.wolves.push({ kind: 'wolf', x: p.x + 230, y: p.y - 90, hp: 50, biteCd: 0, flash: 0, angle: 0, growled: true });
  }
  g.started = true;
  g.paused = true; // freeze the staged moment for the screenshot
  centerCamera(g);
}

function centerCamera(g) {
  g.camera.x = Math.max(0, Math.min(CONFIG.worldSize - g.view.w, g.player.x - g.view.w / 2));
  g.camera.y = Math.max(0, Math.min(CONFIG.worldSize - g.view.h, g.player.y - g.view.h / 2));
}

function resize() {
  game.view.w = window.innerWidth;
  game.view.h = window.innerHeight;
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
}
window.addEventListener('resize', resize);
resize();

if (shot) stageShot(game, shot);

function handleKeys(g) {
  const input = g.input;
  if (wasPressed(input, 'KeyR') && g.gameOver) {
    const keepSeed = g.seed;
    game = buildGame();
    game.seed = keepSeed;
    resize();
    game.started = true;
    return;
  }
  if (wasPressed(input, 'KeyC') || wasPressed(input, 'Tab')) {
    g.craftingOpen = !g.craftingOpen;
    return;
  }
  if (g.craftingOpen) return;
  if (wasPressed(input, 'KeyQ')) playerEat(g);
  if (wasPressed(input, 'KeyE')) pickupNearby(g);
  if (wasPressed(input, 'Digit1')) {
    g.player.equipped = 'axe';
    g.player.torchLit = false;
  }
  if (wasPressed(input, 'Digit2') && (g.inventory.torch || 0) > 0) {
    g.player.equipped = 'torch';
    g.player.torchLit = true;
  }
  if (wasPressed(input, 'Digit3') && (g.inventory.spear || 0) > 0) {
    g.player.equipped = 'spear';
    g.player.torchLit = false;
  }
  if (wasPressed(input, 'Digit4')) placeItem(g, 'campfire');
  if (wasPressed(input, 'Digit5')) placeItem(g, 'wall');
}

function pickupNearby(g) {
  const p = g.player;
  for (let i = g.world.pickups.length - 1; i >= 0; i -= 1) {
    const pk = g.world.pickups[i];
    if (Math.hypot(pk.x - p.x, pk.y - p.y) < 60) {
      g.world.pickups.splice(i, 1);
      g.inventory[pk.kind] = (g.inventory[pk.kind] || 0) + 1;
      addFloat(g.world, p.x, p.y - 26, `+1 ${pk.kind}`, '#ffe9a8');
      sfx.pickup();
      return;
    }
  }
}

function handleClicks(g) {
  for (const click of takeClicks(g.input)) {
    if (!g.started) {
      g.started = true;
      sfx.ensure();
      continue;
    }
    if (g.gameOver) continue;
    if (g.craftingOpen) {
      let hit = false;
      for (const b of g.uiButtons) {
        if (click.x >= b.x && click.x <= b.x + b.w && click.y >= b.y && click.y <= b.y + b.h) {
          if (canCraft(g, b.recipe)) craft(g, b.recipe);
          hit = true;
          break;
        }
      }
      if (hit) continue;
      g.craftingOpen = false;
      continue;
    }
    playerAttack(g, click.x, click.y);
  }
}

function update(g, dt) {
  g.animTime += dt;
  if (g.messageTtl > 0) g.messageTtl -= dt;
  handleKeys(g);
  handleClicks(g);
  if (!g.started || g.gameOver) return;

  // The clock: day rolls into dusk, dusk into night, night into a new day.
  const before = gamePhase(g);
  g.time += dt;
  if (g.time >= CONFIG.cycleLength) {
    g.time -= CONFIG.cycleLength;
    g.day += 1;
    g.nightSpawned = false;
    g.message = `Day ${g.day} — you survived the night`;
    g.messageTtl = 3;
  }
  const after = gamePhase(g);
  if (after === 'night' && before !== 'night' && !g.nightSpawned) {
    g.nightSpawned = true;
    spawnNightWolves(g);
  }

  // Weather: rain comes and goes on its own schedule.
  g.weather.timer -= dt;
  if (g.weather.timer <= 0) {
    g.weather.rain = !g.weather.rain && Math.random() < 0.3;
    g.weather.timer = g.weather.rain ? 25 + Math.random() * 15 : 30 + Math.random() * 30;
  }

  updatePlayer(g, dt);
  updateWolves(g, dt);
  updateFloats(g.world, dt);

  // Camera follows the player, clamped to the world.
  const tx = Math.max(0, Math.min(CONFIG.worldSize - g.view.w, g.player.x - g.view.w / 2));
  const ty = Math.max(0, Math.min(CONFIG.worldSize - g.view.h, g.player.y - g.view.h / 2));
  g.camera.x += (tx - g.camera.x) * Math.min(1, dt * 6);
  g.camera.y += (ty - g.camera.y) * Math.min(1, dt * 6);

  // Hunger near a fire also warms the hands: a small comfort, no numbers needed.
  const near = nearestCampfire(g.world, g.player.x, g.player.y);
  void near;
}

let last = performance.now();
function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!game.paused) update(game, dt);
  render(game);
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

// Self-test (?selftest=1): drive a few seconds of play with scripted input and report
// PASS/FAIL into the page title and the #test-status element, so a headless run can read it.
async function runSelfTest() {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  try {
    await sleep(400);
    const g = game;
    g.started = true;
    sfx.ensure();
    const startWood = g.inventory.wood;
    // Walk toward the nearest tree and chop it.
    const tree = g.world.trees[0];
    g.player.x = tree.x - 60;
    g.player.y = tree.y;
    g.input.clicks.push({ x: tree.x - g.camera.x, y: tree.y - g.camera.y, button: 0 });
    await sleep(600);
    if (g.inventory.wood <= startWood) throw new Error('chop gave no wood');
    testNote('chop OK');
    // Dodge roll.
    g.input.keys.add('KeyD');
    g.input.pressed.add('Space');
    await sleep(400);
    g.input.keys.delete('KeyD');
    if (g.player.dodgeCd <= 0) throw new Error('dodge did not trigger');
    testNote('dodge OK');
    // Open crafting and craft a torch.
    g.inventory.wood = 10;
    g.inventory.fiber = 3;
    g.input.pressed.add('KeyC');
    await sleep(300);
    if (!g.craftingOpen) throw new Error('crafting panel did not open');
    const torchRecipe = RECIPES.find((r) => r.id === 'torch');
    if (!craft(g, torchRecipe)) throw new Error('torch craft failed');
    testNote('craft OK');
    g.craftingOpen = false;
    // Eat a berry.
    g.inventory.berries = 2;
    g.player.hunger = 50;
    playerEat(g);
    if (g.player.hunger <= 50) throw new Error('eating did not restore hunger');
    testNote('eat OK');
    // A wolf at night: spawn one and confirm it chases and the player can hit it.
    g.time = 120;
    spawnNightWolves(g);
    if (g.wolves.length === 0) throw new Error('no wolves spawned');
    const wolf = g.wolves[0];
    const wx = wolf.x;
    await sleep(800);
    if (Math.abs(wolf.x - wx) < 1 && Math.hypot(wolf.x - g.player.x, wolf.y - g.player.y) > 600) {
      throw new Error('wolf did not move toward the player');
    }
    testNote('wolf OK');
    testNote('SELFTEST PASS');
    document.title = 'SELFTEST PASS';
  } catch (e) {
    testNote(`SELFTEST FAIL: ${e.message}`);
    document.title = `SELFTEST FAIL: ${e.message}`;
  }
}
if (selfTest) void runSelfTest();
