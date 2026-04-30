// Constantes partagées entre client et serveur
// Source de vérité unique pour éviter les divergences

export const TICK_RATE = 20; // Hz, fréquence de mise à jour serveur
export const MAX_PLAYERS_PER_ROOM = 8;

// Map
export const MAP_SIZE = 150;
export const SPAWN_POINTS = [
  { x: -50, z: -50 },
  { x: 50, z: -50 },
  { x: -50, z: 50 },
  { x: 50, z: 50 },
  { x: 0, z: -60 },
  { x: 0, z: 60 },
  { x: -60, z: 0 },
  { x: 60, z: 0 },
];

// Stats joueur de base
export const BASE_STATS = {
  HP: 100,
  SPEED: 5,
  LUCK: 1.0,
  ROLL_COOLDOWN: 5, // secondes
};

// Raretés et probabilités
export const RARITIES = {
  COMMON: { name: 'Common', proba: 0.5, color: '#aaaaaa' },
  UNCOMMON: { name: 'Uncommon', proba: 0.25, color: '#3cdc3c' },
  RARE: { name: 'Rare', proba: 0.15, color: '#3c8cdc' },
  EPIC: { name: 'Epic', proba: 0.07, color: '#a23cdc' },
  LEGENDARY: { name: 'Legendary', proba: 0.025, color: '#ffaa00' },
  MYTHIC: { name: 'Mythic', proba: 0.005, color: '#ff2266' },
};

// Slots de spells actifs
export const ACTIVE_SPELL_SLOTS = 3;
