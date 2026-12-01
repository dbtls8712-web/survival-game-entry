// Rendering: the world, its creatures and buildings, day/night light, rain,
// and a HUD drawn in the same hand-painted style as the world.
import { CONFIG, COLORS } from './config.js';
import { gamePhase } from './player.js';
import { RECIPES, ITEM_NAMES, recipeCostText, canCraft } from './crafting.js';

let lightCanvas = null;
let lightCtx = null;

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = COLORS.hudPanel;
  roundRect(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(242, 234, 216, 0.25)';
  ctx.lineWidth = 1;
  ctx.stroke();
}

function bar(ctx, x, y, w, h, frac, color, label) {
  ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
  roundRect(ctx, x, y, w, h, 6);
  ctx.fill();
  ctx.fillStyle = color;
  roundRect(ctx, x + 1, y + 1, Math.max(2, (w - 2) * Math.max(0, Math.min(1, frac))), h - 2, 5);
  ctx.fill();
  ctx.fillStyle = COLORS.hudText;
  ctx.font = 'bold 11px sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + 6, y + h / 2 + 0.5);
}

// How dark the world is right now: 0 in daylight, rising through dusk, deep at night.
function darkness(game) {
  const t = game.time;
  if (t < CONFIG.dayLength) return 0;
  if (t < CONFIG.dayLength + CONFIG.duskLength) {
    return ((t - CONFIG.dayLength) / CONFIG.duskLength) * 0.45;
  }
  return 0.62;
}

export function render(game) {
  const { ctx, view } = game;
  const cam = game.camera;
  ctx.clearRect(0, 0, view.w, view.h);
  drawGround(game);
  drawPatches(game);
  drawResources(game);
  drawBuildings(game);
  drawPickups(game);
  drawWolves(game);
  drawPlayer(game);
  drawFloats(game);
  drawLighting(game);
  if (game.weather.rain) drawRain(game);
  drawHUD(game);
  if (game.craftingOpen) drawCraftingPanel(game);
  if (!game.started) drawTitle(game);
  if (game.gameOver) drawGameOver(game);
  if (game.messageTtl > 0) drawMessage(game);
}

function inView(game, x, y, pad) {
  const cam = game.camera;
  return (
    x > cam.x - pad && x < cam.x + game.view.w + pad &&
    y > cam.y - pad && y < cam.y + game.view.h + pad
  );
}

function drawGround(game) {
  const { ctx } = game;
  const tile = CONFIG.tile;
  const cam = game.camera;
  const x0 = Math.max(0, Math.floor(cam.x / tile));
  const y0 = Math.max(0, Math.floor(cam.y / tile));
  const x1 = Math.min(Math.ceil(CONFIG.worldSize / tile), Math.ceil((cam.x + game.view.w) / tile));
  const y1 = Math.min(Math.ceil(CONFIG.worldSize / tile), Math.ceil((cam.y + game.view.h) / tile));
  for (let ty = y0; ty < y1; ty += 1) {
    for (let tx = x0; tx < x1; tx += 1) {
      const shade = (tx * 7 + ty * 13) % 3;
      ctx.fillStyle = shade === 0 ? COLORS.grassA : shade === 1 ? COLORS.grassB : COLORS.grassC;
      ctx.fillRect(tx * tile - cam.x, ty * tile - cam.y, tile + 1, tile + 1);
    }
  }
  // World edge: a dark tree line so the map reads as an island of woods.
  ctx.strokeStyle = '#3c5a30';
  ctx.lineWidth = 10;
  ctx.strokeRect(-cam.x, -cam.y, CONFIG.worldSize, CONFIG.worldSize);
}

