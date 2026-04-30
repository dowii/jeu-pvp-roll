# Jeu PvP Roll — Web multijoueur 100% gratuit

Petit jeu multijoueur jouable directement dans le navigateur (Three.js + Colyseus).
Tu partages un lien à tes potes, ils ouvrent → entrent un pseudo → ils jouent. Aucune installation.

## Stack

- **Client** : Three.js (rendu 3D) + Vite (dev server / build)
- **Serveur** : Colyseus (rooms, state authoritative, WebSockets)
- **Sync** : WebSockets natifs via Colyseus
- **Déploiement gratuit** : Vercel (client) + Render.com / Fly.io (serveur)

## Lancer en dev (local)

Pré-requis : **Node.js 20+** installé.

### 1. Installer les dépendances

```bash
cd server
npm install

cd ../client
npm install
```

### 2. Démarrer le serveur Colyseus

Dans un terminal :

```bash
cd server
npm start
```

Tu devrais voir :

```
✅ Serveur Colyseus à l'écoute sur ws://localhost:2567
   Monitoring : http://localhost:2567/colyseus
```

### 3. Démarrer le client Vite

Dans un **autre terminal** :

```bash
cd client
npm run dev
```

Vite démarre sur `http://localhost:5173`.

### 4. Tester en multi (en local)

1. Ouvre `http://localhost:5173` dans **plusieurs onglets** (ou navigateurs).
2. Entre un pseudo, clique "Jouer".
3. Tu vois ton bonhomme + les autres joueurs des autres onglets bouger en temps réel.

Sur le LAN : Vite expose aussi sur l'IP locale (regarde la sortie `npm run dev`),
tu peux ouvrir le client depuis un autre PC du même réseau.

## Contrôles

| Touche             | Action                              |
|--------------------|-------------------------------------|
| `Z` / `Q` / `S` / `D` (ou WASD) | Déplacement       |
| `Espace`           | Saut                                |
| `Shift`            | Sprint                              |
| `Souris`           | Caméra TPS (clic pour activer le pointer lock) |
| `R`                | Roll de spell (cooldown 5s, gagne +1 pièce) — remplace direct le spell équipé |
| `1` / `2` / `3`    | Attaques 1/2/3 du spell équipé (vue FPS, viser avec la souris) |
| `E`                | Shop Pièces (collision avec le marqueur) |
| `B`                | Shop Kills (accessible n'importe où) |
| `Tab` (maintenu)   | Scoreboard |
| `Alt`              | Libérer le curseur |
| `O`                | Ouvrir les **paramètres** (rebinding des touches) |

Toutes les touches sont rebindables via le menu Paramètres (`O`). Les changements sont sauvegardés dans `localStorage`.

## Variables d'environnement

### Client

- `VITE_SERVER_URL` : URL du serveur Colyseus (défaut : `ws://localhost:2567`).
  - En prod sur Vercel, à définir dans les *Project Settings → Environment Variables*
    (ex : `wss://monjeu-server.onrender.com`).

### Serveur

- `PORT` : port d'écoute (défaut 2567 ; Render/Fly l'imposent automatiquement).

## Déploiement (gratuit)

### Client → Vercel

1. Push le repo sur GitHub.
2. Sur Vercel : *New Project* → sélectionne le repo.
3. **Root Directory** : `client` (Vercel détecte Vite automatiquement).
4. Ajoute la variable d'env `VITE_SERVER_URL=wss://<URL_DE_TON_SERVEUR>`.
5. Deploy → tu reçois un lien `https://<projet>.vercel.app`.

### Serveur → Render.com (le plus simple pour démarrer)

1. Sur Render : *New → Web Service* → connecte le repo.
2. **Root Directory** : `server`. Le fichier `render.yaml` est déjà fourni.
3. Free tier : le serveur s'endort après 15min, se réveille en ~30s au premier joueur.
4. Healthcheck : `/health` (déjà branché).
5. Récupère l'URL `https://<ton-app>.onrender.com` → utilise-la (avec `wss://`) côté client.

### Serveur → Fly.io (alternative, plus stable)

```bash
cd server
flyctl launch    # détecte le Dockerfile, choisis le plan free
flyctl deploy
```

## Architecture (résumé)

```
client/                # Vite + Three.js, déployé sur Vercel
  src/
    main.js            # entry, charge le menu puis la scène de jeu
    scenes/menu.js     # écran pseudo
    scenes/game.js     # boucle 3D + connexion serveur + interpolation
    entities/player.js # bonhomme low-poly procédural
    entities/world.js  # map (sol, arbres, tour, cabane, shops)
    input/controls.js  # ZQSD/WASD, souris, pointer lock
    network/colyseus_client.js

server/                # Colyseus, déployé sur Render/Fly
  src/
    index.js           # boot + Express + healthcheck
    rooms/game_room.js # room "game" (jusqu'à 8 joueurs)
    schemas/           # PlayerState, WorldState (sync auto)

shared/                # constantes communes (raretés, spawn points, etc.)
```

## État d'avancement

✅ Étapes 1 à 14 du TODO du prompt :
1. Setup repo
2. Scène Three.js + **vue FPS** + crosshair
3. Map (arbres, tour, cabane, collines, marqueurs shops)
4. Serveur Colyseus (schemas defineTypes)
5. Sync multijoueur
6-7. **Spells = sets thématiques** (1 spell équipé = 3 attaques 1/2/3) + roll qui remplace direct
8. Combat PvP complet (projectiles, cône lance-flammes, AoE, dash, buffs, slow, stun, shield, invul, burn, telegraph méteor, time god revive, reality break)
9. Économie (+1 pièce/roll, +5 pièces/kill)
10. Shop A pièces (collision E) : Luck, Roll Speed, Max HP, Move Speed
11. Shop B kills (touche B partout) : 4 slots, 7 items
12. Tous les sets : Feu, Pierre, Vent, Gardien, Glace, Sang, Foudre, Berserk, Ombre, Tellurique, Chronos, Cosmique, Réalité Brisée
13. **Polish** : scoreboard maintenu (Tab), SFX procéduraux (cast/hit/heal/roll/death/shop), killfeed, **menu Paramètres (O)** avec rebinding des touches persisté en localStorage
14. **Déploiement** : `DEPLOY.md` avec guide pas-à-pas Vercel + Render/Fly

🚧 Reste :
15. Tests avec amis (à faire de ton côté !)

## Notes

- Code commenté en français, architecture modulaire (un fichier par responsabilité).
- Pas de DB : tout le state est en mémoire dans la room Colyseus (volontairement, pour rester sur le free tier et limiter la complexité).
- Validation serveur basique côté `input` : rejet si vitesse > 16 u/s (anti-tp).
