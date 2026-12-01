// Wolves: the night threat. They spawn after dark, hunt the player, fear campfires,
// and drop meat when killed.
import { CONFIG } from './config.js';
import { addFloat, blockedAt } from './world.js';
import { sfx } from './audio.js';

export function createWolf(x, y) {
  return {
    kind: 'wolf',
    x,
    y,
    hp: CONFIG.wolfHp,
    biteCd: 0,
    flash: 0,
    angle: 0,
    growled: false,
  };
}

// How many wolves the night brings: more as the days pass.
export function spawnNightWolves(game) {
  const count = 2 + Math.min(3, game.day - 1);
  const p = game.player;
  for (let i = 0; i < count; i += 1) {
    const angle = Math.random() * Math.PI * 2;
    const dist = 620 + Math.random() * 260;
    const x = Math.max(40, Math.min(CONFIG.worldSize - 40, p.x + Math.cos(angle) * dist));
    const y = Math.max(40, Math.min(CONFIG.worldSize - 40, p.y + Math.sin(angle) * dist));
    game.wolves.push(createWolf(x, y));
  }
  game.message = `Night falls — ${count} wolves are hunting`;
  game.messageTtl = 3;
  sfx.wolf();
}

export function updateWolves(game, dt) {
  const p = game.player;
  const rain = game.weather.rain;
  const speed = rain ? CONFIG.wolfRainSpeed : CONFIG.wolfSpeed;

  for (const w of game.wolves) {
    w.flash = Math.max(0, w.flash - dt);
    w.biteCd = Math.max(0, w.biteCd - dt);
    const dx = p.x - w.x;
    const dy = p.y - w.y;
    const dist = Math.hypot(dx, dy) || 1;
    w.angle = Math.atan2(dy, dx);

    // A lit campfire holds wolves at bay.
    let keepOut = 0;
    for (const f of game.world.campfires) {
      const fd = Math.hypot(f.x - w.x, f.y - w.y);
      if (fd < CONFIG.wolfFireKeepOut) keepOut = Math.max(keepOut, CONFIG.wolfFireKeepOut - fd);
    }
    if (keepOut > 0 && dist > 120) {
      // Circle the fire instead of charging through it.
      const fx = w.x + Math.cos(w.angle + Math.PI / 2) * speed * 0.5 * dt;
      const fy = w.y + Math.sin(w.angle + Math.PI / 2) * speed * 0.5 * dt;
      if (!blockedAt(game.world, fx, w.y, 12)) w.x = fx;
      if (!blockedAt(game.world, w.x, fy, 12)) w.y = fy;
      continue;
    }

    if (dist < 46) {
      // Close enough to bite.
      if (w.biteCd <= 0 && p.invuln <= 0 && !game.gameOver) {
        w.biteCd = CONFIG.wolfBiteCooldown;
        p.hp = Math.max(0, p.hp - CONFIG.wolfDamage);
        p.invuln = 0.4;
        addFloat(game.world, p.x, p.y - 26, `-${CONFIG.wolfDamage}`, '#ff6b5e');
        sfx.hurt();
        if (p.hp <= 0) game.gameOver = true;
      }
      continue;
    }
    if (dist < 620) {
      const nx = w.x + (dx / dist) * speed * dt;
      const ny = w.y + (dy / dist) * speed * dt;
      if (!blockedAt(game.world, nx, w.y, 12)) w.x = nx;
      if (!blockedAt(game.world, w.x, ny, 12)) w.y = ny;
    }
  }

  // Keep wolves from stacking on one spot.
  for (let i = 0; i < game.wolves.length; i += 1) {
    for (let j = i + 1; j < game.wolves.length; j += 1) {
      const a = game.wolves[i];
      const b = game.wolves[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      if (d > 0 && d < 30) {
        const push = (30 - d) / 2;
        const nx = dx / d;
        const ny = dy / d;
        a.x -= nx * push;
        a.y -= ny * push;
        b.x += nx * push;
        b.y += ny * push;
      }
    }
  }
}

// Damage one wolf; on death it drops meat where it fell.
export function damageWolf(game, wolf, dmg) {
  wolf.hp -= dmg;
  wolf.flash = 0.15;
  if (wolf.hp > 0) return;
  const at = game.wolves.indexOf(wolf);
  if (at >= 0) game.wolves.splice(at, 1);
  game.kills += 1;
  game.world.pickups.push({ kind: 'meat', x: wolf.x, y: wolf.y, bob: 0 });
  addFloat(game.world, wolf.x, wolf.y - 20, 'Wolf down! +1 meat', '#ffe9a8');
  sfx.tone(90, 0.25, 'sawtooth', 0.06, -30);
}
