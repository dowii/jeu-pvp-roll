// Room "game" : jusqu'à 8 joueurs, FFA
// Single equipped spell, 3 attaques par spell.

import pkg from 'colyseus';
const { Room } = pkg;

import { WorldState } from '../schemas/world_state.js';
import { PlayerState } from '../schemas/player_state.js';
import { rollSpell } from '../logic/roll_system.js';
import {
  castAttack, tickCombat, createCombatState, snapshotProjectiles, snapshotCones,
  getSpeedMultiplier,
} from '../logic/combat.js';
import {
  applyBonusesToPlayer, initShopStateForPlayer,
  tryBuyCoinUpgrade, tryBuyKillItem, shopSnapshotForPlayer,
} from '../logic/shop_logic.js';

const SPAWN_POINTS = [
  { x: -50, z: -50 }, { x: 50, z: -50 },
  { x: -50, z: 50 },  { x: 50, z: 50 },
  { x: 0, z: -60 },   { x: 0, z: 60 },
  { x: -60, z: 0 },   { x: 60, z: 0 },
];

const SHOP_COINS_POS = { x: -15, z: -25 };

const MAX_PLAYERS = 8;
const TICK_HZ = 20;
const MAX_SPEED_HARD_CAP = 35;
const COIN_PER_ROLL = 1;

export class GameRoom extends Room {
  onCreate(options) {
    this.maxClients = MAX_PLAYERS;
    this.setState(new WorldState());
    this.combat = createCombatState();
    this.lastPos = new Map();

    // ===== INPUT =====
    this.onMessage('input', (client, msg) => {
      const p = this.state.players.get(client.sessionId);
      if (!p || !p.alive) return;
      const now = Date.now();
      const prev = this.lastPos.get(client.sessionId);
      if (prev) {
        const dt = Math.max((now - prev.t) / 1000, 0.001);
        const dist = Math.hypot(msg.x - prev.x, msg.z - prev.z);
        const mult = getSpeedMultiplier(this.combat, client.sessionId);
        const allowed = (p.moveSpeed * 1.7 * Math.max(0.3, mult)) + 4;
        if (dist / dt > Math.min(allowed, MAX_SPEED_HARD_CAP)) return;
      }
      this.lastPos.set(client.sessionId, { x: msg.x, z: msg.z, t: now });
      if (typeof msg.x === 'number') p.x = clamp(msg.x, -100, 100);
      if (typeof msg.y === 'number') p.y = clamp(msg.y, -2, 50);
      if (typeof msg.z === 'number') p.z = clamp(msg.z, -100, 100);
      if (typeof msg.yaw === 'number') p.yaw = msg.yaw;
    });

    // ===== ROLL : remplace le spell équipé direct =====
    this.onMessage('roll', (client) => {
      const p = this.state.players.get(client.sessionId);
      if (!p || !p.alive) return;
      if (p.rollCooldown > 0) {
        client.send('roll_denied', { reason: 'cooldown', left: p.rollCooldown });
        return;
      }
      const result = rollSpell(p.luck);
      if (!result) { client.send('roll_denied', { reason: 'no_spell_available' }); return; }
      p.rollCooldown = p.maxRollCooldown;
      p.coins += COIN_PER_ROLL;

      // Remplacement direct
      p.equippedSpellId = result.spellId;
      p._attackCd = [0, 0, 0];
      client.send('roll_result', { spellId: result.spellId, rarity: result.rarity });
    });

    // ===== CAST (slot = index attaque 0/1/2 du spell équipé) =====
    this.onMessage('cast', (client, msg) => {
      const p = this.state.players.get(client.sessionId);
      if (!p) return;
      const slot = Number(msg?.slot);
      if (!Number.isInteger(slot) || slot < 0 || slot > 2) return;
      const res = castAttack(this, this.combat, client.sessionId, slot, {
        yaw: typeof msg.yaw === 'number' ? msg.yaw : p.yaw,
        pitch: typeof msg.pitch === 'number' ? msg.pitch : 0,
      });
      if (!res.ok) client.send('cast_denied', { reason: res.reason, slot });
    });

    // ===== SHOPS =====
    this.onMessage('shop_open', (client, msg) => {
      const p = this.state.players.get(client.sessionId);
      if (!p) return;
      const which = msg?.which;
      if (which === 'coins') {
        const d = Math.hypot(p.x - SHOP_COINS_POS.x, p.z - SHOP_COINS_POS.z);
        if (d > 4) { client.send('shop_denied', { reason: 'too_far', which }); return; }
      } else if (which !== 'kills') return;
      // kills : accessible partout
      client.send('shop_data', { which, snapshot: shopSnapshotForPlayer(p) });
    });

    this.onMessage('shop_buy_coin', (client, msg) => {
      const p = this.state.players.get(client.sessionId);
      if (!p) return;
      const d = Math.hypot(p.x - SHOP_COINS_POS.x, p.z - SHOP_COINS_POS.z);
      if (d > 4) { client.send('shop_denied', { reason: 'too_far', which: 'coins' }); return; }
      const res = tryBuyCoinUpgrade(p, String(msg?.upgradeId || ''));
      client.send('shop_result', { which: 'coins', res, snapshot: shopSnapshotForPlayer(p) });
    });

    this.onMessage('shop_buy_kill', (client, msg) => {
      const p = this.state.players.get(client.sessionId);
      if (!p) return;
      // Pas de check distance pour le shop kills : accessible partout
      const res = tryBuyKillItem(p, String(msg?.itemId || ''));
      client.send('shop_result', { which: 'kills', res, snapshot: shopSnapshotForPlayer(p) });
    });

    this.setSimulationInterval((dt) => this.update(dt / 1000), 1000 / TICK_HZ);
  }

