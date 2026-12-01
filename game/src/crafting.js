// Crafting and building: gathering pays for the things that answer the night.
// Every recipe spends resources to save something else — food for health, wood for safety.
import { nearestCampfire, addCampfire, addWall, addFloat } from './world.js';
import { sfx } from './audio.js';

export const RECIPES = [
  {
    id: 'campfire',
    name: 'Campfire',
    desc: 'Light and warmth. Wolves keep away, hunger drains slower, meals cook here.',
    cost: { wood: 5, stone: 3 },
    gives: 'campfire',
  },
  {
    id: 'torch',
    name: 'Torch',
    desc: 'Carried light for dark nights. Equip with 2.',
    cost: { wood: 2, fiber: 1 },
    gives: 'torch',
  },
  {
    id: 'spear',
    name: 'Spear',
    desc: 'Long reach, heavy hits. Equip with 3.',
    cost: { wood: 3, stone: 2 },
    gives: 'spear',
  },
  {
    id: 'wall',
    name: 'Wooden Wall',
    desc: 'A stout barrier that blocks wolves. Place with 5.',
    cost: { wood: 4 },
    gives: 'wall',
  },
  {
    id: 'meal',
    name: 'Cooked Meal',
    desc: 'Needs a campfire nearby. Restores far more hunger than raw berries.',
    cost: { berries: 2 },
    needsFire: true,
    gives: 'meal',
  },
];

export const ITEM_NAMES = {
  wood: 'Wood',
  stone: 'Stone',
  berries: 'Berries',
  fiber: 'Fiber',
  meat: 'Meat',
  meal: 'Meal',
  torch: 'Torch',
  spear: 'Spear',
  campfire: 'Campfire',
  wall: 'Wall',
};

function costText(cost) {
  return Object.entries(cost)
    .map(([item, n]) => `${n} ${ITEM_NAMES[item]}`)
    .join(' + ');
}

export function recipeCostText(recipe) {
  return costText(recipe.cost);
}

export function canCraft(game, recipe) {
  for (const [item, n] of Object.entries(recipe.cost)) {
    if ((game.inventory[item] || 0) < n) return false;
  }
  if (recipe.needsFire) {
    const near = nearestCampfire(game.world, game.player.x, game.player.y);
    if (!near || near.dist > 220) return false;
  }
  return true;
}

export function craft(game, recipe) {
  if (!canCraft(game, recipe)) return false;
  for (const [item, n] of Object.entries(recipe.cost)) {
    game.inventory[item] -= n;
  }
  game.inventory[recipe.gives] = (game.inventory[recipe.gives] || 0) + 1;
  addFloat(game.world, game.player.x, game.player.y - 26, `Crafted ${recipe.name}`, '#b8f0a8');
  sfx.craft();
  return true;
}

// Place a campfire or wall from the inventory, just ahead of the player.
export function placeItem(game, kind) {
  const inv = game.inventory;
  if ((inv[kind] || 0) <= 0) return false;
  const p = game.player;
  const px = p.x + Math.cos(p.facing) * 64;
  const py = p.y + Math.sin(p.facing) * 64;
  if (kind === 'campfire') {
    addCampfire(game.world, px, py);
  } else if (kind === 'wall') {
    addWall(game.world, px, py, p.facing + Math.PI / 2);
  } else {
    return false;
  }
  inv[kind] -= 1;
  addFloat(game.world, px, py - 20, kind === 'campfire' ? 'Campfire lit' : 'Wall raised', '#ffd23e');
  sfx.fire();
  return true;
}
