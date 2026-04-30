// Logique combat (autorité serveur). Une "attack" = une des 3 entrées d'un spell set.

import { getAttack } from '../spells/spell_definitions.js';

const SPAWN_POINTS = [
  { x: -50, z: -50 }, { x: 50, z: -50 },
  { x: -50, z: 50 },  { x: 50, z: 50 },
  { x: 0, z: -60 },   { x: 0, z: 60 },
  { x: -60, z: 0 },   { x: 60, z: 0 },
];

const RESPAWN_DELAY = 5;
const COIN_PER_KILL = 5;

let nextProjectileId = 1;
let nextMeteorId = 1;
let nextConeId = 1;

export function createCombatState() {
  return {
    projectiles: new Map(),
    pendingRespawns: new Map(),
    pendingMeteors: new Map(),
    activeCones: new Map(), // id -> { ownerId, x, y, z, dirX, dirZ, range, halfAngle, dps, ttl, color, applied:Map<sid,timer> }
    effects: new Map(),
  };
}

function getEffects(combat, sid) {
  let e = combat.effects.get(sid);
  if (!e) {
    e = { slow: null, stun: null, shield: null, rage: null, lifesteal: null,
          invis: null, invul: null, dmgBuff: null, burn: null, cdLock: null };
    combat.effects.set(sid, e);
  }
  return e;
}

function addEffect(combat, sid, key, value) { getEffects(combat, sid)[key] = value; }

function removeExpired(combat, dt) {
  for (const [, e] of combat.effects) {
    for (const k of Object.keys(e)) {
      const v = e[k];
      if (!v) continue;
      v.ttl -= dt;
      if (v.ttl <= 0) e[k] = null;
    }
  }
}

function applyDamage(combat, players, targetId, amount, attackerId) {
  const target = players.get(targetId);
  if (!target || !target.alive) return { dead: false };
  const eff = getEffects(combat, targetId);
  if (eff.invul) return { dead: false, absorbed: amount };
  let dmg = amount;
  if (eff.shield && eff.shield.amount > 0) {
    const taken = Math.min(eff.shield.amount, dmg);
    eff.shield.amount -= taken;
    dmg -= taken;
    if (eff.shield.amount <= 0) eff.shield = null;
  }
  if (dmg <= 0) return { dead: false };
  target.hp = Math.max(0, target.hp - dmg);
  if (target.hp <= 0) { target.alive = false; return { dead: true, killer: attackerId, dmgFinal: dmg }; }
  return { dead: false, dmgFinal: dmg };
}

