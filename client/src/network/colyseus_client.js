// Wrapper minimal autour de colyseus.js
// - connect(serverUrl, pseudo) -> Room
// - Émet onPlayerJoin / onPlayerLeave / onPlayerUpdate via callbacks

import { Client } from 'colyseus.js';

export async function connectToServer(serverUrl, pseudo) {
  const client = new Client(serverUrl);
  // joinOrCreate("game") : crée la room "game" si elle n'existe pas, sinon on s'y joint
  const room = await client.joinOrCreate('game', { pseudo });
  return room;
}

// Helper : envoie périodiquement notre position au serveur
// Appelé par la boucle de jeu, pas par cette fonction.
export function sendInput(room, input) {
  room.send('input', input);
}
