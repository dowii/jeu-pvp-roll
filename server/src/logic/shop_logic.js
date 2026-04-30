// Définit les 2 shops :
//  A) Coin shop : upgrades stats (Luck, Roll Speed, Max HP, Move Speed)
//  B) Kill shop : équipements (casque, torse, bottes, accessoire)
// Toutes les transactions sont validées serveur.

// ===== Shop A : pièces =====
export const COIN_UPGRADES = {
  luck:        { id: 'luck',        label: 'Luck +1',         baseCost: 10, costStep: 5,  cap: 10, effect: { luck: 1 } },
  roll_speed:  { id: 'roll_speed',  label: 'Roll Speed +1',   baseCost: 10, costStep: 5,  cap: 8,  effect: { rollSpeedReduce: 0.5 } },
  max_hp:      { id: 'max_hp',      label: 'Max HP +10',      baseCost: 15, costStep: 10, cap: 10, effect: { maxHp: 10 } },
  move_speed:  { id: 'move_speed',  label: 'Move Speed +0.3', baseCost: 20, costStep: 10, cap: 5,  effect: { moveSpeed: 0.3 } },
};

export function coinUpgradeCost(upgradeId, currentLevel) {
  const u = COIN_UPGRADES[upgradeId];
  if (!u) return Infinity;
  if (currentLevel >= u.cap) return Infinity;
  return u.baseCost + u.costStep * currentLevel;
}

// ===== Shop B : kills =====
export const KILL_ITEMS = {
  lucky_helmet:    { id: 'lucky_helmet',    label: 'Casque chanceux',    cost: 5,  slot: 'head', stats: { luck: 2 } },
  fast_boots:      { id: 'fast_boots',      label: 'Bottes rapides',     cost: 8,  slot: 'feet', stats: { rollSpeed: 2 } },
  iron_armor:      { id: 'iron_armor',      label: 'Armure de fer',      cost: 10, slot: 'body', stats: { maxHp: 30 } },
  gambler_ring:    { id: 'gambler_ring',    label: 'Anneau du parieur',  cost: 15, slot: 'acc',  stats: { luck: 3, maxHp: -10 } },
  legendary_helm:  { id: 'legendary_helm',  label: 'Casque légendaire',  cost: 20, slot: 'head', stats: { luck: 4 } },
  mythic_chest:    { id: 'mythic_chest',    label: 'Plastron mythique',  cost: 25, slot: 'body', stats: { maxHp: 50, luck: 1 } },
  mythic_crown:    { id: 'mythic_crown',    label: 'Couronne mythique',  cost: 30, slot: 'head', stats: { luck: 5, rollSpeed: 5 } },
};

// Initialise les structures persistantes (en mémoire) sur un joueur
export function initShopStateForPlayer(player) {
  if (!player._coinUpgrades) {
    player._coinUpgrades = { luck: 0, roll_speed: 0, max_hp: 0, move_speed: 0 };
  }
  if (!player._equip) {
    player._equip = { head: null, body: null, feet: null, acc: null };
  }
}

// Calcule les bonus cumulés (shop A + équipements) à appliquer sur le joueur
function computeBonuses(player) {
  initShopStateForPlayer(player);
  const bonus = { luck: 0, rollSpeed: 0, maxHp: 0, moveSpeed: 0 };
  // Shop A
  bonus.luck      += (player._coinUpgrades.luck       || 0) * 1;
  bonus.rollSpeed += (player._coinUpgrades.roll_speed || 0) * 1;
  bonus.maxHp     += (player._coinUpgrades.max_hp     || 0) * 10;
  bonus.moveSpeed += (player._coinUpgrades.move_speed || 0) * 0.3;
  // Shop B
  for (const slot of ['head', 'body', 'feet', 'acc']) {
    const itemId = player._equip[slot];
    if (!itemId) continue;
    const item = KILL_ITEMS[itemId];
    if (!item) continue;
    if (item.stats.luck)      bonus.luck      += item.stats.luck;
    if (item.stats.rollSpeed) bonus.rollSpeed += item.stats.rollSpeed;
    if (item.stats.maxHp)     bonus.maxHp     += item.stats.maxHp;
  }
  return bonus;
}