export function castAttack(room, combat, casterId, slot, targetData = {}) {
  const caster = room.state.players.get(casterId);
  if (!caster || !caster.alive) return { ok: false, reason: 'dead' };
  const spellId = caster.equippedSpellId;
  if (!spellId) return { ok: false, reason: 'no_spell' };
  const attack = getAttack(spellId, slot);
  if (!attack) return { ok: false, reason: 'no_attack' };

  const effCaster = getEffects(combat, casterId);
  if (effCaster.stun) return { ok: false, reason: 'stunned' };

  caster._attackCd = caster._attackCd || [0, 0, 0];
  if ((caster._attackCd[slot] || 0) > 0) return { ok: false, reason: 'cooldown' };
  caster._attackCd[slot] = attack.cd;

  // Direction de tir : on utilise prioritairement (dx, dy, dz) envoyés par le client
  // (vecteur calculé directement depuis la caméra → robuste, peu importe la convention).
  // Fallback : recompute depuis yaw/pitch.
  let dirX, dirY, dirZ;
  if (typeof targetData.dx === 'number' && typeof targetData.dy === 'number' && typeof targetData.dz === 'number') {
    let len = Math.hypot(targetData.dx, targetData.dy, targetData.dz) || 1;
    dirX = targetData.dx / len;
    dirY = targetData.dy / len;
    dirZ = targetData.dz / len;
  } else {
    const yaw = (typeof targetData.yaw === 'number') ? targetData.yaw : (caster.yaw || 0);
    const pitch = (typeof targetData.pitch === 'number') ? targetData.pitch : 0;
    dirX = Math.sin(yaw) * Math.cos(pitch);
    dirY = Math.sin(pitch);
    dirZ = Math.cos(yaw) * Math.cos(pitch);
  }

  // On joint spellId + slot dans tous les broadcasts pour que le client choisisse le bon VFX
  const ctx = { spellId, slot };
  switch (attack.kind) {
    case 'projectile': {
      const dmgMult = effCaster.rage ? effCaster.rage.dmgMult : 1;
      spawnProjectile(combat, caster, casterId, attack, { dirX, dirY, dirZ, dmgMult, spellId, slot });
      room.broadcast('vfx', { type: 'cast', x: caster.x, y: caster.y + 1.4, z: caster.z, color: attack.color, ...ctx });
      break;
    }
    case 'cone': {
      spawnCone(combat, caster, casterId, attack, { dirX, dirZ, spellId, slot });
      room.broadcast('vfx', { type: 'cast', x: caster.x, y: caster.y + 1.4, z: caster.z, color: attack.color, ...ctx });
      break;
    }
    case 'heal': {
      caster.hp = Math.min(caster.maxHp, caster.hp + attack.amount);
      room.broadcast('vfx', { type: 'heal', target: casterId, ...ctx });
      break;
    }
    case 'aoe': {
      applyAoE(room, combat, caster, casterId, attack);
      room.broadcast('vfx', { type: 'aoe', x: caster.x, y: caster.y + 0.3, z: caster.z, radius: attack.radius, color: attack.color, ...ctx });
      break;
    }
    case 'buff': {
      applyBuff(combat, casterId, attack);
      room.broadcast('vfx', { type: 'buff', target: casterId, color: attack.color, buff: attack.buff, duration: attack.duration, ...ctx });
      break;
    }
    case 'dash': {
      const startX = caster.x, startZ = caster.z;
      applyDash(room, combat, caster, casterId, attack, { dirX, dirZ });
      room.broadcast('vfx', { type: 'dash', target: casterId, color: attack.color, fromX: startX, fromZ: startZ, toX: caster.x, toZ: caster.z, ...ctx });
      break;
    }
    case 'invisibility': {
      addEffect(combat, casterId, 'invis', { ttl: attack.duration });
      room.broadcast('vfx', { type: 'invis_start', target: casterId, ...ctx });
      break;
    }
    case 'meteor': {
      const tx = caster.x + dirX * 12;
      const tz = caster.z + dirZ * 12;
      const id = nextMeteorId++;
      combat.pendingMeteors.set(id, { id, x: tx, z: tz, ownerId: casterId, attack, ttl: attack.fallDelay });
      room.broadcast('vfx', { type: 'meteor_telegraph', id, x: tx, z: tz, radius: attack.radius, ...ctx });
      break;
    }
    case 'time_god': {
      applyTimeGod(room, combat, caster, casterId, attack);
      room.broadcast('vfx', { type: 'time_god', target: casterId, ...ctx });
      break;
    }
    case 'reality_break': {
      applyRealityBreak(room, combat, caster, casterId, attack);
      room.broadcast('vfx', { type: 'reality_break', target: casterId, x: caster.x, y: caster.y + 0.3, z: caster.z, radius: attack.radius, ...ctx });
      break;
    }
    default:
      return { ok: false, reason: 'unsupported_kind' };
  }
  return { ok: true };
}

function spawnProjectile(combat, caster, casterId, attack, opts) {
  const { dirX, dirY, dirZ, dmgMult = 1, spellId = '', slot = 0 } = opts;
  const id = nextProjectileId++;
  combat.projectiles.set(id, {
    id, ownerId: casterId, attackName: attack.name, spellId, slot,
    x: caster.x + dirX * 0.8, y: caster.y + 1.4, z: caster.z + dirZ * 0.8,
    vx: dirX * attack.speed, vy: dirY * attack.speed, vz: dirZ * attack.speed,
    ttl: attack.range / attack.speed,
    radius: attack.radius,
    damage: attack.damage * dmgMult,
    slowDuration: attack.slowDuration || 0,
    slowAmount: attack.slowAmount || 0,
    color: attack.color,
  });
}

