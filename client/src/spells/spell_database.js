// Mirror UI client : nom du set + 3 attaques avec leur icône/CD/couleur

import { RARITIES } from '../../../shared/constants.js';

export const SPELL_DB = {
  fire: { id: 'fire', displayName: 'Feu', rarity: 'COMMON', icon: '🔥',
    attacks: [
      { name: 'Fireball', icon: '🔥', cd: 2.0 },
      { name: 'Lance-Flammes', icon: '🌶️', cd: 4.0 },
      { name: 'Explosion', icon: '💥', cd: 6.0 },
    ] },
  earth: { id: 'earth', displayName: 'Pierre', rarity: 'COMMON', icon: '🪨',
    attacks: [
      { name: 'Caillou', icon: '🪨', cd: 1.5 },
      { name: 'Heal Mineur', icon: '💚', cd: 8.0 },
      { name: 'Onde Sismique', icon: '🌍', cd: 7.0 },
    ] },
  wind: { id: 'wind', displayName: 'Vent', rarity: 'UNCOMMON', icon: '💨',
    attacks: [
      { name: 'Dash', icon: '💨', cd: 6.0 },
      { name: 'Tornade', icon: '🌪️', cd: 10.0 },
      { name: 'Bourrasque', icon: '🌬️', cd: 3.0 },
    ] },
  guard: { id: 'guard', displayName: 'Gardien', rarity: 'UNCOMMON', icon: '🛡️',
    attacks: [
      { name: 'Bouclier', icon: '🛡️', cd: 12.0 },
      { name: 'Frappe', icon: '⚔️', cd: 2.5 },
      { name: 'Heal', icon: '💚', cd: 9.0 },
    ] },
  frost: { id: 'frost', displayName: 'Glace', rarity: 'RARE', icon: '❄️',
    attacks: [
      { name: 'Frost Nova', icon: '❄️', cd: 10.0 },
      { name: 'Ice Shard', icon: '🧊', cd: 2.0 },
      { name: 'Blizzard', icon: '🌨️', cd: 14.0 },
    ] },
  blood: { id: 'blood', displayName: 'Sang', rarity: 'RARE', icon: '🩸',
    attacks: [
      { name: 'Lifesteal', icon: '🩸', cd: 15.0 },
      { name: 'Lance Sanglante', icon: '🗡️', cd: 3.0 },
      { name: 'Soif de Sang', icon: '💢', cd: 12.0 },
    ] },
  storm: { id: 'storm', displayName: 'Foudre', rarity: 'RARE', icon: '⚡',
    attacks: [
      { name: 'Lightning Bolt', icon: '⚡', cd: 5.0 },
      { name: 'Spark', icon: '✨', cd: 1.2 },
      { name: 'Thunder Dome', icon: '🌩️', cd: 14.0 },
    ] },
  berserk: { id: 'berserk', displayName: 'Berserk', rarity: 'EPIC', icon: '😡',
    attacks: [
      { name: 'Rage', icon: '😡', cd: 20.0 },
      { name: 'Charge', icon: '🐂', cd: 8.0 },
      { name: 'Cri de Guerre', icon: '📣', cd: 14.0 },
    ] },
  shadow: { id: 'shadow', displayName: 'Ombre', rarity: 'EPIC', icon: '👻',
    attacks: [
      { name: 'Invisibilité', icon: '👻', cd: 25.0 },
      { name: 'Frappe Ombre', icon: '🗡️', cd: 4.0 },
      { name: 'Voile', icon: '🌫️', cd: 12.0 },
    ] },
  earthquake_set: { id: 'earthquake_set', displayName: 'Tellurique', rarity: 'EPIC', icon: '🌋',
    attacks: [
      { name: 'Tremblement', icon: '🌋', cd: 18.0 },
      { name: 'Faille', icon: '⛰️', cd: 5.0 },
      { name: 'Pic Rocheux', icon: '🪨', cd: 9.0 },
    ] },
  chronos: { id: 'chronos', displayName: 'Chronos', rarity: 'LEGENDARY', icon: '⏳',
    attacks: [
      { name: 'Time God', icon: '⏳', cd: 60.0 },
      { name: 'Stase', icon: '⏸️', cd: 18.0 },
      { name: 'Heal Temporel', icon: '💚', cd: 10.0 },
    ] },
  cosmic: { id: 'cosmic', displayName: 'Cosmique', rarity: 'LEGENDARY', icon: '☄️',
    attacks: [
      { name: 'Météor', icon: '☄️', cd: 45.0 },
      { name: "Pluie d'Étoiles", icon: '🌠', cd: 14.0 },
      { name: 'Lance Stellaire', icon: '🌟', cd: 4.0 },
    ] },
  reality: { id: 'reality', displayName: 'Réalité Brisée', rarity: 'MYTHIC', icon: '🌌',
    attacks: [
      { name: 'Reality Break', icon: '🌌', cd: 90.0 },
      { name: 'Distorsion', icon: '🌀', cd: 20.0 },
      { name: 'Faille Cosmique', icon: '💫', cd: 6.0 },
    ] },
};

export function getSpellInfo(id) { return SPELL_DB[id] || null; }
export function rarityStyle(rarity) {
  const r = RARITIES[rarity];
  return r ? { color: r.color, name: r.name } : { color: '#aaa', name: rarity };
}
