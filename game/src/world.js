// The world: seeded placement of everything the player gathers, builds on and hides from.
// A resource is { kind, x, y, hp, maxHp, sway } — every hit yields one item, and at hp 0 it is gone.
import { CONFIG } from './config.js';
import { makeRng } from './random.js';

const SPAWN_CLEAR = 180; // keep this radius around the spawn point free of obstacles

export function createWorld(seed) {
  const rng = makeRng(seed);
  const size = CONFIG.worldSize;
  const cx = size / 2;
  const cy = size / 2;
  const world = {
    seed,
    size,
    trees: [],
    rocks: [],
    bushes: [],
    grass: [],
    flowers: [],
    patches: [],
    campfires: [],
    walls: [],
    pickups: [],
    floats: [],
  };

  function scatter(list, count, minGap, make) {
    let placed = 0;
    let guard = 0;
    while (placed < count && guard < count * 60) {
      guard += 1;
      const x = 80 + rng.range(0, size - 160);
      const y = 80 + rng.range(0, size - 160);
      if (Math.hypot(x - cx, y - cy) < SPAWN_CLEAR) continue;
      if (list.some((o) => Math.hypot(o.x - x, o.y - y) < minGap)) continue;
      list.push(make(x, y));
      placed += 1;
    }
  }

  scatter(world.trees, 95, 70, (x, y) => ({
    kind: 'tree', x, y, hp: 3, maxHp: 3, sway: rng.range(0, Math.PI * 2),
  }));
  scatter(world.rocks, 55, 80, (x, y) => ({
    kind: 'rock', x, y, hp: 3, maxHp: 3, sway: rng.range(0, Math.PI * 2),
  }));
  scatter(world.bushes, 42, 80, (x, y) => ({
    kind: 'bush', x, y, hp: 2, maxHp: 2, sway: rng.range(0, Math.PI * 2),
  }));
  scatter(world.grass, 70, 55, (x, y) => ({
    kind: 'grass', x, y, hp: 1, maxHp: 1, sway: rng.range(0, Math.PI * 2),
  }));
  scatter(world.flowers, 120, 40, (x, y) => ({
    kind: 'flower', x, y, hp: 1, maxHp: 1, color: rng.pick(['#e8a0b4', '#f2d16b', '#c9a0e8']),
  }));
  scatter(world.patches, 26, 120, (x, y) => ({
    kind: 'patch', x, y, hp: 1, maxHp: 1, r: rng.range(28, 60),
  }));
  return world;
}

export function allResources(world) {
  return [...world.trees, ...world.rocks, ...world.bushes, ...world.grass];
}

// What one hit on a resource yields. The item goes straight into the inventory.
export function resourceYield(kind) {
  if (kind === 'tree') return { item: 'wood', count: 1 };
  if (kind === 'rock') return { item: 'stone', count: 1 };
  if (kind === 'bush') return { item: 'berries', count: 1 };
  if (kind === 'grass') return { item: 'fiber', count: 1 };
  return { item: 'wood', count: 0 };
}

// Damage a resource by one hit. Returns the yield, or null when nothing was hit.
export function damageResource(world, resource) {
  resource.hp -= 1;
  const gain = resourceYield(resource.kind);
  if (resource.hp <= 0) {
    const list = resourceListFor(world, resource.kind);
    const at = list.indexOf(resource);
    if (at >= 0) list.splice(at, 1);
  }
  return gain;
}

function resourceListFor(world, kind) {
  if (kind === 'tree') return world.trees;
  if (kind === 'rock') return world.rocks;
  if (kind === 'bush') return world.bushes;
  return world.grass;
}

// The nearest lit campfire to a point, or null.
export function nearestCampfire(world, x, y) {
  let best = null;
  let bestDist = Infinity;
  for (const fire of world.campfires) {
    const d = Math.hypot(fire.x - x, fire.y - y);
    if (d < bestDist) {
      bestDist = d;
      best = fire;
    }
  }
  return best ? { fire: best, dist: bestDist } : null;
}

export function addCampfire(world, x, y) {
  const fire = { kind: 'campfire', x, y, flicker: Math.random() };
  world.campfires.push(fire);
  return fire;
}

export function addWall(world, x, y, angle) {
  const wall = { kind: 'wall', x, y, angle, hp: 40 };
  world.walls.push(wall);
  return wall;
}

// A point is blocked when it is inside a solid obstacle (tree, rock, wall) — used by movement.
export function blockedAt(world, x, y, radius) {
  for (const t of world.trees) {
    if (Math.hypot(t.x - x, t.y - y) < 20 + radius) return true;
  }
  for (const r of world.rocks) {
    if (Math.hypot(r.x - x, r.y - y) < 22 + radius) return true;
  }
  for (const w of world.walls) {
    if (Math.hypot(w.x - x, w.y - y) < 26 + radius) return true;
  }
  return false;
}

export function addFloat(world, x, y, text, color) {
  world.floats.push({ x, y, text, color: color || '#f2ead8', ttl: 1.4 });
}

export function updateFloats(world, dt) {
  for (const f of world.floats) {
    f.y -= 28 * dt;
    f.ttl -= dt;
  }
  world.floats = world.floats.filter((f) => f.ttl > 0);
}
