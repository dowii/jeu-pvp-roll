// Point d'entrée du client
// - Affiche le menu pseudo
// - Au clic "Jouer", connecte au serveur Colyseus et lance la scène 3D

import { initMenu } from './scenes/menu.js';
import { startGame } from './scenes/game.js';

// URL du serveur Colyseus.
// En dev : ws://localhost:2567
// En prod : surcharge via la variable d'env Vite VITE_SERVER_URL
const SERVER_URL = import.meta.env.VITE_SERVER_URL || 'ws://localhost:2567';

initMenu(async (pseudo) => {
  // Le callback est appelé quand le joueur a entré son pseudo et cliqué "Jouer"
  await startGame({ pseudo, serverUrl: SERVER_URL });
});