  update(dt) {
    this.state.tick++;
    for (const [sid, p] of this.state.players) {
      if (p.rollCooldown > 0) p.rollCooldown = Math.max(0, p.rollCooldown - dt);
      const eff = this.combat.effects.get(sid);
      p.invisible = !!(eff && eff.invis);
      p.shieldHp = (eff && eff.shield) ? Math.round(eff.shield.amount) : 0;
      // Sync les CDs des attaques pour HUD
      const cds = p._attackCd || [0, 0, 0];
      p.atk0Cd = cds[0] || 0;
      p.atk1Cd = cds[1] || 0;
      p.atk2Cd = cds[2] || 0;
    }
    tickCombat(this, this.combat, dt);

    const projSnap = snapshotProjectiles(this.combat);
    const coneSnap = snapshotCones(this.combat);
    if (projSnap.length > 0 || coneSnap.length > 0) {
      this.broadcast('proj_state', { projs: projSnap, cones: coneSnap });
    }
  }

  onJoin(client, options) {
    const pseudo = sanitizePseudo(options?.pseudo);
    const player = new PlayerState();
    player.pseudo = pseudo;
    const spawn = SPAWN_POINTS[Math.floor(Math.random() * SPAWN_POINTS.length)];
    player.x = spawn.x; player.y = 0; player.z = spawn.z;
    player.equippedSpellId = '';
    player._attackCd = [0, 0, 0];
    initShopStateForPlayer(player);
    applyBonusesToPlayer(player);
    player.hp = player.maxHp;
    this.state.players.set(client.sessionId, player);
    this.lastPos.set(client.sessionId, { x: player.x, z: player.z, t: Date.now() });
    console.log(`[room ${this.roomId}] join ${pseudo} (${client.sessionId}) — ${this.state.players.size} joueur(s)`);
  }

  async onLeave(client, consented) {
    const p = this.state.players.get(client.sessionId);
    const pseudo = p?.pseudo || '?';
    if (!consented) {
      try { await this.allowReconnection(client, 30); return; } catch (e) {}
    }
    this.state.players.delete(client.sessionId);
    this.lastPos.delete(client.sessionId);
    this.combat.pendingRespawns.delete(client.sessionId);
    this.combat.effects.delete(client.sessionId);
    console.log(`[room ${this.roomId}] leave ${pseudo} (${client.sessionId}) — ${this.state.players.size} joueur(s)`);
  }

  onDispose() { console.log(`[room ${this.roomId}] disposed`); }
}

function clamp(v, min, max) { return Math.min(max, Math.max(min, v)); }
function sanitizePseudo(s) {
  if (typeof s !== 'string') return 'Joueur';
  return s.trim().slice(0, 16).replace(/[<>]/g, '') || 'Joueur';
}