function drawPatches(game) {
  const { ctx } = game;
  const cam = game.camera;
  for (const p of game.world.patches) {
    if (!inView(game, p.x, p.y, 80)) continue;
    ctx.fillStyle = COLORS.dirt;
    ctx.beginPath();
    ctx.ellipse(p.x - cam.x, p.y - cam.y, p.r, p.r * 0.7, 0.4, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const f of game.world.flowers) {
    if (!inView(game, f.x, f.y, 20)) continue;
    ctx.fillStyle = f.color;
    ctx.beginPath();
    ctx.arc(f.x - cam.x, f.y - cam.y, 3, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawResources(game) {
  const { ctx } = game;
  const cam = game.camera;
  const t = game.animTime;
  const items = [
    ...game.world.grass.map((o) => ({ o, y: o.y })),
    ...game.world.bushes.map((o) => ({ o, y: o.y })),
    ...game.world.rocks.map((o) => ({ o, y: o.y })),
    ...game.world.trees.map((o) => ({ o, y: o.y })),
  ].sort((a, b) => a.y - b.y);
  for (const { o } of items) {
    if (!inView(game, o.x, o.y, 70)) continue;
    const sx = o.x - cam.x;
    const sy = o.y - cam.y;
    const sway = Math.sin(t * 1.2 + o.sway) * 2;
    if (o.kind === 'tree') {
      ctx.fillStyle = COLORS.treeTrunk;
      ctx.fillRect(sx - 5, sy - 6, 10, 22);
      ctx.fillStyle = COLORS.treeLeaf;
      ctx.beginPath();
      ctx.moveTo(sx + sway, sy - 58);
      ctx.lineTo(sx - 24, sy - 8);
      ctx.lineTo(sx + 24, sy - 8);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = COLORS.treeLeafLight;
      ctx.beginPath();
      ctx.moveTo(sx + sway, sy - 58);
      ctx.lineTo(sx - 15, sy - 18);
      ctx.lineTo(sx + 15, sy - 18);
      ctx.closePath();
      ctx.fill();
      // Damage shows as missing branches.
      if (o.hp < o.maxHp) {
        ctx.fillStyle = 'rgba(242, 234, 216, 0.85)';
        ctx.font = 'bold 11px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`${o.hp}/${o.maxHp}`, sx, sy - 64);
      }
    } else if (o.kind === 'rock') {
      ctx.fillStyle = COLORS.rockDark;
      ctx.beginPath();
      ctx.moveTo(sx - 20, sy + 8);
      ctx.lineTo(sx - 12, sy - 14);
      ctx.lineTo(sx + 10, sy - 16);
      ctx.lineTo(sx + 20, sy + 8);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = COLORS.rock;
      ctx.beginPath();
      ctx.moveTo(sx - 14, sy + 4);
      ctx.lineTo(sx - 8, sy - 10);
      ctx.lineTo(sx + 8, sy - 11);
      ctx.lineTo(sx + 14, sy + 4);
      ctx.closePath();
      ctx.fill();
      if (o.hp < o.maxHp) {
        ctx.fillStyle = 'rgba(242, 234, 216, 0.85)';
        ctx.font = 'bold 11px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`${o.hp}/${o.maxHp}`, sx, sy - 22);
      }
    } else if (o.kind === 'bush') {
      ctx.fillStyle = COLORS.berryBush;
      ctx.beginPath();
      ctx.arc(sx - 10, sy - 4, 12, 0, Math.PI * 2);
      ctx.arc(sx + 10, sy - 4, 12, 0, Math.PI * 2);
      ctx.arc(sx, sy - 12, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = COLORS.berry;
      for (const [bx, by] of [[-8, -8], [6, -12], [12, -2], [-2, -4]]) {
        ctx.beginPath();
        ctx.arc(sx + bx, sy + by, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (o.kind === 'grass') {
      ctx.strokeStyle = COLORS.fiber;
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (const dx of [-8, -3, 2, 7]) {
        ctx.moveTo(sx + dx, sy + 6);
        ctx.quadraticCurveTo(sx + dx + sway * 0.4, sy - 6, sx + dx + sway, sy - 12);
      }
      ctx.stroke();
    }
  }
}

function drawBuildings(game) {
  const { ctx } = game;
  const cam = game.camera;
  const t = game.animTime;
  for (const w of game.world.walls) {
    if (!inView(game, w.x, w.y, 60)) continue;
    const sx = w.x - cam.x;
    const sy = w.y - cam.y;
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(w.angle);
    ctx.fillStyle = '#7a5a34';
    ctx.fillRect(-26, -8, 52, 16);
    ctx.fillStyle = '#8f6c40';
    for (let i = -2; i <= 2; i += 1) ctx.fillRect(i * 10 - 2, -8, 4, 16);
    ctx.restore();
  }
  for (const f of game.world.campfires) {
    if (!inView(game, f.x, f.y, 80)) continue;
    const sx = f.x - cam.x;
    const sy = f.y - cam.y;
    ctx.fillStyle = COLORS.rockDark;
    for (let i = 0; i < 7; i += 1) {
      const a = (i / 7) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(sx + Math.cos(a) * 16, sy + Math.sin(a) * 10, 5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = '#5a3a1d';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(sx - 10, sy + 4);
    ctx.lineTo(sx + 10, sy - 4);
    ctx.moveTo(sx + 10, sy + 4);
    ctx.lineTo(sx - 10, sy - 4);
    ctx.stroke();
    const fl = Math.sin(t * 9 + f.flicker * 10) * 3;
    ctx.fillStyle = COLORS.fire;
    ctx.beginPath();
    ctx.moveTo(sx, sy - 26 - fl);
    ctx.quadraticCurveTo(sx + 10, sy - 8, sx + 6, sy + 2);
    ctx.quadraticCurveTo(sx, sy + 8, sx - 6, sy + 2);
    ctx.quadraticCurveTo(sx - 10, sy - 8, sx, sy - 26 - fl);
    ctx.fill();
    ctx.fillStyle = COLORS.fireCore;
    ctx.beginPath();
    ctx.moveTo(sx, sy - 16 - fl * 0.6);
    ctx.quadraticCurveTo(sx + 5, sy - 4, sx, sy + 2);
    ctx.quadraticCurveTo(sx - 5, sy - 4, sx, sy - 16 - fl * 0.6);
    ctx.fill();
  }
}

function drawPickups(game) {
  const { ctx } = game;
  const cam = game.camera;
  for (const pk of game.world.pickups) {
    if (!inView(game, pk.x, pk.y, 30)) continue;
    pk.bob += 0.05;
    const sx = pk.x - cam.x;
    const sy = pk.y - cam.y + Math.sin(pk.bob * 4) * 2;
    ctx.fillStyle = '#b0503c';
    ctx.beginPath();
    ctx.ellipse(sx, sy, 9, 6, 0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e8d8c8';
    ctx.beginPath();
    ctx.ellipse(sx + 3, sy - 2, 4, 2.5, 0.4, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawWolves(game) {
  const { ctx } = game;
  const cam = game.camera;
  for (const w of game.wolves) {
    if (!inView(game, w.x, w.y, 80)) continue;
    const sx = w.x - cam.x;
    const sy = w.y - cam.y;
    // A wolf must read at a glance, even shrunk, even at night: a big dark
    // silhouette with two glowing amber eyes. The body is near-black so it
    // stands off the green ground; the eyes carry a glow so they pop in the dark.
    const body = w.flash > 0 ? '#e8e8f0' : COLORS.wolf;
    const dark = w.flash > 0 ? '#e8e8f0' : COLORS.wolfDark;
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(w.angle);
    ctx.fillStyle = dark;
    // Four leg stubs, so the shape reads as a four-legged animal.
    for (const [lx, ly] of [[-14, -10], [10, -10], [-14, 10], [10, 10]]) {
      ctx.beginPath();
      ctx.ellipse(lx, ly, 5, 3.5, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // Tail.
    ctx.beginPath();
    ctx.moveTo(-24, -3);
    ctx.lineTo(-40, -10);
    ctx.lineTo(-38, 3);
    ctx.closePath();
    ctx.fill();
    // Body, with a dark outline so the silhouette holds against the ground.
    ctx.fillStyle = body;
    ctx.strokeStyle = 'rgba(0,0,0,0.65)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, 0, 27, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Head and snout.
    ctx.beginPath();
    ctx.ellipse(19, 0, 12, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(30, 0, 6, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    // Two pointed ears.
    ctx.beginPath();
    ctx.moveTo(13, -7);
    ctx.lineTo(17, -17);
    ctx.lineTo(22, -6);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(13, 7);
    ctx.lineTo(17, 17);
    ctx.lineTo(22, 6);
    ctx.closePath();
    ctx.fill();
    // Two glowing amber eyes on the head, with a hot core each.
    ctx.save();
    ctx.shadowColor = '#ff9d00';
    ctx.shadowBlur = 12;
    ctx.fillStyle = '#ffb52e';
    ctx.beginPath();
    ctx.arc(25, -3.6, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(25, 3.6, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = '#fff3c4';
    ctx.beginPath();
    ctx.arc(25, -3.6, 1.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(25, 3.6, 1.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    // Health pips above a hurt wolf.
    if (w.hp < CONFIG.wolfHp) {
      ctx.fillStyle = 'rgba(0,0,0,0.6)';
      ctx.fillRect(sx - 20, sy - 36, 40, 5);
      ctx.fillStyle = '#ff5a4a';
      ctx.fillRect(sx - 19, sy - 35, 38 * (w.hp / CONFIG.wolfHp), 3);
    }
  }
}

function drawPlayer(game) {
  const { ctx } = game;
  const cam = game.camera;
  const p = game.player;
  const sx = p.x - cam.x;
  const sy = p.y - cam.y;
  const bob = p.moving ? Math.sin(game.animTime * 10) * 2 : 0;
  const blink = p.invuln > 0 && Math.floor(game.animTime * 14) % 2 === 0;
  if (blink) ctx.globalAlpha = 0.45;
  // Shadow.
  ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
  ctx.beginPath();
  ctx.ellipse(sx, sy + 12, 12, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Cloak.
  ctx.fillStyle = COLORS.playerCloak;
  ctx.beginPath();
  ctx.moveTo(sx, sy - 18 + bob);
  ctx.quadraticCurveTo(sx + 13, sy - 4 + bob, sx + 10, sy + 12);
  ctx.quadraticCurveTo(sx, sy + 16, sx - 10, sy + 12);
  ctx.quadraticCurveTo(sx - 13, sy - 4 + bob, sx, sy - 18 + bob);
  ctx.fill();
  // Hood and face.
  ctx.fillStyle = COLORS.playerHood;
  ctx.beginPath();
  ctx.arc(sx, sy - 12 + bob, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f2c9a0';
  ctx.beginPath();
  ctx.arc(sx + Math.cos(p.facing) * 3, sy - 11 + bob + Math.sin(p.facing) * 2, 4.5, 0, Math.PI * 2);
  ctx.fill();
  // Equipped tool in hand, swinging when attacking.
  const swingA = p.swing > 0 ? Math.sin((0.22 - p.swing) / 0.22 * Math.PI) * 1.2 : 0;
  const toolAngle = p.facing + swingA - 0.6;
  const hx = sx + Math.cos(toolAngle) * 16;
  const hy = sy + Math.sin(toolAngle) * 14;
  if (p.equipped === 'spear') {
    ctx.strokeStyle = '#8a6b4a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(hx - Math.cos(toolAngle) * 12, hy - Math.sin(toolAngle) * 12);
    ctx.lineTo(hx + Math.cos(toolAngle) * 16, hy + Math.sin(toolAngle) * 16);
    ctx.stroke();
    ctx.fillStyle = '#c8ccd4';
    ctx.beginPath();
    ctx.moveTo(hx + Math.cos(toolAngle) * 22, hy + Math.sin(toolAngle) * 22);
    ctx.lineTo(hx + Math.cos(toolAngle) * 14, hy + Math.sin(toolAngle) * 14 - 4);
    ctx.lineTo(hx + Math.cos(toolAngle) * 14, hy + Math.sin(toolAngle) * 14 + 4);
    ctx.closePath();
    ctx.fill();
  } else if (p.equipped === 'torch' && p.torchLit) {
    ctx.strokeStyle = '#6b4a2f';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(hx - Math.cos(toolAngle) * 8, hy - Math.sin(toolAngle) * 8);
    ctx.lineTo(hx + Math.cos(toolAngle) * 8, hy + Math.sin(toolAngle) * 8);
    ctx.stroke();
    ctx.fillStyle = COLORS.fire;
    ctx.beginPath();
    ctx.arc(hx + Math.cos(toolAngle) * 10, hy + Math.sin(toolAngle) * 10, 5, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Axe.
    ctx.strokeStyle = '#6b4a2f';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(hx - Math.cos(toolAngle) * 8, hy - Math.sin(toolAngle) * 8);
    ctx.lineTo(hx + Math.cos(toolAngle) * 10, hy + Math.sin(toolAngle) * 10);
    ctx.stroke();
    ctx.fillStyle = '#b8bcc4';
    ctx.beginPath();
    ctx.arc(hx + Math.cos(toolAngle) * 12, hy + Math.sin(toolAngle) * 12, 6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawFloats(game) {
  const { ctx } = game;
  const cam = game.camera;
  ctx.font = 'bold 13px sans-serif';
  ctx.textAlign = 'center';
  for (const f of game.world.floats) {
    ctx.globalAlpha = Math.max(0, Math.min(1, f.ttl));
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x - cam.x, f.y - cam.y);
  }
  ctx.globalAlpha = 1;
}

function drawLighting(game) {
  const { ctx, view } = game;
  const dark = darkness(game);
  if (dark <= 0.01) return;
  if (!lightCanvas || lightCanvas.width !== view.w || lightCanvas.height !== view.h) {
    lightCanvas = document.createElement('canvas');
    lightCanvas.width = view.w;
    lightCanvas.height = view.h;
    lightCtx = lightCanvas.getContext('2d');
  }
  lightCtx.clearRect(0, 0, view.w, view.h);
  lightCtx.fillStyle = `rgba(8, 12, 38, ${dark})`;
  lightCtx.fillRect(0, 0, view.w, view.h);
  lightCtx.globalCompositeOperation = 'destination-out';
  const holes = [];
  const p = game.player;
  holes.push({ x: p.x - game.camera.x, y: p.y - game.camera.y, r: p.torchLit ? 320 : 230 });
  for (const f of game.world.campfires) {
    holes.push({ x: f.x - game.camera.x, y: f.y - game.camera.y, r: 300 });
  }
  for (const h of holes) {
    const g = lightCtx.createRadialGradient(h.x, h.y, 10, h.x, h.y, h.r);
    g.addColorStop(0, 'rgba(0,0,0,1)');
    g.addColorStop(0.7, 'rgba(0,0,0,0.85)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    lightCtx.fillStyle = g;
    lightCtx.beginPath();
    lightCtx.arc(h.x, h.y, h.r, 0, Math.PI * 2);
    lightCtx.fill();
  }
  lightCtx.globalCompositeOperation = 'source-over';
  ctx.drawImage(lightCanvas, 0, 0);
}

function drawRain(game) {
  const { ctx, view } = game;
  ctx.strokeStyle = 'rgba(180, 200, 235, 0.35)';
  ctx.lineWidth = 1;
  const t = game.animTime * 900;
  ctx.beginPath();
  for (let i = 0; i < 90; i += 1) {
    const x = ((i * 137 + t) % (view.w + 40)) - 20;
    const y = (i * 89 + t * 1.6) % (view.h + 30);
    ctx.moveTo(x, y);
    ctx.lineTo(x - 4, y + 14);
  }
  ctx.stroke();
  ctx.fillStyle = 'rgba(60, 80, 140, 0.10)';
  ctx.fillRect(0, 0, view.w, view.h);
}

function drawHUD(game) {
  const { ctx, view } = game;
  const p = game.player;
  const inv = game.inventory;
  panel(ctx, 12, 12, 220, 96);
  ctx.fillStyle = COLORS.hudText;
  ctx.font = 'bold 15px sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(`Day ${game.day}`, 24, 34);
  drawDial(game, 196, 34);
  bar(ctx, 24, 44, 196, 15, p.hp / 100, COLORS.barHealth, `HP ${Math.ceil(p.hp)}`);
  bar(ctx, 24, 64, 196, 15, p.hunger / 100, COLORS.barHunger, `Hunger ${Math.ceil(p.hunger)}`);
  ctx.fillStyle = COLORS.hudMuted;
  ctx.font = '12px sans-serif';
  ctx.fillText(`Wolves defeated: ${game.kills}`, 24, 98);

  // Resource chips.
  const chips = [
    ['Wood', inv.wood],
    ['Stone', inv.stone],
    ['Berries', inv.berries],
    ['Fiber', inv.fiber],
    ['Meat', inv.meat],
    ['Meal', inv.meal],
  ];
  let cx = 12;
  ctx.font = 'bold 12px sans-serif';
  for (const [name, n] of chips) {
    const label = `${name} ${n}`;
    const w = ctx.measureText(label).width + 14;
    panel(ctx, cx, 116, w, 24);
    ctx.fillStyle = COLORS.hudText;
    ctx.textAlign = 'left';
    ctx.fillText(label, cx + 7, 132);
    cx += w + 6;
  }

  // Hotbar.
  const slots = [
    { key: '1', name: 'Axe', count: '∞', active: p.equipped === 'axe' },
    { key: '2', name: 'Torch', count: String(inv.torch || 0), active: p.equipped === 'torch' },
    { key: '3', name: 'Spear', count: String(inv.spear || 0), active: p.equipped === 'spear' },
    { key: '4', name: 'Campfire', count: String(inv.campfire || 0), active: false },
    { key: '5', name: 'Wall', count: String(inv.wall || 0), active: false },
  ];
  const bw = 74;
  const bx = (view.w - slots.length * (bw + 8)) / 2;
  const by = view.h - 58;
  for (let i = 0; i < slots.length; i += 1) {
    const s = slots[i];
    const x = bx + i * (bw + 8);
    ctx.fillStyle = s.active ? 'rgba(255, 210, 62, 0.28)' : COLORS.hudPanel;
    roundRect(ctx, x, by, bw, 46, 8);
    ctx.fill();
    ctx.strokeStyle = s.active ? '#ffd23e' : 'rgba(242, 234, 216, 0.25)';
    ctx.lineWidth = s.active ? 2 : 1;
    ctx.stroke();
    ctx.fillStyle = COLORS.hudMuted;
    ctx.font = '10px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(s.key, x + 6, by + 13);
    ctx.fillStyle = COLORS.hudText;
    ctx.font = 'bold 12px sans-serif';
    ctx.fillText(s.name, x + 6, by + 29);
    ctx.fillStyle = COLORS.hudMuted;
    ctx.font = '11px sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(`x${s.count}`, x + bw - 6, by + 29);
    ctx.textAlign = 'left';
  }

  ctx.fillStyle = COLORS.hudMuted;
  ctx.font = '12px sans-serif';
  ctx.fillText('WASD move · Click chop / attack · Space dodge · E pick up · Q eat · C craft', 12, view.h - 8);
  const phase = gamePhase(game);
  ctx.textAlign = 'right';
  ctx.fillStyle = COLORS.hudText;
  ctx.font = 'bold 13px sans-serif';
  ctx.fillText(phase === 'night' ? 'Night — stay by the fire' : phase === 'dusk' ? 'Dusk — night comes soon' : 'Daylight — gather now', view.w - 14, 28);
  ctx.textAlign = 'left';
}

function drawDial(game, x, y) {
  const { ctx } = game;
  const frac = game.time / CONFIG.cycleLength;
  ctx.strokeStyle = 'rgba(242, 234, 216, 0.5)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x, y, 11, 0, Math.PI * 2);
  ctx.stroke();
  const a = -Math.PI / 2 + frac * Math.PI * 2;
  const px = x + Math.cos(a) * 11;
  const py = y + Math.sin(a) * 11;
  const night = gamePhase(game) === 'night';
  ctx.fillStyle = night ? '#d8dcff' : '#ffd23e';
  ctx.beginPath();
  ctx.arc(px, py, 5, 0, Math.PI * 2);
  ctx.fill();
}

function drawCraftingPanel(game) {
  const { ctx, view } = game;
  ctx.fillStyle = 'rgba(6, 8, 18, 0.55)';
  ctx.fillRect(0, 0, view.w, view.h);
  const w = 460;
  const h = 92 + RECIPES.length * 62;
  const x = (view.w - w) / 2;
  const y = (view.h - h) / 2;
  panel(ctx, x, y, w, h);
  ctx.fillStyle = COLORS.hudText;
  ctx.font = 'bold 17px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('Crafting — gather, then build what the night needs', x + 18, y + 30);
  ctx.fillStyle = COLORS.hudMuted;
  ctx.font = '12px sans-serif';
  ctx.fillText('Click a recipe to craft it. C closes this panel.', x + 18, y + 50);
  game.uiButtons = [];
  for (let i = 0; i < RECIPES.length; i += 1) {
    const r = RECIPES[i];
    const ry = y + 62 + i * 62;
    const ok = canCraft(game, r);
    ctx.fillStyle = ok ? 'rgba(255, 210, 62, 0.14)' : 'rgba(255, 255, 255, 0.04)';
    roundRect(ctx, x + 12, ry, w - 24, 52, 8);
    ctx.fill();
    ctx.strokeStyle = ok ? '#ffd23e' : 'rgba(242, 234, 216, 0.18)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = ok ? COLORS.hudText : COLORS.hudMuted;
    ctx.font = 'bold 14px sans-serif';
    ctx.fillText(r.name, x + 24, ry + 20);
    ctx.fillStyle = COLORS.hudMuted;
    ctx.font = '12px sans-serif';
    ctx.fillText(r.desc, x + 24, ry + 38);
    ctx.textAlign = 'right';
    ctx.fillStyle = ok ? '#ffe9a8' : '#8a7f68';
    ctx.font = 'bold 12px sans-serif';
    ctx.fillText(recipeCostText(r) + (r.needsFire ? ' · near fire' : ''), x + w - 24, ry + 20);
    ctx.textAlign = 'left';
    game.uiButtons.push({ x: x + 12, y: ry, w: w - 24, h: 52, recipe: r });
  }
}

function drawTitle(game) {
  const { ctx, view } = game;
  ctx.fillStyle = 'rgba(6, 8, 18, 0.72)';
  ctx.fillRect(0, 0, view.w, view.h);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffb347';
  ctx.font = 'bold 64px Georgia, serif';
  ctx.fillText('EMBERFALL', view.w / 2, view.h / 2 - 90);
  ctx.fillStyle = COLORS.hudText;
  ctx.font = '18px Georgia, serif';
  ctx.fillText('Gather by day. Survive the night. Keep the fire alive.', view.w / 2, view.h / 2 - 52);
  ctx.font = '15px sans-serif';
  ctx.fillStyle = COLORS.hudMuted;
  const lines = [
    'WASD / Arrows — move      Click — chop, mine, attack',
    'Space — dodge roll      E — pick up      Q — eat',
    '1 / 2 / 3 — axe, torch, spear      4 / 5 — place campfire, wall',
    'C — crafting      R — restart after falling',
  ];
  lines.forEach((line, i) => ctx.fillText(line, view.w / 2, view.h / 2 + 10 + i * 26));
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 18px sans-serif';
  ctx.fillText('Click anywhere to begin', view.w / 2, view.h / 2 + 140);
  ctx.textAlign = 'left';
}

function drawGameOver(game) {
  const { ctx, view } = game;
  ctx.fillStyle = 'rgba(10, 4, 8, 0.78)';
  ctx.fillRect(0, 0, view.w, view.h);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ff6b5e';
  ctx.font = 'bold 52px Georgia, serif';
  ctx.fillText('The night took you', view.w / 2, view.h / 2 - 40);
  ctx.fillStyle = COLORS.hudText;
  ctx.font = '18px sans-serif';
  ctx.fillText(`You survived ${game.day} day${game.day === 1 ? '' : 's'} and defeated ${game.kills} wolves.`, view.w / 2, view.h / 2 + 4);
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 16px sans-serif';
  ctx.fillText('Press R to try again', view.w / 2, view.h / 2 + 44);
  ctx.textAlign = 'left';
}

function drawMessage(game) {
  const { ctx, view } = game;
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(12, 16, 28, 0.8)';
  const w = ctx.measureText(game.message).width + 32;
  roundRect(ctx, view.w / 2 - w / 2, 18, w, 30, 8);
  ctx.fill();
  ctx.fillStyle = '#ffe9a8';
  ctx.font = 'bold 14px sans-serif';
  ctx.fillText(game.message, view.w / 2, 38);
  ctx.textAlign = 'left';
}
