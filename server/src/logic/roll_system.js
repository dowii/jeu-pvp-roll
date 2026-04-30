// Roll de dé : choisit une rareté pondérée par les probas de base, modulées
// par la stat Luck du joueur, puis tire un spell aléatoire dans cette rareté.
//
// Règle Luck (clarifiée à partir du prompt) :
//   - probabilité de base (Common 50, Uncommon 25, Rare 15, Epic 7, Legendary 2.5, Mythic 0.5)
//   - chaque point de Luck au-dessus de 1 ajoute +1 point de pourcentage
//     répartis sur Rare/Epic/Legendary/Mythic (proportionnellement à leurs poids
//     d'origine), pris sur Common.
//   - on clamp Common à un minimum de 5% pour ne jamais le supprimer totalement.

import { SPELLS_BY_RARITY } from '../spells/spell_definitions.js';

const BASE_PROBA = {
  COMMON:    50,
  UNCOMMON:  25,
  RARE:      15,
  EPIC:      7,
  LEGENDARY: 2.5,
  MYTHIC:    0.5,
};

const HIGH_TIERS = ['RARE', 'EPIC', 'LEGENDARY', 'MYTHIC'];

function buildWeightedTable(luck) {
  const luckBonus = Math.max(0, luck - 1); // points de Luck au-delà du baseline
  const table = { ...BASE_PROBA };
  // Bonus total à transférer (en points de pourcentage)
  let toTransfer = Math.min(luckBonus, table.COMMON - 5);
  if (toTransfer <= 0) return table;
  // Poids relatifs des hauts tiers d'origine
  const totalHigh = HIGH_TIERS.reduce((s, t) => s + BASE_PROBA[t], 0);
  for (const tier of HIGH_TIERS) {
    const share = (BASE_PROBA[tier] / totalHigh) * toTransfer;
    table[tier] += share;
  }
  table.COMMON -= toTransfer;
  return table;
}

function pickRarity(table, rng = Math.random) {
  const total = Object.values(table).reduce((s, v) => s + v, 0);
  let r = rng() * total;
  for (const [tier, w] of Object.entries(table)) {
    r -= w;
    if (r <= 0) return tier;
  }
  return 'COMMON';
}

// Fallback : si aucun spell n'est défini pour la rareté tirée, on rétrograde
// vers la rareté inférieure la plus proche. Utile tant que les tiers > Common
// ne sont pas encore implémentés.
const FALLBACK_ORDER = ['MYTHIC', 'LEGENDARY', 'EPIC', 'RARE', 'UNCOMMON', 'COMMON'];

function pickSpellForRarity(rarity, rng = Math.random) {
  let idx = FALLBACK_ORDER.indexOf(rarity);
  while (idx >= 0 && idx < FALLBACK_ORDER.length) {
    const tier = FALLBACK_ORDER[idx];
    const list = SPELLS_BY_RARITY[tier];
    if (list && list.length > 0) {
      const id = list[Math.floor(rng() * list.length)];
      return { id, rarityResolved: tier };
    }
    idx++; // descend vers une rareté plus accessible
  }
  return null;
}

export function rollSpell(luck, rng = Math.random) {
  const table = buildWeightedTable(luck);
  const rarity = pickRarity(table, rng);
  const result = pickSpellForRarity(rarity, rng);
  if (!result) return null;
  return {
    rarityRolled: rarity,
    rarity: result.rarityResolved,
    spellId: result.id,
  };
}
