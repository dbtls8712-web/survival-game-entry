// The player: movement, dodge roll, attacking, eating, hunger and health.
import { CONFIG } from './config.js';
import { allResources, damageResource, blockedAt, addFloat, nearestCampfire } from './world.js';
import { damageWolf } from './creatures.js';
import { sfx } from './audio.js';

export function createPlayer(x, y) {
  return {
    x,
    y,
    vx: 0,
    vy: 0,
    hp: 100,
    hunger: 100,
    facing: 0, // radians, where the player is looking
    moving: false,
    dodgeT: 0,
    dodgeCd: 0,
    attackCd: 0,
    invuln: 0,
    swing: 0, // swing animation timer
    swingAngle: 0,
    equipped: 'axe', // axe | torch | spear
    torchLit: false,
  };
}

// Damage dealt by one swing with the currently equipped weapon.
export function weaponDamage(player) {
  return player.equipped === 'spear' ? CONFIG.spearDamage : CONFIG.axeDamage;
}

export function updatePlayer(game, dt) {
  const p = game.player;
  const input = game.input;

  p.attackCd = Math.max(0, p.attackCd - dt);
  p.dodgeCd = Math.max(0, p.dodgeCd - dt);
  p.invuln = Math.max(0, p.invuln - dt);
  p.swing = Math.max(0, p.swing - dt);

  // Movement keys.
  let mx = 0;
  let my = 0;
  if (input.keys.has('KeyW') || input.keys.has('ArrowUp')) my -= 1;
  if (input.keys.has('KeyS') || input.keys.has('ArrowDown')) my += 1;
  if (input.keys.has('KeyA') || input.keys.has('ArrowLeft')) mx -= 1;
  if (input.keys.has('KeyD') || input.keys.has('ArrowRight')) mx += 1;
  const moving = mx !== 0 || my !== 0;
  p.moving = moving;
  if (moving) {
    const len = Math.hypot(mx, my);
    mx /= len;
    my /= len;
    p.facing = Math.atan2(my, mx);
  }

  // Dodge roll: a short burst of speed with brief invulnerability.
  if (input.pressed.has('Space') && p.dodgeCd <= 0 && moving) {
    input.pressed.delete('Space');
    p.dodgeT = CONFIG.dodgeTime;
    p.dodgeCd = CONFIG.dodgeCooldown;
    p.invuln = Math.max(p.invuln, 0.35);
    sfx.tone(300, 0.12, 'sine', 0.05, 200);
  }

  const speed = p.dodgeT > 0 ? CONFIG.dodgeSpeed : CONFIG.playerSpeed;
  if (p.dodgeT > 0) p.dodgeT -= dt;
  const nx = p.x + mx * speed * dt;
  const ny = p.y + my * speed * dt;
  const half = CONFIG.worldSize;
  if (!blockedAt(game.world, nx, p.y, 14)) p.x = Math.max(20, Math.min(half - 20, nx));
  if (!blockedAt(game.world, p.x, ny, 14)) p.y = Math.max(20, Math.min(half - 20, ny));

  // Hunger drains faster at night, half as fast beside a campfire.
  const phase = gamePhase(game);
  let drain = phase === 'night' ? CONFIG.hungerNight : CONFIG.hungerDay;
  const near = nearestCampfire(game.world, p.x, p.y);
  if (near && near.dist < 220) drain *= CONFIG.campfireHungerFactor;
  p.hunger = Math.max(0, p.hunger - drain * dt);

  // Well fed bodies mend; starving bodies fail.
  if (p.hunger > 60 && p.hp < 100) p.hp = Math.min(100, p.hp + CONFIG.healthRegen * dt);
  if (p.hunger <= 0) p.hp -= CONFIG.starveDamage * dt;
  if (p.hp <= 0) {
    p.hp = 0;
    game.gameOver = true;
  }
}

// Day phase from the clock: 'day' | 'dusk' | 'night'.
export function gamePhase(game) {
  const t = game.time;
  if (t < CONFIG.dayLength) return 'day';
  if (t < CONFIG.dayLength + CONFIG.duskLength) return 'dusk';
  return 'night';
}

// Swing the equipped weapon toward a screen point. Hits the closest resource or wolf
// inside range and roughly in that direction.
export function playerAttack(game, screenX, screenY) {
  const p = game.player;
  if (p.attackCd > 0 || game.gameOver) return;
  p.attackCd = CONFIG.attackCooldown;
  p.swing = 0.22;
  const wx = screenX + game.camera.x;
  const wy = screenY + game.camera.y;
  const angle = Math.atan2(wy - p.y, wx - p.x);
  p.swingAngle = angle;
  p.facing = angle;

  const range = CONFIG.attackRange + (p.equipped === 'spear' ? 26 : 0);
  let best = null;
  let bestDist = Infinity;
  const consider = (x, y, obj, type) => {
    const d = Math.hypot(x - p.x, y - p.y);
    if (d > range) return;
    const a = Math.atan2(y - p.y, x - p.x);
    let diff = Math.abs(a - angle);
    if (diff > Math.PI) diff = Math.PI * 2 - diff;
    if (diff > 1.5) return;
    if (d < bestDist) {
      bestDist = d;
      best = { obj, type };
    }
  };
  for (const r of allResources(game.world)) consider(r.x, r.y, r, 'resource');
  for (const w of game.wolves) consider(w.x, w.y, w, 'wolf');

  if (!best) {
    sfx.tone(160, 0.06, 'square', 0.03, -40); // a swing through empty air
    return;
  }
  if (best.type === 'resource') {
    const gain = damageResource(game.world, best.obj);
    game.inventory[gain.item] = (game.inventory[gain.item] || 0) + gain.count;
    addFloat(game.world, best.obj.x, best.obj.y - 20, `+1 ${gain.item}`, '#ffe9a8');
    sfx.chop();
  } else {
    damageWolf(game, best.obj, weaponDamage(p));
    sfx.hit();
  }
}

// Eat the best food on hand: cooked meal, then berries, then meat.
export function playerEat(game) {
  const p = game.player;
  const inv = game.inventory;
  if (p.hunger >= 100) return;
  if (inv.meal > 0) {
    inv.meal -= 1;
    p.hunger = Math.min(100, p.hunger + CONFIG.eatMeal);
    addFloat(game.world, p.x, p.y - 26, `+${CONFIG.eatMeal} hunger`, '#ffd23e');
    sfx.eat();
  } else if (inv.berries > 0) {
    inv.berries -= 1;
    p.hunger = Math.min(100, p.hunger + CONFIG.eatBerry);
    addFloat(game.world, p.x, p.y - 26, `+${CONFIG.eatBerry} hunger`, '#ff9a7a');
    sfx.eat();
  } else if (inv.meat > 0) {
    inv.meat -= 1;
    p.hunger = Math.min(100, p.hunger + CONFIG.eatMeat);
    addFloat(game.world, p.x, p.y - 26, `+${CONFIG.eatMeat} hunger`, '#ff9a7a');
    sfx.eat();
  }
}
