// Source de vérité serveur : un spell = un "set" thématique avec 3 attaques (1/2/3).
// Le roll remplace le spell équipé en entier.
//
// Chaque attack a un `kind` traité par combat.js :
//   projectile : tir droit, dégâts au contact
//   cone       : balayage devant (lance-flammes), dégâts continus dans un secteur
//   aoe        : autour du caster (rayon, dégâts instant)
//   heal       : self-heal
//   buff       : applique un buff (shield, rage, lifesteal)
//   dash       : téléport court + dégâts si traverse
//   invisibility, meteor, time_god, reality_break : effets spéciaux

export const SPELLS = {
  // ===== COMMON =====
  fire: {
    id: 'fire', rarity: 'COMMON', displayName: 'Feu', icon: '🔥', color: 0xff5522,
    attacks: [
      { name: 'Fireball',     kind: 'projectile', cd: 2.0, speed: 22, range: 30, radius: 0.4, damage: 15, color: 0xff5522 },
      { name: 'Lance-Flammes',kind: 'cone',       cd: 4.0, range: 7, halfAngle: 0.45, damagePerSecond: 24, burnDuration: 1.5, burnDps: 6, color: 0xff8822 },
      { name: 'Explosion',    kind: 'aoe',        cd: 6.0, radius: 4, damage: 30, color: 0xffaa22 },
    ],
  },
  earth: {
    id: 'earth', rarity: 'COMMON', displayName: 'Pierre', icon: '🪨', color: 0x888888,
    attacks: [
      { name: 'Caillou',      kind: 'projectile', cd: 1.5, speed: 18, range: 25, radius: 0.45, damage: 10, slowDuration: 0.5, slowAmount: 0.5, color: 0x888888 },
      { name: 'Heal Mineur',  kind: 'heal',       cd: 8.0, amount: 20, color: 0x55ff88 },
      { name: 'Onde Sismique',kind: 'aoe',        cd: 7.0, radius: 5, damage: 18, stunDuration: 0.5, color: 0x665544 },
    ],
  },

  // ===== UNCOMMON =====
  wind: {
    id: 'wind', rarity: 'UNCOMMON', displayName: 'Vent', icon: '💨', color: 0x66ddff,
    attacks: [
      { name: 'Dash',         kind: 'dash',       cd: 6.0, distance: 8, damageOnTraverse: 5, color: 0x66ddff },
      { name: 'Tornade',      kind: 'aoe',        cd: 10.0, radius: 5, damage: 22, slowDuration: 2, slowAmount: 0.4, color: 0xaaffff },
      { name: 'Bourrasque',   kind: 'projectile', cd: 3.0, speed: 30, range: 28, radius: 0.5, damage: 12, color: 0xeeffff },
    ],
  },
  guard: {
    id: 'guard', rarity: 'UNCOMMON', displayName: 'Gardien', icon: '🛡️', color: 0xffff66,
    attacks: [
      { name: 'Bouclier',     kind: 'buff',       cd: 12.0, buff: 'shield', amount: 50, duration: 5, color: 0xffff66 },
      { name: 'Frappe',       kind: 'projectile', cd: 2.5, speed: 24, range: 25, radius: 0.4, damage: 18, color: 0xffff99 },
      { name: 'Heal',         kind: 'heal',       cd: 9.0, amount: 25, color: 0xaaffaa },
    ],
  },

  // ===== RARE =====
  frost: {
    id: 'frost', rarity: 'RARE', displayName: 'Glace', icon: '❄️', color: 0x88ccff,
    attacks: [
      { name: 'Frost Nova',   kind: 'aoe',        cd: 10.0, radius: 5, damage: 20, slowDuration: 3, slowAmount: 0.5, color: 0x88ccff },
      { name: 'Ice Shard',    kind: 'projectile', cd: 2.0, speed: 26, range: 30, radius: 0.4, damage: 22, slowDuration: 1, slowAmount: 0.4, color: 0xccddff },
      { name: 'Blizzard',     kind: 'aoe',        cd: 14.0, radius: 7, damage: 35, slowDuration: 4, slowAmount: 0.6, color: 0xaaeeff },
    ],
  },
  blood: {
    id: 'blood', rarity: 'RARE', displayName: 'Sang', icon: '🩸', color: 0xcc2266,
    attacks: [
      { name: 'Lifesteal',    kind: 'buff',       cd: 15.0, buff: 'lifesteal', amount: 0.3, duration: 5, color: 0xcc2266 },
      { name: 'Lance Sanglante', kind: 'projectile', cd: 3.0, speed: 24, range: 30, radius: 0.5, damage: 30, color: 0xff3366 },
      { name: 'Soif de Sang', kind: 'aoe',        cd: 12.0, radius: 5, damage: 25, color: 0xaa2244 },
    ],
  },
  storm: {
    id: 'storm', rarity: 'RARE', displayName: 'Foudre', icon: '⚡', color: 0xeeff66,
    attacks: [
      { name: 'Lightning Bolt',kind: 'projectile',cd: 5.0, speed: 38, range: 40, radius: 0.4, damage: 35, color: 0xeeff66 },
      { name: 'Spark',        kind: 'projectile', cd: 1.2, speed: 44, range: 25, radius: 0.3, damage: 12, color: 0xffffaa },
      { name: 'Thunder Dome', kind: 'aoe',        cd: 14.0, radius: 6, damage: 30, stunDuration: 0.6, color: 0xffff44 },
    ],
  },

  // ===== EPIC =====
  berserk: {
    id: 'berserk', rarity: 'EPIC', displayName: 'Berserk', icon: '😡', color: 0xff3300,
    attacks: [
      { name: 'Rage',         kind: 'buff',       cd: 20.0, buff: 'rage', dmgMult: 1.5, speedMult: 1.3, duration: 8, color: 0xff3300 },
      { name: 'Charge',       kind: 'dash',       cd: 8.0, distance: 10, damageOnTraverse: 25, color: 0xff5500 },
      { name: 'Cri de Guerre',kind: 'aoe',        cd: 14.0, radius: 6, damage: 28, stunDuration: 0.8, color: 0xff6622 },
    ],
  },
  shadow: {
    id: 'shadow', rarity: 'EPIC', displayName: 'Ombre', icon: '👻', color: 0x9999ff,
    attacks: [
      { name: 'Invisibilité', kind: 'invisibility', cd: 25.0, duration: 5, color: 0x9999ff },
      { name: 'Frappe Ombre', kind: 'projectile', cd: 4.0, speed: 30, range: 30, radius: 0.4, damage: 32, color: 0x6666cc },
      { name: 'Voile',        kind: 'aoe',        cd: 12.0, radius: 5, damage: 18, slowDuration: 2, slowAmount: 0.5, color: 0x444488 },
    ],
  },
  earthquake_set: {
    id: 'earthquake_set', rarity: 'EPIC', displayName: 'Tellurique', icon: '🌋', color: 0x885522,
    attacks: [
      { name: 'Tremblement',  kind: 'aoe',        cd: 18.0, radius: 8, damage: 40, stunDuration: 1, color: 0x885522 },
      { name: 'Faille',       kind: 'projectile', cd: 5.0, speed: 14, range: 25, radius: 0.7, damage: 28, slowDuration: 1, slowAmount: 0.4, color: 0xaa6633 },
      { name: 'Pic Rocheux',  kind: 'aoe',        cd: 9.0, radius: 4, damage: 22, color: 0x665544 },
    ],
  },

  // ===== LEGENDARY =====
  chronos: {
    id: 'chronos', rarity: 'LEGENDARY', displayName: 'Chronos', icon: '⏳', color: 0x66ffff,
    attacks: [
      { name: 'Time God',     kind: 'time_god',   cd: 60.0, enemySlow: 0.6, slowDuration: 5, healAmount: 30, speedBuff: 1.5, speedDuration: 5, reviveWindow: 5, color: 0x66ffff },
      { name: 'Stase',        kind: 'aoe',        cd: 18.0, radius: 6, damage: 25, slowDuration: 3, slowAmount: 0.7, color: 0xaaeeff },
      { name: 'Heal Temporel',kind: 'heal',       cd: 10.0, amount: 50, color: 0x88ffff },
    ],
  },
  cosmic: {
    id: 'cosmic', rarity: 'LEGENDARY', displayName: 'Cosmique', icon: '☄️', color: 0xff6622,
    attacks: [
      { name: 'Météor',       kind: 'meteor',     cd: 45.0, radius: 10, damage: 80, burnDuration: 3, burnDps: 8, fallDelay: 1.0, color: 0xff6622 },
      { name: 'Pluie d\'Étoiles', kind: 'aoe',    cd: 14.0, radius: 7, damage: 35, color: 0xffaa44 },
      { name: 'Lance Stellaire', kind: 'projectile', cd: 4.0, speed: 36, range: 40, radius: 0.5, damage: 40, color: 0xffeecc },
    ],
  },

  // ===== MYTHIC =====
  reality: {
    id: 'reality', rarity: 'MYTHIC', displayName: 'Réalité Brisée', icon: '🌌', color: 0xff44ff,
    attacks: [
      { name: 'Reality Break',kind: 'reality_break', cd: 90.0, radius: 12, damage: 100, enemyCdLock: 5, invulDuration: 3, dmgBuffMult: 2, dmgBuffDuration: 10, color: 0xff44ff },
      { name: 'Distorsion',   kind: 'aoe',        cd: 20.0, radius: 8, damage: 60, slowDuration: 3, slowAmount: 0.6, color: 0xcc44cc },
      { name: 'Faille Cosmique', kind: 'projectile', cd: 6.0, speed: 32, range: 35, radius: 0.6, damage: 55, color: 0xff88ff },
    ],
  },
};

export const SPELLS_BY_RARITY = {
  COMMON:    ['fire', 'earth'],
  UNCOMMON:  ['wind', 'guard'],
  RARE:      ['frost', 'blood', 'storm'],
  EPIC:      ['berserk', 'shadow', 'earthquake_set'],
  LEGENDARY: ['chronos', 'cosmic'],
  MYTHIC:    ['reality'],
};

export function getSpell(id) { return SPELLS[id] || null; }
export function getAttack(spellId, slot) {
  const s = SPELLS[spellId];
  if (!s) return null;
  return s.attacks[slot] || null;
}
