// Boot serveur Colyseus
// - Express pour la page de monitoring (optionnelle)
// - Transport WebSocket
// - Enregistre la room "game"
// Tourne par défaut sur le port 2567 (PORT env override possible pour Render/Fly)

import http from 'http';
import express from 'express';
import cors from 'cors';
import colyseusPkg from 'colyseus';
const { Server } = colyseusPkg;
import wsPkg from '@colyseus/ws-transport';
const { WebSocketTransport } = wsPkg;
import monitorPkg from '@colyseus/monitor';
const { monitor } = monitorPkg;

import { GameRoom } from './rooms/game_room.js';

const PORT = Number(process.env.PORT) || 2567;

const app = express();
// CORS ouvert : indispensable si client et serveur sont sur des domaines différents (Vercel <-> Render)
app.use(cors());

// Endpoint de healthcheck (utile pour Render/Fly et pour le ping anti-sleep)
app.get('/', (req, res) => res.send('OK — jeu PvP Roll server'));
app.get('/health', (req, res) => res.json({ status: 'ok', time: Date.now() }));

// Monitoring Colyseus accessible sur /colyseus
app.use('/colyseus', monitor());

const httpServer = http.createServer(app);

const gameServer = new Server({
  transport: new WebSocketTransport({ server: httpServer }),
});

// Enregistrement de la room
gameServer.define('game', GameRoom);

gameServer.listen(PORT).then(() => {
  console.log(`✅ Serveur Colyseus à l'écoute sur ws://localhost:${PORT}`);
  console.log(`   Monitoring : http://localhost:${PORT}/colyseus`);
});