function spawnCone(combat, caster, casterId, attack, opts) {
  const { dirX, dirZ, spellId = '', slot = 0 } = opts;
  const id = nextConeId++;
  combat.activeCones.set(id, {
    id, ownerId: casterId, spellId, slot,
    x: caster.x, y: caster.y + 1.4, z: caster.z,
    dirX, dirZ,
    range: attack.range,
    halfAngle: attack.halfAngle,
    dps: attack.damagePerSecond,
    ttl: 0.6,
    burnDuration: attack.burnDuration,
    burnDps: attack.burnDps,
    color: attack.color,
  });
}

function applyAoE(room, combat, caster, casterId, attack) {
  const dmgMult = (getEffects(combat, casterId).rage?.dmgMult) || 1;
  for (const [sid, target] of room.state.players) {
    if (sid === casterId) continue;
    if (!target.alive) continue;
    const dx = target.x - caster.x, dz = target.z - caster.z;
    if (dx * dx + dz * dz <= attack.radius * attack.radius) {
      const res = applyDamage(combat, room.state.players, sid, attack.damage * dmgMult, casterId);
      if (attack.slowDuration) addEffect(combat, sid, 'slow', { ttl: attack.slowDuration, mult: 1 - attack.slowAmount });
      if (attack.stunDuration) addEffect(combat, sid, 'stun', { ttl: attack.stunDuration });
      handleLifesteal(combat, casterId, res.dmgFinal || 0, room.state.players);
      if (res.dead) handleKill(room, combat, casterId, sid);
    }
  }
}

function applyBuff(combat, casterId, attack) {
  if (attack.buff === 'shield') addEffect(combat, casterId, 'shield', { ttl: attack.duration, amount: attack.amount });
  else if (attack.buff === 'rage') addEffect(combat, casterId, 'rage', { ttl: attack.duration, dmgMult: attack.dmgMult, speedMult: attack.speedMult });
  else if (attack.buff === 'lifesteal') addEffect(combat, casterId, 'lifesteal', { ttl: attack.duration, ratio: attack.amount });
}

function applyDash(room, combat, caster, casterId, attack, opts) {
  const { dirX, dirZ } = opts;
  const startX = caster.x, startZ = caster.z;
  caster.x = clamp(caster.x + dirX * attack.distance, -100, 100);
  caster.z = clamp(caster.z + dirZ * attack.distance, -100, 100);
  const sx = caster.x - startX, sz = caster.z - startZ;
  const segLen2 = sx * sx + sz * sz;
  if (segLen2 > 0.001) {
    for (const [sid, target] of room.state.players) {
      if (sid === casterId || !target.alive) continue;
      const tx = target.x - startX, tz = target.z - startZ;
      const t = Math.max(0, Math.min(1, (tx * sx + tz * sz) / segLen2));
      const px = startX + sx * t - target.x;
      const pz = startZ + sz * t - target.z;
      if (Math.hypot(px, pz) < 1.4) {
        const res = applyDamage(combat, room.state.players, sid, attack.damageOnTraverse, casterId);
        handleLifesteal(combat, casterId, res.dmgFinal || 0, room.state.players);
        if (res.dead) handleKill(room, combat, casterId, sid);
      }
    }
  }
}

function applyTimeGod(room, combat, caster, casterId, attack) {
  for (const [sid, t] of room.state.players) {
    if (sid === casterId || !t.alive) continue;
    addEffect(combat, sid, 'slow', { ttl: attack.slowDuration, mult: 1 - attack.enemySlow });
  }
  caster.hp = Math.min(caster.maxHp, caster.hp + attack.healAmount);
  if (caster._attackCd) for (let i = 0; i < caster._attackCd.length; i++) caster._attackCd[i] = 0;
  addEffect(combat, casterId, 'rage', { ttl: attack.speedDuration, dmgMult: 1, speedMult: attack.speedBuff });
  caster._reviveOnDeath = Date.now() + attack.reviveWindow * 1000;
}

function applyRealityBreak(room, combat, caster, casterId, attack) {
  for (const [sid, target] of room.state.players) {
    if (sid === casterId || !target.alive) continue;
    const dx = target.x - caster.x, dz = target.z - caster.z;
    if (dx * dx + dz * dz <= attack.radius * attack.radius) {
      const res = applyDamage(combat, room.state.players, sid, attack.damage, casterId);
      const e = room.state.players.get(sid);
      e._attackCd = e._attackCd || [0, 0, 0];
      for (let i = 0; i < e._attackCd.length; i++) e._attackCd[i] = Math.max(e._attackCd[i] || 0, attack.enemyCdLock);
      addEffect(combat, sid, 'cdLock', { ttl: attack.enemyCdLock });
      if (res.dead) handleKill(room, combat, casterId, sid);
    }
  }
  caster.hp = caster.maxHp;
  addEffect(combat, casterId, 'invul', { ttl: attack.invulDuration });
  addEffect(combat, casterId, 'dmgBuff', { ttl: attack.dmgBuffDuration, dmgMult: attack.dmgBuffMult });
}

