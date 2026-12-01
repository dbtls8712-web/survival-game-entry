// Emberfall tuning: every balance number lives here so the game can be tuned in one place.
export const CONFIG = {
  worldSize: 2400,
  tile: 48,
  dayLength: 90, // seconds of daylight in one cycle
  duskLength: 15,
  nightLength: 45,
  cycleLength: 150, // day + dusk + night
  playerSpeed: 175,
  dodgeSpeed: 430,
  dodgeTime: 0.22,
  dodgeCooldown: 1.2,
  attackRange: 82,
  attackCooldown: 0.35,
  axeDamage: 25,
  spearDamage: 42,
  wolfHp: 50,
  wolfSpeed: 118,
  wolfRainSpeed: 96,
  wolfDamage: 8,
  wolfBiteCooldown: 0.9,
  wolfFireKeepOut: 190, // wolves will not come this close to a lit campfire
  hungerDay: 0.32, // hunger points lost per second in daylight
  hungerNight: 0.5,
  campfireHungerFactor: 0.5, // hunger drains half as fast near a campfire
  healthRegen: 1.6, // health per second while well fed
  starveDamage: 2, // health per second while hunger is empty
  eatBerry: 20,
  eatMeat: 25,
  eatMeal: 45,
};

// Palette: one muted, hand-painted look shared by the world and the HUD.
export const COLORS = {
  grassA: '#5d8a4a',
  grassB: '#547f43',
  grassC: '#679452',
  dirt: '#8a6b4a',
  treeTrunk: '#6b4a2f',
  treeLeaf: '#2f6b34',
  treeLeafLight: '#3f8542',
  rock: '#8d8d94',
  rockDark: '#6f6f76',
  berryBush: '#2c5c2e',
  berry: '#d8443c',
  fiber: '#c9b458',
  playerCloak: '#c96f2e',
  playerHood: '#8a4a1d',
  wolf: '#23232e',
  wolfDark: '#15151d',
  fire: '#ff9a2e',
  fireCore: '#ffd23e',
  night: 'rgba(8, 12, 38, 0.62)',
  dusk: 'rgba(30, 20, 60, 0.30)',
  hudPanel: 'rgba(12, 16, 28, 0.72)',
  hudText: '#f2ead8',
  hudMuted: '#b8ac8e',
  barHealth: '#d8443c',
  barHunger: '#e8963c',
};
