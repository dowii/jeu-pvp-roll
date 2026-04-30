# Guide de déploiement (gratuit)

Tu pousses ton repo sur GitHub, puis :
- **Client** sur Vercel (free)
- **Serveur** sur Render.com (free) ou Fly.io (free, plus stable)

---

## 0. Pré-requis

- Compte GitHub avec ton repo poussé
- Compte gratuit Vercel (https://vercel.com)
- Compte gratuit Render (https://render.com) **ou** Fly.io (https://fly.io)

```
cd jeu_pvp_roll_web
git init
git add .
git commit -m "init"
# crée un repo sur GitHub puis :
git remote add origin git@github.com:<toi>/<repo>.git
git push -u origin main
```

---

## 1. Déployer le serveur — option A : Render.com

Render lit le fichier `server/render.yaml` automatiquement.

1. https://dashboard.render.com → **New +** → **Blueprint**.
2. Connecte ton repo GitHub. Render détecte `server/render.yaml`.
3. Clique **Apply** → un service "jeu-pvp-roll-server" est créé sur le plan gratuit.
4. Quand le déploiement se termine, note l'URL : `https://jeu-pvp-roll-server.onrender.com`.
5. Vérifie : ouvre `https://<ton-url>/health` → tu dois voir `{"status":"ok",...}`.

⚠️ **Free tier Render** : le serveur s'endort après 15 min sans trafic. Le premier joueur qui se connecte attendra ~30s pour le réveil. Pour mitiger : lancer un ping périodique (cf. plus bas).

---

## 1bis. Déployer le serveur — option B : Fly.io (plus stable)

Pas de sleep, mais nécessite le CLI flyctl.

```
# Installer flyctl (Windows PowerShell)
iwr https://fly.io/install.ps1 -useb | iex

cd server
flyctl auth signup           # ou login
flyctl launch --no-deploy    # détecte le Dockerfile
# Choisis : nom unique, région proche (cdg/fra), pas de Postgres, pas de Redis
flyctl deploy
```

À la fin, l'URL est `https://<ton-app>.fly.dev`. Healthcheck idem.

---

## 2. Déployer le client sur Vercel

1. https://vercel.com/new → importe ton repo GitHub.
2. **Root Directory** : `client`
3. Vercel détecte Vite. Garde les paramètres par défaut (build : `npm run build`, output : `dist`).
4. **Variables d'environnement** :
   - `VITE_SERVER_URL` = `wss://jeu-pvp-roll-server.onrender.com` (ou ton URL Fly)
     ⚠️ Bien `wss://` (pas `https://`), c'est du WebSocket sécurisé.
5. Deploy → tu reçois `https://<projet>.vercel.app`.

---

## 3. Anti-sleep Render (optionnel)

Si tu restes sur Render free, tu peux lancer un cron externe pour pinger le serveur toutes les 10 min :

- https://cron-job.org (gratuit) → ajoute un job qui pinge `https://<ton-url>/health` toutes les 10 minutes.
- Ça suffit à empêcher le sleep tant que le service externe ping.

---

## 4. Vérification

1. Ouvre l'URL Vercel dans 2 onglets / navigateurs.
2. Entre 2 pseudos différents.
3. Vous devriez vous voir, vous tirer dessus, ouvrir les shops, etc.

Si ça plante :
- Console DevTools (F12) côté client → cherche les erreurs WebSocket
- `https://<server>/colyseus` → page de monitoring Colyseus, montre les rooms actives

---

## 5. Mettre à jour le jeu

```
git add .
git commit -m "patch"
git push
```

- Vercel et Render redéploient automatiquement à chaque push sur `main`.
- Pour Fly.io : `flyctl deploy` depuis `server/`.

---

## 6. Limites du free tier

| Service | Free tier | Limite | Mitigation |
|---------|-----------|--------|------------|
| Vercel  | 100 GB bandwidth / mois | Largement suffisant pour un jeu entre potes | — |
| Render  | 750 h / mois (1 service 24/7), sleep après 15min | Wake-up ~30s | Cron-job.org ping |
| Fly.io  | 3 VM 256 MB shared, 160 GB bandwidth | Pas de sleep | — |

Aucune carte bleue requise pour les 3.
