# Audit ft_transcendence — Plan de corrections

> Audit réalisé le 2026-09-27 sur la branche `chore/remove-ngrok` (commit `dc5d755`).
> Sources croisées : sujet `transcendence.pdf` (v21.2), evaluation sheet
> (42evalhub.com/common/fttranscendence), lecture du code, tests live dans Chrome
> (console F12 ouverte) sur `https://localhost` avec 2 comptes simultanés.
>
> Légende preuves : **[L]** reproduit en live · **[C]** constaté à la lecture du code.
> Légende priorités : 🔴 **P0** = rejet du projet ou module à 0 · 🟠 **P1** = pénalisant en
> soutenance (dont console F12) · 🟡 **P2** = finition.

---

## Sommaire

1. [Verdict](#1-verdict)
2. [Tableau récapitulatif](#2-tableau-récapitulatif)
3. [Marche à suivre détaillée — P0](#3-marche-à-suivre-détaillée--p0)
4. [Marche à suivre détaillée — P1 (console F12 & sécurité visible)](#4-marche-à-suivre-détaillée--p1-console-f12--sécurité-visible)
5. [Marche à suivre détaillée — P2](#5-marche-à-suivre-détaillée--p2)
6. [Estimation des modules](#6-estimation-des-modules)
7. [Ce qui fonctionne déjà](#7-ce-qui-fonctionne-déjà)
8. [Checklist de validation finale](#8-checklist-de-validation-finale)

---

## 1. Verdict

En l'état, **la soutenance échoue** :

- pas de pages Privacy Policy / Terms of Service → rejet explicite du sujet (III.2) ;
- README non conforme au chapitre VI et sans liste de modules → l'évaluateur ne peut pas
  compter les points ;
- un seul message socket malformé met tout le site en 502 jusqu'à intervention manuelle ;
- module « Standard user management » à 0 (pas d'upload d'avatar).

Tout est corrigeable. Ordre conseillé : **1 → 2 → 3 → 9 → 4 → 5 → 6 → 14 → 10/11/12/13 → 15 → 7/8 → 16 → reste**.

  1. Lance npm install dans backend/ et frontend/, ou reconstruis Docker (make). Ton node_modules local est en retard, et les migrations doivent être appliquées à ta base.
  2. Supprimer son compte ne redemande pas le mot de passe. C'est un choix assumé dans le code,permanent) | [L] | `backend/src/game.ts`, `backend/Dockerfile` | 3 h |
| 4 | 🔴 P0 | `JWT_SECRET` / `POSTGRES_PASSWORD` identiques au `.env.example` public | [L] | `.env`, `.env.example`, `index.ts` | 30 min |
| 5 | 🔴 P0 | Pas d'upload d'avatar ; `PUT /avatar` accepte n'importe quelle chaîne | [L] | backend auth, `ProfileModal.tsx` | 4-5 h |
| 6 | 🔴 P0 | Validation backend absente (types, email, mot de passe, username) | [L] | `auth.controller.ts`, `auth.service.ts`, `Login.tsx` | 2 h |
| 7 | 🔴 P0 | Scores / stats / classement falsifiables par le client | [C] | `stats.controller.ts:101`, `game.ts` | 4-6 h |
| 8 | 🔴 P0 | `rejoin_game` ne vérifie pas l'appartenance à la party | [C] | `game.ts:904` | 30 min |
| 9 | 🟠 P1 F12 | App servie en mode dev : tout le code source lisible (onglet Sources) | [L] | `frontend/Dockerfile`, `backend/Dockerfile`, `nginx/https.conf`, compose | 3 h |
| 10 | 🟠 P1 F12 | Erreurs Prisma + stack traces renvoyées au navigateur | [L] | `auth.controller.ts:12`, `index.ts` | 1-2 h |
| 11 | 🟠 P1 F12 | `console.log` de debug dans le code | [L] | `Lobby.tsx:118`, `Dragon.ts:200,203` | 15 min |
| 12 | 🟠 P1 F12 | Réponses 4xx « attendues » affichées en rouge dans la console | [L] | flux login / register / amis / verify | 1-2 h |
| 13 | 🟠 P1 F12 | En-têtes qui trahissent la stack, pas de CSP, CORS `*` | [L] | `nginx/https.conf`, `index.ts:34,39` | 1 h |
| 14 | 🟠 P1 | Hitboxes de debug Phaser visibles en jeu | [L] | `frontend/src/game/debug.ts:7` | 5 min |
| 15 | 🟠 P1 | Aucun rate limiting sur l'authentification | [C] | `routes/auth.ts`, `verification.service.ts` | 1 h |
| 16 | 🟠 P1 | Lobby cassé en mobile, nav absente, pas de contrôle tactile | [L] | `Lobby.css`, `FriendsPanel.css`, `HomeNav` | 3-4 h |
| 17 | 🟠 P1 | CSS pur (« Plain CSS alone is not sufficient » selon la fiche) | [C] | frontend | décision d'équipe |
| 18 | 🟠 P1 | Lobby bloqué (« Party not found ») après une reconnexion socket | [L] | `Lobby.tsx` | 1 h |
| 19 | 🟠 P1 | `.env.example` incomplet ; register renvoie 409 si l'email échoue | [C] | `.env.example`, `auth.service.ts:55` | 45 min |
| 20 | 🟠 P1 | Départ de l'hôte = fin de partie pour tous (risque module Remote players) | [L] | `game.ts:1941,2011,2270` | 2-3 h |
| 21 | 🟠 P1 | ESLint : 3 erreurs, 2 warnings | [C] | `FriendsPanel.tsx:72`, `InvitePlayersModal.tsx:49-66`, `LeaderboardModal.tsx:22` | 30 min |
| 22 | 🟡 P2 | Identifiants DB en dur dans le script `studio` | [C] | `backend/package.json:9` | 5 min |
| 23 | 🟡 P2 | Username injecté sans échappement dans l'email HTML | [C] | `mail.service.ts:23` | 10 min |
| 24 | 🟡 P2 | Onglet oublié = compte bloqué (« already connected elsewhere ») | [L] | `auth.service.ts:31,99` | 1 h |
| 25 | 🟡 P2 | Recherche `%`/`_` non échappés ; ids `1.5` acceptés ; énumération via `/verify` | [L] | `auth.service.ts:88`, controllers, `verification.service.ts` | 30 min |
| 26 | 🟡 P2 | Accessibilité : bouton mute sans label, modales sans `role="dialog"` ni focus trap | [L] | `MuteButton.tsx`, `Modal.tsx` | 1 h |
| 27 | 🟡 P2 | Code mort + fichiers internes commités | [C] | voir détail | 30 min |
| 28 | 🟡 P2 | Pseudo distant affiché en miroir ; « Play! » ignore le 1er clic | [L] | `RemotePlayer.ts`, `HomeNav` | 1 h |
| 29 | 🟡 P2 | Petites incohérences API / UI | [L]/[C] | voir détail | 1 h |

---

## 3. Marche à suivre détaillée — P0

### 1. Privacy Policy & Terms of Service 🔴

**Constat [L]** : le footer (`HomeFooter.tsx`) ne contient qu'un lien GitHub. `https://localhost/privacy`
et `/terms` affichent la page d'accueil (fallback SPA). Le sujet : *« Missing or inadequate Privacy
Policy/Terms of Service pages will result in project rejection. »*

**Étapes**
1. `frontend/src/App.tsx:10` : étendre le type `type Screen = "home" | "login" | "party" | "privacy" | "terms"`.
2. `App.tsx:14` (initialiseur de `useState<Screen>`) : lire `window.location.pathname` pour que
   `/privacy` et `/terms` s'affichent directement et après F5 (nginx renvoie déjà `index.html`).
3. Créer `frontend/src/screens/PrivacyPolicy.tsx` et `TermsOfService.tsx`, **en anglais, contenu réel** :
   - **Privacy** : données collectées (email, username, hash bcrypt du mot de passe, avatar, bio,
     statistiques et historique de parties, relations d'amitié, messages de chat — gardés en mémoire,
     non persistés —, identifiant GitHub en cas d'OAuth) ; finalité de chaque donnée ; durée de
     conservation ; sous-traitants (Mailtrap pour l'email de vérification, GitHub pour OAuth) ; stockage
     du token en `sessionStorage`, pas de cookie de tracking ; droits (accès, rectification,
     suppression) et contact ; mesures de sécurité (HTTPS, hash bcrypt).
   - **Terms** : conditions d'accès, responsabilités liées au compte, usages interdits (triche,
     harcèlement dans le chat, usurpation), contenu utilisateur (pseudo, bio, messages), suspension,
     limitation de responsabilité, évolution des conditions, contact.
4. Liens : dans `HomeFooter.tsx`, sous le formulaire d'inscription (« By signing up you accept the
   Terms of Service and Privacy Policy »), et dans le lobby. Mettre l'URL à jour via
   `history.pushState` à l'ouverture, `popstate` pour le bouton retour.

**Test** : ouvrir `https://localhost/privacy` directement → la page s'affiche ; F5 → idem ; bouton
précédent → retour à l'accueil.

---

### 2. README (chapitre VI) 🔴

**Constat [L]** : 40 lignes, titre « ft_transendence » (faute), seulement les commandes `make` et des
notes HTTPS/GitHub. L'évaluateur lit la liste des modules dans le README.

**Contenu obligatoire (en anglais)**
- **Ligne 1 exacte, en italique** :
  `*This project has been created as part of the 42 curriculum by <login1>, <login2>, <login3>, <login4>, <login5>.*`
- **Description** : nom du projet (Zeldou), objectif, fonctionnalités clés.
- **Instructions** : prérequis avec versions (Docker, Docker Compose, make), remplissage du `.env`
  champ par champ, `make up`, URL, acceptation du certificat auto-signé.
- **Resources** : documentation utilisée + **paragraphe sur l'usage de l'IA** (quelles tâches,
  quelles parties du projet).
- **Team Information** : pour chaque membre, rôle (PO / PM / Tech Lead / Developer) + responsabilités.
- **Project Management** : organisation (répartition, réunions), outils (GitHub Issues…), canaux
  (Discord…).
- **Technical Stack** : front, back, base de données **avec justification du choix de PostgreSQL**,
  autres librairies, justification des choix majeurs.
- **Database Schema** : diagramme ou description des tables, relations, champs clés et types.
- **Features List** : fonctionnalité · membre(s) · description.
- **Modules** : tableau Major/Minor, points, **total**, justification, implémentation, membre(s).
  Ne revendiquer que ce qui passe réellement chaque puce du sujet (voir §6).
- **Individual Contributions** : détail par personne + difficultés rencontrées et solutions.
- Corriger la faute du titre.

---

### 3. Crash du serveur par un socket malformé 🔴

**Constat [L]** : connecté avec n'importe quel compte, `socket.emit('join_party', { code: 1 })`
→ `TypeError: code.toUpperCase is not a function` (`game.ts:666`) → `uncaughtException` →
`process.exit(1)` (`index.ts:27-31`). **nodemon** capte la sortie et affiche
`app crashed - waiting for file changes` : Docker ne redémarre rien, tout le site reste en **502**.
Même défaut de typage dans quasiment tous les handlers (`rejoin_game:905`, destructuration de
payload `undefined`, etc.). Le commentaire de `index.ts:27` (« Docker le relancera ») est faux.

**Étapes**
1. En tête de `registerGameHandlers` (`game.ts`), créer un wrapper et remplacer chaque `socket.on(`
   par `on(` :
   ```ts
   const on = (ev: string, fn: (p: any, ack?: any) => void) =>
     socket.on(ev, (p: unknown, ack?: unknown) => {
       try {
         fn(p && typeof p === 'object' ? p : {}, typeof ack === 'function' ? ack : undefined)
       } catch (e) {
         console.error(`[socket:${ev}]`, e)
       }
     })
   ```
2. Ajouter une **garde de type** en tête de chaque handler, par ex. pour `join_party` :
   `if (typeof code !== 'string' || !/^[A-Z0-9]{4,8}$/i.test(code)) return`.
   Handlers concernés (lignes actuelles) : 665, 711, 728, 746, 767, 801, 811, 904, 1030, 1061,
   1073, 1083, 1197, 1208, 1223, 1232, 1404, 1433, 1480, 1513, 1528, 1546, 1570, 1587, 1646, 1658,
   1677, 1686, 1700, 1897, 1906.
   - nombres : `Number.isFinite(x)` + bornes ;
   - chaînes : longueur max ;
   - tableaux (`boss_fire.patches`) : `Array.isArray` + taille max.
3. Handlers `async` (`invite_to_party` l.767, `getFriendIds` dans `index.ts:54`) : `try/catch` interne.
4. Infra : en production, backend lancé par `node dist/index.js` (voir #9) pour qu'une sortie de
   process déclenche le `restart: unless-stopped` de Docker.
5. Corriger le commentaire de `index.ts:27`.

**Test** : depuis un client socket authentifié, émettre `join_party {code:1}`, `join_party` sans
payload, `rejoin_game` avec `null`, `chat_message` avec `42` → le backend doit toujours répondre
200 sur `/api/stats/public/ranking`.

---

### 4. Secrets 🔴

**Constat [L]** : comparaison par hash — `JWT_SECRET` et `POSTGRES_PASSWORD` du `.env` réel sont
**identiques** aux valeurs du `.env.example` commité. N'importe qui peut forger un JWT
`{ userId: X }` et prendre n'importe quel compte (HTTP et sockets).

**Étapes**
1. Chaque membre génère ses propres valeurs : `openssl rand -base64 48` pour `JWT_SECRET` et
   `POSTGRES_PASSWORD`.
2. `.env.example` : laisser les valeurs **vides** avec un commentaire (`JWT_SECRET=  # openssl rand -base64 48`).
3. `index.ts` au démarrage : quitter avec un message clair si `JWT_SECRET` est absent, fait moins de
   32 caractères ou vaut l'ancien placeholder.
4. ⚠ Le mot de passe Postgres d'un volume existant ne change pas tout seul : `make clean` (efface la
   base) ou `ALTER USER … PASSWORD …`.
5. Conséquence normale : tous les tokens existants deviennent invalides → reconnexion.

---

### 5. Upload d'avatar 🔴

**Constat [L]** : le profil ne propose que 8 images prédéfinies (aucun `<input type="file">`).
Le module Major « Standard user management » exige *« Users can upload an avatar »* → **0 point**.
En plus, `PUT /api/auth/avatar` a accepté une URL externe (`https://example.com/track.png`) et une
chaîne de 50 Ko (réponses 200).

**Étapes backend**
1. Ajouter `multer`. Route `POST /api/auth/avatar/upload` protégée par `authMiddleware`.
2. Limite 2 Mo ; MIME autorisés `image/png`, `image/jpeg`, `image/webp` **et** vérification des
   magic bytes du buffer (le MIME envoyé par le client est falsifiable).
3. Nom de fichier généré côté serveur : `<userId>-<crypto.randomUUID()>.<ext>`, stocké dans un volume
   Docker `uploads/avatars` (à déclarer dans `docker-compose.yml`).
4. Supprimer l'ancien fichier uploadé de l'utilisateur quand il en envoie un nouveau.
5. Servir via nginx : `location /uploads/avatars/ { alias /…/uploads/avatars/; autoindex off; }`.
6. `PUT /avatar` existant : n'accepter que `^/avatars/avatar[1-8]\.png$` ou le chemin uploadé
   appartenant à l'utilisateur.

**Étapes frontend (`ProfileModal.tsx`)**
1. Bouton « Upload » + `<input type="file" accept="image/png,image/jpeg,image/webp">`.
2. Vérification taille/type avant envoi, aperçu, indicateur de chargement, message d'erreur.
3. Conserver les 8 avatars par défaut ; `avatar1.png` reste l'avatar par défaut à l'inscription.

**Tests** : `.txt` renommé en `.png` → refusé ; fichier de 5 Mo → refusé ; PNG valide → visible dans
le profil, la liste d'amis, le lobby et en jeu.

---

### 6. Validation backend des formulaires 🔴

**Constat [L]**
- `POST /auth/register` avec `username: 12345` → erreur Prisma complète (409) ; pas de politique de
  mot de passe côté serveur (le front exige 10 car. + majuscule + chiffre, `Login.tsx:9-14`) ; pas de
  format d'email ; pas de charset de username.
- La longueur du username n'est vérifiée que côté serveur, et renvoyée en **409** au lieu de 400.
- Bio : 50 caractères côté front, troncature silencieuse à 100 côté back (`auth.service.ts:75`).
- Login : champ email en `type="text"`, pas de validation de format côté front.

**Étapes**
1. Créer `backend/src/lib/validate.ts` avec des règles **identiques au front** :
   - email : `typeof === 'string'`, `trim().toLowerCase()`, ≤ 254 caractères,
     `^[^\s@]+@[^\s@]+\.[^\s@]+$` ;
   - username : `^[A-Za-z0-9_-]{3,15}$` ;
   - mot de passe : 10 à **72** caractères (bcrypt ignore au-delà de 72 octets), ≥ 1 majuscule,
     ≥ 1 chiffre ;
   - code de vérification : `^\d{6}$` ;
   - bio : chaîne ≤ 50 caractères → **rejeter** au-delà, ne pas tronquer.
2. L'appeler dans `register`, `login`, `verifyEmail`, `resendVerification`, `setBio`, `setAvatar`.
   En cas d'échec : **400** + message fixe.
3. Normaliser l'email en minuscules à l'inscription **et** au login (aujourd'hui `A@x.com` et
   `a@x.com` sont deux comptes différents).
4. Front `Login.tsx` : ajouter la regex username avant le `fetch` ; passer le champ email du login en
   `type="email"`.

**Test** : `curl` avec `username: 12345`, `email: {}`, `password: "a"`, JSON malformé → toujours un
400 propre, jamais de texte Prisma.

---

### 7. Intégrité des scores et du classement 🔴

**Constat [C]**
- `POST /api/stats/run` (`stats.controller.ts:101-127`) accepte `result: "CLEARED"`, `score`,
  `enemiesKilled`… envoyés par le client, sans limite de répétition.
- `enemy_hit` crée tout `enemyId` inconnu (`game.ts` ~l.1106) → points infinis avec des ids inventés.
- `drop_collect` avec des `dropId` inventés et `type: 'coin'` → +15 pts par émission (l.1700-1733).
- `survival_wave { wave: 1e9 }` sans contrôle d'autorité (l.1480-1501).
- `scene_change` `{ scene: 'HouseScene', data: { fromDungeon5: true } }` émis par n'importe qui →
  victoire + bonus de temps (l.1393) ; idem `princess_reached` (l.1887).

**Étapes**
1. `/stats/run` : ne plus accepter de score client. Solution conseillée : faire passer la survie solo
   par une party d'un joueur côté socket (le serveur suit déjà vagues et kills en multi).
   Alternative : `POST /stats/run/start` → `runId` + `startedAt` côté serveur ; soumission unique par
   `runId` ; score et vague plafonnés selon la durée réelle.
2. `enemy_hit` : refuser tout `enemyId` que le serveur n'a pas enregistré (spawn autorité).
3. `drop_collect` : refuser tout `dropId` non enregistré par le serveur à la mort de l'ennemi.
4. `survival_wave` : accepter seulement de `authoritySocketId` et seulement si `wave === current + 1`.
5. `scene_change` / `princess_reached` : victoire accordée seulement par l'autorité, et seulement si la
   scène précédente est bien le dernier donjon.

**Test** : rejouer ces `emit` frauduleux → le classement ne bouge pas.

---

### 8. `rejoin_game` sans contrôle d'appartenance 🔴

**Constat [C]** : `game.ts:904` retrouve la party par son code et y fait entrer le socket sans vérifier
que l'utilisateur en faisait partie. Code de 4 caractères (`generateCode`, l.526, `Math.random`) →
entrée dans une partie en cours, contournement de la limite de 4 joueurs.

**Étapes**
1. Au `start_game`, enregistrer `party.memberUserIds = new Set<number>(…)`.
2. `rejoin_game` : `if (!party.memberUserIds.has(userId)) return`.
3. `generateCode` : `crypto.randomInt` et 6 caractères.

---

## 4. Marche à suivre détaillée — P1 (console F12 & sécurité visible)

> Objectif : rien d'exploitable ni d'interne ne doit apparaître dans les onglets **Console**,
> **Sources** et **Network** de F12. Le détail des erreurs reste dans `docker logs`, jamais dans le
> navigateur.

### 9. Build de production 🟠

**Constat [L]** : le frontend est servi par le serveur **Vite dev** et le backend par
**nodemon/ts-node**. Conséquences visibles :
- `https://localhost/src/screens/Login.tsx`, `/vite.config.ts`, `/package.json` renvoient le code
  source **en clair, commentaires compris** (onglet Sources) ;
- la console affiche `[vite] connecting…`, `[vite] connected.` et « Download the React DevTools ».

**Étapes**
1. `frontend/Dockerfile` en multi-stage : étape 1 `npm ci && npm run build` ; étape 2 copie de
   `dist/` dans une image nginx (ou dans le conteneur nginx existant).
2. `nginx/https.conf` : remplacer `proxy_pass http://frontend:5173` par
   `root /usr/share/nginx/html; try_files $uri $uri/ /index.html;` (garder `game.html` accessible).
3. **Ne pas** activer `build.sourcemap` dans `vite.config.ts` (désactivé par défaut, le laisser ainsi).
4. Backend : étape `npm run build` (tsc) puis `CMD ["node", "dist/index.js"]` ; `NODE_ENV=production`
   dans `docker-compose.yml` ; retirer le bind mount `./backend:/app/backend` en production.
5. Garder le mode dev dans un `docker-compose.dev.yml` + règle `make dev`. `make up` = production
   (c'est ce que lance l'évaluateur).

**Test** : F12 → Sources ne montre que `assets/*.js` minifiés ; `curl -k https://localhost/src/App.tsx`
renvoie `index.html` ; plus aucun message `[vite]` en console.

---

### 10. Aucune fuite d'erreur interne 🟠

**Constat [L]**
- `POST /api/auth/login` avec `{"email":{"contains":"@"}}` → message Prisma complet avec le chemin
  `/app/backend/src/services/auth.service.ts:15`.
- JSON malformé → page HTML avec **stack trace** Express.
- `GET /api/auth/users/99999999999` et `/api/stats/history/99999999999?mode=SOLO` → 500 + stack
  Prisma (dépassement d'entier 32 bits).

**Étapes**
1. `auth.controller.ts:12` : supprimer `errorMessage(e)` renvoyé tel quel. Créer
   `class AppError extends Error { constructor(public status: number, public publicMessage: string) }`,
   lancée par les services pour les cas métier. Tout le reste : `console.error` serveur + réponse
   `500 {"error":"Internal server error"}`.
2. Fin de `index.ts`, handler global à 4 arguments :
   ```ts
   app.use((err: any, req: Request, res: Response, next: NextFunction) => {
     if (err?.type === 'entity.parse.failed')
       return res.status(400).json({ error: 'Invalid JSON' })
     console.error(err)
     res.status(500).json({ error: 'Internal server error' })
   })
   ```
3. Tous les paramètres `:id` / `:userId` : `/^\d+$/.test(raw)` puis `Number(raw) <= 2147483647`,
   sinon 400 (couvre `1.5` et `99999999999`).

**Test** : les requêtes ci-dessus ne renvoient plus jamais `prisma`, `/app/backend`, ni stack.

---

### 11. `console.log` de debug 🟠

**Constat [L]** : `players: Array(n)` s'affiche à chaque mise à jour du lobby.

**Étapes**
1. Supprimer `frontend/src/screens/Lobby.tsx:118` et `frontend/src/game/entities/Dragon.ts:200,203`.
2. `frontend/eslint.config.js` : `'no-console': ['error', { allow: ['error'] }]`, et n'utiliser
   `console.error` que pour de vraies erreurs.
3. Les logs backend (`index.ts:46,59,88`, `game.ts`) restent dans `docker logs` → invisibles côté
   navigateur, OK.

---

### 12. Lignes rouges 4xx dans la console 🟠

**Constat [L]** : Chrome affiche automatiquement toute réponse HTTP 4xx/5xx en rouge dans la console
(ex. `POST https://localhost/api/auth/login 401 (Unauthorized)`), même si le code la gère. Or
l'évaluateur teste justement des entrées invalides console ouverte.

**Étapes**
1. Pour les échecs **attendus** (mauvais identifiants, email/username déjà pris, mauvais code de
   vérification, utilisateur introuvable à l'ajout d'ami, « already connected ») : répondre
   **200 `{ ok: false, error: "…" }`**. Entorse REST volontaire → la mentionner dans le README.
2. Adapter les appelants qui testent `res.ok` : `Login.tsx`, `FriendsPanel.tsx`,
   `InvitePlayersModal.tsx`.
3. Ne jamais appeler `/auth/me` ou `/stats/*` avec un token expiré : au démarrage, décoder `exp`
   (`lib/jwt.ts`) et purger le token s'il est expiré.

**Test** : F12 → Console avec **Preserve log** coché, dérouler toute la checklist du §8 → zéro ligne
rouge, zéro ligne jaune.

---

### 13. En-têtes HTTP (onglet Network) 🟠

**Constat [L]** : réponses avec `Server: nginx/1.30.5`, `X-Powered-By: Express`,
`Access-Control-Allow-Origin: *` ; aucun en-tête de sécurité ; `http://localhost` → connexion
refusée (pas de redirection).

**Étapes**
1. nginx : `server_tokens off;`.
2. nginx (`server` 443) :
   ```nginx
   add_header Strict-Transport-Security "max-age=31536000" always;
   add_header X-Content-Type-Options "nosniff" always;
   add_header Referrer-Policy "strict-origin-when-cross-origin" always;
   add_header Content-Security-Policy "default-src 'self'; connect-src 'self' wss:; img-src 'self' data: https://avatars.githubusercontent.com; frame-ancestors 'none'" always;
   ```
   Ajuster la CSP après test (polices Google → `font-src`/`style-src`, styles inline).
3. Express : `app.disable('x-powered-by')` ; CORS `origin: process.env.FRONTEND_URL` au lieu de `'*'`
   dans `cors()` (`index.ts:34`) **et** dans l'option `cors` de Socket.IO (`index.ts:39`).
4. Redirection HTTP → HTTPS : `server { listen 80; return 301 https://$host$request_uri; }` et
   publier le port 80 dans `docker-compose.yml`.

---

### 14. Hitboxes de debug Phaser 🟠

**Constat [L]** : rectangles bleus/roses autour de tous les objets en jeu (`debug.ts:7` :
`export const DEBUG = true`).

**Étape** : `export const DEBUG = import.meta.env.DEV && false;` (toujours `false` en production).

---

### 15. Rate limiting 🟠

**Constat [C]** : aucune limite sur `login`, `register`, `verify`, `resend`. Chaque renvoi de code
remet `verificationAttempts` à 0 (`verification.service.ts:26`).

**Étapes**
1. `express-rate-limit` + `app.set('trust proxy', 1)` (backend derrière nginx).
2. Limites : `/login` 5/min par IP **et** par email ; `/register` 5/h par IP ; `/verify` 10/15 min ;
   `/resend` 3/h par email.
3. Ne plus remettre les tentatives à zéro à chaque renvoi : plafond global par fenêtre de temps.

---

### 16. Responsive 🟠

**Constat [L]** (simulation 390×844) : le panneau amis déborde hors écran à gauche (« END REQUEST »,
« EQUESTS » tronqués) et recouvre le lobby ; les 4 emplacements de joueurs se chevauchent ; sur
l'accueil mobile, les liens de navigation disparaissent sans menu burger ; le jeu n'a aucun contrôle
tactile.

**Étapes**
1. `Lobby.css` + `FriendsPanel.css`, `@media (max-width: 768px)` : panneau amis en tiroir ouvert par
   un bouton (ou empilé au-dessus du lobby) ; slots en `grid-template-columns: repeat(2, 1fr)`.
2. `HomeNav` : menu burger sous 768 px.
3. `game.html` : si `matchMedia('(pointer: coarse)').matches` → message « Keyboard required » (ou
   joystick virtuel).

**Test** : DevTools → Device toolbar en 390×844, 768×1024, 1920×1080 → aucun scroll horizontal,
aucun texte coupé.

---

### 17. « CSS framework or styling solution » 🟠

**Constat [C]** : CSS pur + variables (`styles/theme.css`). La fiche : *« Plain CSS alone is not
sufficient. »*

**Décision d'équipe**
- (a) migrer vers **CSS Modules** (natif Vite) ou **Tailwind** ;
- (b) documenter dans le README le design system existant (tokens de `theme.css`, composants
  `RpgButton`, `RpgInput`, `Panel`, `Modal`) comme « custom styling solution ». Moins coûteux mais
  contestable.

---

### 18. Lobby bloqué après reconnexion 🟠

**Constat [L]** : après un redémarrage du backend, le lobby affiche « Party not found » et
« Only the host can change the mode » alors que le joueur est seul et hôte ; le bouton Play
disparaît ; seul un F5 débloque.

**Étapes** (`Lobby.tsx`) : sur l'erreur « Party not found » ou sur l'événement `connect` qui suit une
coupure → vider `lobbyCodeRef` et l'état local de party, puis ré-émettre `create_party`.

**Test** : `docker restart transcendance_backend` pendant qu'on est dans le lobby → lobby à nouveau
jouable sans F5.

---

### 19. `.env.example` et inscription 🟠

**Constat [C]** : `.env.example` ne contient pas `MAILTRAP_TOKEN`, `MAIL_FROM_EMAIL`,
`MAIL_FROM_NAME` (utilisés par `docker-compose.yml:38-40`) ni `HOST_IP`. Sur un clone neuf,
`sendMail` échoue **après** la création du compte → réponse 409, compte créé mais non vérifié.

**Étapes**
1. Ajouter ces variables (vides + commentaire) ; retirer `NGROK_TOKEN` / `NGROK_URL` du `.env`.
2. `auth.service.ts:55` : si `sendMail` échoue, renvoyer `201 { needsVerification: true, mailFailed: true }`
   et laisser l'écran de vérification proposer « Resend ». Jamais de 409 pour un compte créé.

---

### 20. Départ de l'hôte 🟠

**Constat [L]** : quand l'hôte quitte (ou ne revient pas après le sursis de déconnexion), la partie est
fermée pour tous (`closeParty(io, party, 'host_left')`, `game.ts:1941,2011`). C'est un choix assumé
(le dialogue de l'hôte le dit), mais c'est opposable pour le module Remote players (*« Handle …
disconnections gracefully »*).
**Constat [C]** : en lobby, `leaveCurrentParty` (`game.ts:2270`) met à jour `ownerSocketId` mais pas
`ownerUserId` → le nouvel hôte perd son rôle après la navigation vers `game.html`, plus personne ne
pilote les ennemis.

**Étapes**
1. Remplacer `closeParty` par une **migration d'hôte** : `ownerUserId`, `ownerSocketId` et
   `authoritySocketId` passent au joueur suivant + émission `authority_changed` (déjà écouté par
   `game-main.tsx`).
2. `leaveCurrentParty` : mettre aussi à jour `ownerUserId`.
3. Adapter le texte du dialogue de l'hôte (`game-main.tsx:211`).

**Test** : l'hôte quitte en pleine partie → l'autre joueur continue, les ennemis bougent toujours.

---

### 21. ESLint 🟠

**Constat [C]** (`npm run lint` dans le conteneur frontend) :
- `FriendsPanel.tsx:72` : set-state-in-effect → sortir le `setState` de l'effet ;
- `InvitePlayersModal.tsx:49` : `loadFriends` utilisé avant sa déclaration → le déclarer avant, en
  `useCallback` ; corriger les dépendances l.50 et l.66 (warnings exhaustive-deps) ;
- `LeaderboardModal.tsx:22` : only-export-components → déplacer l'export non-composant dans un autre
  fichier.

**Test** : `npm run lint` → 0 problème ; `tsc` back et front → 0 erreur (déjà le cas).

---

## 5. Marche à suivre détaillée — P2

### 22. Identifiants DB en dur 🟡
`backend/package.json:9` : `"studio": "prisma studio"` et laisser `prisma.config.ts` lire
`DATABASE_URL` depuis l'environnement.

### 23. Injection HTML dans l'email 🟡
`mail.service.ts:23` : échapper `& < > " '` dans `username` avant interpolation (défense en profondeur,
en plus de la regex du #6).

### 24. Session unique qui bloque le compte 🟡
**Constat [L]** : un onglet oublié (ou reconnecté automatiquement par Socket.IO) bloque toute
connexion ailleurs avec « This account is already connected elsewhere », sans moyen d'en sortir.
**Étape** : au lieu de refuser (`auth.service.ts:31,99`), déconnecter l'ancienne session :
`io.in(getSocketIds(userId)).disconnectSockets(true)` + événement `session_replaced` côté client →
retour au login avec un message.

### 25. Recherche, ids, énumération 🟡
**Constat [L]** : `GET /api/auth/search?q=%25%25` renvoie tous les utilisateurs (jokers SQL non
échappés) ; `/api/auth/users/1.5` renvoie l'utilisateur 1 ; `POST /auth/verify` répond `already`
pour un email déjà vérifié (révèle qui est inscrit, contrairement au commentaire du code).
**Étapes** : échapper `%` et `_` dans `searchUsersByUsername` (`auth.service.ts:88`) ; validation
d'id stricte (voir #10) ; `checkCode` renvoie `'invalid'` au lieu de `'already'`.

### 26. Accessibilité 🟡
- `MuteButton.tsx` : `aria-label="Mute"` / `"Unmute"`.
- `components/ui/Modal.tsx` : `role="dialog"`, `aria-modal="true"`, `aria-labelledby`, fermeture par
  Échap, piège de focus, retour du focus sur le bouton d'origine.

### 27. Nettoyage 🟡
- Supprimer : `frontend/src/lib/mockProfile.ts`, `MOCK_CHARACTERS` (`types.ts:64`),
  `frontend/src/game/prompt_char.txt`.
- Modèles Prisma `Weapon` / `UserWeapon` jamais utilisés → les retirer (migration) ou les justifier.
- Colonne `User.isOnline` jamais mise à jour (`/me` renvoie toujours `false`) → la retirer.
- **Décision d'équipe** : `SECU.md` et `ERRORS.md` décrivent vos failles à l'évaluateur → tout
  corriger ou les sortir du repo.
- Git : répartition déséquilibrée (~50 % des commits pour un membre), quelques messages pauvres
  (« dede », « bug fix ») → soigner les prochains messages.

### 28. À reproduire à la main 🟡
- **Pseudo en miroir [L]** : en jeu, le pseudo d'un coéquipier s'est affiché inversé (« ammag_ap »
  pour « qa_gamma »). Aucun flip sur le label dans `RemotePlayer.ts:201` → vérifier si un parent ou
  `mirrorFlipOffset.ts` applique une échelle négative.
- **« Play! » [L]** : le bouton de la nav ignore le premier clic juste après le chargement de la page
  (observé 3 fois).

### 29. Divers 🟡
- `Login.tsx:263` : texte « Code envoyé à » en français dans une UI anglaise.
- `friends.controller.ts:22` : deux demandes d'ami croisées simultanées → erreur Prisma P2002 en 500
  au lieu de 409.
- Nav connectée : les liens passent sur 2 lignes à 960 px de large.
- Pas de routage : l'URL reste `/privacy` même une fois dans le lobby (réglé par le #1).
- Blocage non appliqué au chat global/party (utile seulement si le module Advanced chat est revendiqué).
- Les parties abandonnées (hôte parti) n'apparaissent pas dans l'historique : à documenter ou à
  enregistrer comme défaite.

---

## 6. Estimation des modules

| Module | Type | Verdict actuel | Condition pour le valider |
|---|---|---|---|
| Frameworks front + back (React + Express) | Major | ✅ 2 | — |
| ORM (Prisma) | Minor | ✅ 1 | — |
| OAuth 2.0 (GitHub) | Minor | ✅ 1 | vraies clés GitHub dans `.env` le jour J |
| Web-based game | Major | ✅ 2 | — |
| Multiplayer 3+ | Major | ✅ 2 | tester à 3-4 joueurs avant la soutenance |
| Real-time WebSockets | Major | ⚠️ 2 | corriger #3 (crash) |
| User interaction (chat, profil, amis) | Major | ⚠️ 2 | — (chat basique suffisant) |
| Remote players | Major | ⚠️ 2 | #18 et #20 |
| Standard user management | Major | ❌ 0 | #5 (upload d'avatar) |
| Game statistics & match history | Minor | ⚠️ 0-1 | #7 + achievements/progression |
| Game customization | Minor | ⚠️ 0-1 | vrais réglages de partie |
| Gamification | Minor | ❌ 0 | 3 éléments parmi achievements, XP, badges… |
| Advanced chat | Minor | ❌ 0 | blocage, persistance, indicateur de frappe… |

**Total réaliste aujourd'hui : 12 à 16 points** selon la sévérité de l'évaluateur. Avec #3, #5, #18
et #20 corrigés : **~18 points**, marge confortable au-dessus des 14.

---

## 7. Ce qui fonctionne déjà

Testé en live, à ne pas casser :

- inscription / login avec messages d'erreur ; hash bcrypt ; JWT invalide ou `alg: none` refusé ;
- amis en temps réel : demande, acceptation, pastille en ligne, retrait et blocage depuis le profil ;
- invitations de party en temps réel ;
- chat global et party : HTML échappé (pas de XSS), anti-flood, 200 caractères max ;
- synchronisation des déplacements entre joueurs ; retour dans la partie après F5 ;
- bio non vulnérable au XSS ; limite nginx 413 sur un corps de 2 Mo ;
- `state` + `nonce` OAuth GitHub vérifiés (`invalid_state` sur un state forgé) ;
- pages d'accueil et de login sans erreur JavaScript en console ;
- `tsc` back et front : 0 erreur.

---

## 8. Checklist de validation finale

À dérouler **en équipe** avant la soutenance, dans les conditions de l'évaluateur.

- [ ] `git clone` dans un dossier vide → copie du `.env` → `make up` → tout démarre sans intervention.
- [ ] F12 ouvert, **Preserve log** coché dans Console **et** Network, puis parcours complet :
  - [ ] accueil → Privacy Policy → Terms of Service (liens du footer + accès direct par URL + F5) ;
  - [ ] inscription invalide : champs vides, XSS `<img src=x onerror=alert(1)>`, `' OR 1=1--`,
        300 caractères, email sans `@`, mot de passe faible ;
  - [ ] inscription valide → code de vérification (faux code, puis bon code) ;
  - [ ] mauvais login → bon login ;
  - [ ] profil : upload d'avatar invalide puis valide, bio (limite de longueur) ;
  - [ ] amis : ajout, acceptation, statut en ligne, suppression, blocage ;
  - [ ] chat global et party ; invitation ; partie à 3 joueurs ; F5 en jeu ; départ de l'hôte ;
        fin de partie ; historique ; classement ;
  - [ ] déconnexion.
- [ ] **Zéro ligne rouge ou jaune** dans la console sur tout le parcours.
- [ ] Aucune réponse réseau contenant `prisma`, `/app/`, `node_modules` ou une stack trace.
- [ ] Onglet Sources : uniquement `assets/*.js` minifiés, aucun `.tsx`.
- [ ] En-têtes : ni `X-Powered-By`, ni version de nginx ; CSP et HSTS présents.
- [ ] Rejouer les attaques socket et API de ce document → backend toujours en 200, classement
      inchangé.
- [ ] Responsive vérifié en 390×844, 768×1024 et 1920×1080.
- [ ] README relu : chaque module revendiqué correspond point par point au sujet, total ≥ 14.
