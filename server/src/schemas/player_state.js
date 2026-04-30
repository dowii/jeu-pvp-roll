// Schéma synchronisé d'un joueur

import { Schema, defineTypes } from '@colyseus/schema';

export class PlayerState extends Schema {
  constructor() {
    super();
    this.pseudo = '';
    this.x = 0; this.y = 0; this.z = 0; this.yaw = 0;
    this.hp = 100;
    this.maxHp = 100;
    this.kills = 0;
    this.coins = 0;
    this.luck = 1.0;
    this.rollCooldown = 0;
    this.maxRollCooldown = 5.0;
    this.moveSpeed = 5.0;
    this.alive = true;
    this.invisible = false;
    this.shieldHp = 0;
    this.equippedSpellId = '';
    // Cooldowns des 3 attaques du spell (synchronisés pour HUD)
    this.atk0Cd = 0;
    this.atk1Cd = 0;
    this.atk2Cd = 0;
  }
}

defineTypes(PlayerState, {
  pseudo: 'string',
  x: 'number', y: 'number', z: 'number', yaw: 'number',
  hp: 'number', maxHp: 'number',
  kills: 'number', coins: 'number',
  luck: 'number',
  rollCooldown: 'number', maxRollCooldown: 'number',
  moveSpeed: 'number',
  alive: 'boolean', invisible: 'boolean',
  shieldHp: 'number',
  equippedSpellId: 'string',
  atk0Cd: 'number', atk1Cd: 'number', atk2Cd: 'number',
});