function handleLifesteal(combat, attackerId, dmgFinal, players) {
  const e = getEffects(combat, attackerId);
  if (e.lifesteal && dmgFinal > 0) {
    const att = players.get(attackerId);
    if (att) att.hp = Math.min(att.maxHp, att.hp + dmgFinal * e.lifesteal.ratio);
  }
}

export function tickCombat(room, combat, dt) {
  // CD attaques
  for (const [, p] of room.state.players) {
    if (p._attackCd) {
      for (let i = 0; i < p._attackCd.length; i++) {
        if (p._attackCd[i] > 0) p._attackCd[i] = Math.max(0, p._attackCd[i] - dt);
      }
    }
  }
  removeExpired(combat, dt);

  // Burns DoT
  for (const [sid, e] of combat.effects) {
    if (e.burn) {
      e.burn._tickAcc = (e.burn._tickAcc || 0) + dt;
      if (e.burn._tickAcc >= 0.5) {
        e.burn._tickAcc = 0;
        const p = room.state.players.get(sid);
        if (p && p.alive) {
          const res = applyDamage(combat, room.state.players, sid, e.burn.dps * 0.5, e.burn.ownerId);
          if (res.dead) handleKill(room, combat, e.burn.ownerId, sid);
        }
      }
    }
  }

  // Projectiles
  const dead = [];
  for (const [id, p] of combat.projectiles) {
    p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.ttl -= dt;
    if (p.ttl <= 0 || p.y < 0) { dead.push(id); continue; }
    for (const [sid, pl] of room.state.players) {
      if (sid === p.ownerId || !pl.alive) continue;
      const eff = getEffects(combat, sid);
      if (eff.invis) continue;
      const dx = pl.x - p.x, dy = (pl.y + 1) - p.y, dz = pl.z - p.z;
      const r = (p.radius || 0.4) + 0.6;
      if (dx * dx + dy * dy + dz * dz <= r * r) {
        const dmgBuff = (getEffects(combat, p.ownerId).dmgBuff?.dmgMult) || 1;
        const res = applyDamage(combat, room.state.players, sid, p.damage * dmgBuff, p.ownerId);
        if (p.slowDuration > 0) addEffect(combat, sid, 'slow', { ttl: p.slowDuration, mult: 1 - p.slowAmount });
        handleLifesteal(combat, p.ownerId, res.dmgFinal || 0, room.state.players);
        room.broadcast('vfx', { type: 'hit', x: p.x, y: p.y, z: p.z, color: p.color });
        if (res.dead) handleKill(room, combat, p.ownerId, sid);
        dead.push(id); break;
      }
    }
  }
  for (const id of dead) {
    if (combat.projectiles.has(id)) {
      room.broadcast('proj_end', { id });
      combat.projectiles.delete(id);
    }
  }

  // Cônes (lance-flammes) : on update la position de base sur le caster, on inflige des dégâts/sec aux cibles dans le secteur
  const conesDead = [];
  for (const [id, c] of combat.activeCones) {
    const owner = room.state.players.get(c.ownerId);
    if (!owner || !owner.alive) { conesDead.push(id); continue; }
    c.x = owner.x; c.y = owner.y + 1.4; c.z = owner.z;
    c.ttl -= dt;
    if (c.ttl <= 0) { conesDead.push(id); continue; }
    for (const [sid, pl] of room.state.players) {
      if (sid === c.ownerId || !pl.alive) continue;
      const eff = getEffects(combat, sid);
      if (eff.invis) continue;
      const dx = pl.x - c.x, dz = pl.z - c.z;
      const dist = Math.hypot(dx, dz);
      if (dist > c.range || dist < 0.1) continue;
      // angle entre direction du cone et direction vers la cible
      const dot = (dx * c.dirX + dz * c.dirZ) / dist;
      const angle = Math.acos(Math.max(-1, Math.min(1, dot)));
      if (angle <= c.halfAngle) {
        const dmg = c.dps * dt;
        const res = applyDamage(combat, room.state.players, sid, dmg, c.ownerId);
        if (c.burnDuration) {
          addEffect(combat, sid, 'burn', { ttl: c.burnDuration, dps: c.burnDps, ownerId: c.ownerId });
        }
        if (res.dead) handleKill(room, combat, c.ownerId, sid);
      }
    }
  }
  for (const id of conesDead) combat.activeCones.delete(id);

  // Méteors
  for (const [id, m] of combat.pendingMeteors) {
    m.ttl -= dt;
    if (m.ttl <= 0) {
      for (const [sid, target] of room.state.players) {
        if (sid === m.ownerId || !target.alive) continue;
        const dx = target.x - m.x, dz = target.z - m.z;
        if (dx * dx + dz * dz <= m.attack.radius * m.attack.radius) {
          const dmgBuff = (getEffects(combat, m.ownerId).dmgBuff?.dmgMult) || 1;
          const res = applyDamage(combat, room.state.players, sid, m.attack.damage * dmgBuff, m.ownerId);
          addEffect(combat, sid, 'burn', { ttl: m.attack.burnDuration, dps: m.attack.burnDps, ownerId: m.ownerId });
          handleLifesteal(combat, m.ownerId, res.dmgFinal || 0, room.state.players);
          if (res.dead) handleKill(room, combat, m.ownerId, sid);
        }
      }
      room.broadcast('vfx', { type: 'meteor_impact', id, x: m.x, z: m.z, radius: m.attack.radius });
      combat.pendingMeteors.delete(id);
    }
  }

  // Respawns
  for (const [sid, t] of combat.pendingRespawns) {
    const left = t - dt;
    if (left <= 0) { respawn(room, sid); combat.pendingRespawns.delete(sid); }
    else combat.pendingRespawns.set(sid, left);
  }
}

