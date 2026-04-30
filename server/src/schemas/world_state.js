// État global de la room : MapSchema des joueurs (clé = sessionId)

import { Schema, MapSchema, defineTypes } from '@colyseus/schema';
import { PlayerState } from './player_state.js';

export class WorldState extends Schema {
  constructor() {
    super();
    this.players = new MapSchema();
    this.tick = 0;
  }
}

defineTypes(WorldState, {
  players: { map: PlayerState },
  tick: 'number',
});