// Applique les bonus calculés au PlayerState (recalcule luck/maxHp/rollCD/speed)
export function applyBonusesToPlayer(player) {
  const baseLuck = 1.0;
  const baseRollCd = 5.0;
  const baseMaxHp = 100;
  const baseSpeed = 5.0;

  const b = computeBonuses(player);
  // Luck: linéaire +1 par point d'upgrade
  player.luck = baseLuck + b.luck;
  // Roll cooldown : -0.5s par level shop A, -0.5s par "rollSpeed" item (donc même unité)
  // Min 1s.
  const rollSpeedReductions = (player._coinUpgrades.roll_speed || 0) + Math.floor(b.rollSpeed * 1);
  // ⚠ on évite de double-compter : rollSpeed item = "+N rollSpeed" vaut N points (=N×0.5s reduce)
  // On recalcule donc proprement à partir de bonus séparés :
  let cd = baseRollCd - 0.5 * (player._coinUpgrades.roll_speed || 0);
  // Items rollSpeed
  let rsItems = 0;
  for (const slot of ['head', 'body', 'feet', 'acc']) {
    const itemId = player._equip[slot];
    if (!itemId) continue;
    rsItems += (KILL_ITEMS[itemId].stats.rollSpeed || 0);
  }
  cd -= 0.5 * rsItems;
  player.maxRollCooldown = Math.max(1, cd);
  // HP max : on conserve le ratio HP courant
  const ratio = player.maxHp > 0 ? (player.hp / player.maxHp) : 1;
  player.maxHp = baseMaxHp + b.maxHp;
  player.hp = Math.min(player.maxHp, Math.max(1, Math.round(ratio * player.maxHp)));
  // Vitesse de marche
  player.moveSpeed = baseSpeed + b.moveSpeed;
}

// ===== Achats (validation serveur) =====

export function tryBuyCoinUpgrade(player, upgradeId) {
  initShopStateForPlayer(player);
  const u = COIN_UPGRADES[upgradeId];
  if (!u) return { ok: false, reason: 'unknown_upgrade' };
  const lvl = player._coinUpgrades[upgradeId] || 0;
  if (lvl >= u.cap) return { ok: false, reason: 'capped' };
  const cost = coinUpgradeCost(upgradeId, lvl);
  if ((player.coins || 0) < cost) return { ok: false, reason: 'not_enough_coins' };
  player.coins -= cost;
  player._coinUpgrades[upgradeId] = lvl + 1;
  applyBonusesToPlayer(player);
  return { ok: true, level: player._coinUpgrades[upgradeId], spent: cost };
}

export function tryBuyKillItem(player, itemId) {
  initShopStateForPlayer(player);
  const item = KILL_ITEMS[itemId];
  if (!item) return { ok: false, reason: 'unknown_item' };
  if ((player.kills || 0) < item.cost) return { ok: false, reason: 'not_enough_kills' };
  // Slot remplacé : pas de remboursement
  player.kills -= item.cost;
  player._equip[item.slot] = itemId;
  applyBonusesToPlayer(player);
  return { ok: true, equipped: { ...player._equip }, spent: item.cost };
}

// Snapshot envoyable au client (pour afficher la grille du shop)
export function shopSnapshotForPlayer(player) {
  initShopStateForPlayer(player);
  const upgrades = {};
  for (const k of Object.keys(COIN_UPGRADES)) {
    const lvl = player._coinUpgrades[k] || 0;
    const u = COIN_UPGRADES[k];
    upgrades[k] = {
      id: k,
      label: u.label,
      level: lvl,
      cap: u.cap,
      cost: lvl >= u.cap ? null : coinUpgradeCost(k, lvl),
    };
  }
  return {
    coins: player.coins,
    kills: player.kills,
    upgrades,
    equip: { ...player._equip },
    items: Object.values(KILL_ITEMS),
  };
}