function handleKill(room, combat, killerId, victimId) {
  const killer = room.state.players.get(killerId);
  const victim = room.state.players.get(victimId);
  if (victim && victim._reviveOnDeath && Date.now() <= victim._reviveOnDeath) {
    victim.alive = true; victim.hp = victim.maxHp; victim._reviveOnDeath = 0;
    room.broadcast('vfx', { type: 'revive', target: victimId });
    return;
  }
  if (killer) { killer.kills += 1; killer.coins += COIN_PER_KILL; }
  combat.pendingRespawns.set(victimId, RESPAWN_DELAY);
  combat.effects.delete(victimId);
  room.broadcast('killfeed', { killer: killer?.pseudo || '?', victim: victim?.pseudo || '?' });
}

function respawn(room, sessionId) {
  const p = room.state.players.get(sessionId);
  if (!p) return;
  const sp = SPAWN_POINTS[Math.floor(Math.random() * SPAWN_POINTS.length)];
  p.x = sp.x; p.y = 0; p.z = sp.z;
  p.hp = p.maxHp; p.alive = true;
  room.broadcast('vfx', { type: 'respawn', target: sessionId });
}

export function snapshotProjectiles(combat) {
  const out = [];
  for (const [, p] of combat.projectiles) out.push({ id: p.id, x: p.x, y: p.y, z: p.z, color: p.color, spellId: p.spellId, slot: p.slot });
  return out;
}

export function snapshotCones(combat) {
  const out = [];
  for (const [, c] of combat.activeCones) {
    out.push({ id: c.id, x: c.x, y: c.y, z: c.z, dirX: c.dirX, dirZ: c.dirZ, range: c.range, halfAngle: c.halfAngle, color: c.color, ttl: c.ttl, spellId: c.spellId, slot: c.slot });
  }
  return out;
}

export function getSpeedMultiplier(combat, sessionId) {
  const e = combat.effects.get(sessionId);
  if (!e) return 1;
  let m = 1;
  if (e.slow) m *= e.slow.mult;
  if (e.rage) m *= e.rage.speedMult;
  if (e.stun) m = 0;
  return m;
}

function clamp(v, min, max) { return Math.min(max, Math.max(min, v)); }
