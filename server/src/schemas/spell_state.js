// Squelette d'un spell équipé / actif (réservé pour usage futur)

import { Schema, defineTypes } from '@colyseus/schema';

export class SpellState extends Schema {
  constructor() {
    super();
    this.id = '';
    this.rarity = 'COMMON';
    this.cooldownLeft = 0;
  }
}

defineTypes(SpellState, {
  id: 'string',
  rarity: 'string',
  cooldownLeft: 'number',
});
