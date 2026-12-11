# Mon périmètre soutenance — Infra · BDD · GitHub OAuth · Score

Identités git qui sont MOI : `Nesplee`, `Le N`, `Dimitri N` (dimitri_nguyen@yahoo.fr), `Dimso Ngn`.
% = part des lignes à mon nom selon `git blame` (dernier auteur de chaque ligne).

---

## 1. INFRA (Docker, nginx, Makefile, env)

- [ ] `Makefile` 1-150 — HOST_IP (31-40), HTTPS_PORT (46), cibles up/down/build/logs/re/ps/clean/url — 13 %
- [ ] `docker-compose.yml` 1-89 — postgres 2-19 (port 127.0.0.1 only, healthcheck) · backend 21-50 (pas de port) · frontend 52-64 · nginx 66-84 (seul port exposé) · volumes 86-89 — 79 %
- [ ] `.env.example` 1-41 — BDD 1-7 · HTTPS_PORT 12-16 · JWT 18-20 · Mailtrap 22-28 · GitHub 30-41 — 47 %
- [ ] `.gitattributes` 1-3 — LF forcé sur les .sh — 100 %
- [ ] `.gitignore` l.2 (`.env`)
- [ ] `backend/Dockerfile` 1-25 — node:22-slim, openssl (5-7), npm ci, prisma generate — 99 % (postgresql-client retiré, PR #129)
- [ ] `backend/.dockerignore` 1-4 — 100 %
- [ ] `backend/scripts/docker-entrypoint.sh` 1-27 — lecture .env 7-18 · prisma generate + migrate deploy 20-24 · exec 27 — 77 % (attente pg_isready retirée, PR #129 : c'est `depends_on: service_healthy` du compose qui attend Postgres)
- [ ] `frontend/Dockerfile` 1-12 — 100 %
- [ ] `frontend/.dockerignore` 1-5 — 100 %
- [ ] `nginx/Dockerfile` 1-15 — supprime default.conf (pas de HTTP) — 100 %
- [ ] `nginx/docker-entrypoint.sh` 1-51 — cert auto-signé localhost + IP LAN 25-47, validation IPv4 34-39 — 45 % (⚠ mode Let's Encrypt 13-24 = Alessio)
- [ ] `nginx/https.conf` 1-49 (après PR #130) — map WebSocket 4-7 · SSL 10-12 · headers sécu 15-18 · proxy headers hérités 22-28 · avatar 6M 32-35 · /api/ 37 · /socket.io/ 38 · /uploads/ 42-45 · Vite+HMR 48 — ⚠ règle : aucun proxy_set_header dans une location
- [ ] `README.md` — `## Run` (8+), `### "Your connection is not private"` (22+) — 80 %
- [ ] `backend/src/index.ts` — 17-27 (env + JWT_SECRET) · 46-56 (trust proxy, CORS, limite JSON) · 110-112 (/health du healthcheck)
- [ ] `frontend/vite.config.ts` — 19 (BACKEND_URL) · 22 (IN_DOCKER) · 82-102 (proxy /api, /socket.io, polling) · ⚠ 84 allowedHosts zeldou.online
- [ ] `backend/scripts/studio.js` 1-27 + `backend/package.json:8` — Prisma Studio via 127.0.0.1:5433 (Daniel)
- [ ] `Windows_WSL_Setup.txt` — Isaiah, référencé par le Makefile l.18
- Supprimés par moi : `nginx/default.conf` (dc5d755, retrait ngrok), `backend/scripts/wait-for-postgres.sh` (c67cc22)
- ⚠ Mon `.env` local a `HTTPS_PORT=443` → chez moi `https://localhost` ; à 42 remettre 8443 → `https://localhost:8443`

## 2. BASE DE DONNÉES (PostgreSQL + Prisma)

- [ ] `backend/prisma/schema.prisma` 1-154 — enums 9-23 · Friendship 25-45 · User 47-77 (password? 54, githubId 76) · Match 79-89 · MatchStat 91-132 · Stat 134-154 — 44 %
- [ ] `backend/prisma.config.ts` 1-11 — 36 %
- [ ] `backend/src/lib/prisma.ts` 1-12 — client + adapter pg (Isaiah)
- [ ] `backend/prisma/migrations/migration_lock.toml`
- Migrations écrites par moi :
  - [ ] `20260715060917_init`
  - [ ] `20260731090212_match_stats`
  - [ ] `20260731093721_add_deaths_stat`
  - [ ] `20260731162044_remove_damage_taken`
  - [ ] `20260922171445_drop_stat_userid_unique`
  - [ ] `20260922180000_add_github_id`
  - [ ] `20260923164321_password_optional_for_github_accounts`
  - [ ] `20261011150000_drop_weapon_tables`
- Migrations des autres à savoir expliquer :
  - Daniel : `add_score`, `per_mode_stats`, `survival_multi_mode`, `friendship_unique_pair`, `matchstat_context_only`
  - Alessio : `add_email_verification`, `verification_expiry`, `remove_survival_mode`, `password_reset`, `token_version`
  - Raul : `add_bio_to_user` (rendue idempotente par moi, 14ea547), `remove_unused_weapons_and_isonline`, `account_deletion`, `matchstat_deleted_user_tag`
- Logique BDD avancée :
  - [ ] `backend/src/services/match.service.ts:117-163` — transaction unique match + lignes + Stat, retry sur FK (197128c)
  - [ ] `backend/src/services/match.service.ts:173-189` — INSERT … ON CONFLICT … GREATEST() (anti lost-update)
  - [ ] `backend/src/services/auth.service.ts:191-213` — deleteAccount, anonymisation MatchStat (deletedUserId)
  - [ ] `backend/src/services/userLookup.ts:10-12` + `backend/src/lib/validate.ts` (escapeLike) — email insensible à la casse, `%`/`_` échappés (c81b2e1)

## 3. GITHUB LOGIN (OAuth)

- [ ] `backend/src/routes/auth.github.ts` 1-162 — 77 %
  - rate limit 18-21 · vérif origine (Referer HTTPS + localhost/IP privée) 26-73
  - `GET /github` 75-103 · `GET /github/callback` 105-160 (state, échange code, refus 2e session 143-148)
- [ ] `backend/src/services/auth.github.service.ts` 1-283 — 92 %
  - buildRedirectUri 24-26 · state = JWT signé {nonce, origin, intent} 5 min 52-92
  - code → token → /user + /user/emails 109-154 · generateAvailableUsername 161-174
  - tableau login/signup + resolveLocalAccountForGithubProfile 176-239 · createGithubOnlyAccount 241-253
  - page popup postMessage 255-283
- [ ] `backend/src/index.ts` 8, 106 — montage de la route
- [ ] `backend/src/services/auth.service.ts` 60-65 (compte sans mot de passe) · 244+ (issueTokenForUser)
- [ ] `backend/src/services/password-reset.service.ts:17`
- [ ] `backend/src/services/userLookup.ts` 1-12
- [ ] `frontend/src/screens/Login.tsx` — 73-81 (messages) · 177-217 (nonce, popup, listener origin+nonce) · 479 (Sign up with GitHub) · 498 (Login with GitHub)
- [ ] `schema.prisma` 54, 76 + 2 migrations GitHub
- [ ] `.env.example` 30-41
- [ ] `frontend/src/screens/Privacy.tsx` 112-118, 185

## 4. SCORE (flux complet)

① Règles
- [ ] `backend/src/services/score.ts` 1-166 (Daniel 92 %) — doc 1-107 · DMG_POOL 114 · KILL_BONUS 119 · constantes 123-128 · timeBonus 142-150 · segmentScore 157-166
- [ ] `backend/src/sim/entities/enemy.ts` 30, 44-53 — category 1→6
- [ ] `backend/src/game/constants.ts` 25-32 (NON_STAT_ZONES) · 53-60 (ENEMY_HP_MAX, SCORE_CAP_MULT)

② Accumulation en direct
- [ ] `backend/src/game/sim/session.ts` — 2, 9 · 104-109 (spawn, killedOnce) · 119-120 (enemy_hit) · 127-138 (enemy_dead) · 142-166 (drop_collected) · 221-226 (chrono princesse) · **236-262 creditHit**
- [ ] `backend/src/game/stats.ts` 1-105 (Alessio 76 %)
- [ ] `backend/src/game/types.ts` 20-30 (EnemyState) · 50-96 (champs Party)
- [ ] `backend/src/game/death.ts:31` — deaths += 1

③ Fin de run / persistance
- [ ] `backend/src/game/lifecycle.ts` — 19 · 33-130 finishMatch · 149-166 recordRun · 182-210 recordLeaver · 218-233 recordHostLeft
- [ ] `backend/src/game/handlers/world.ts` — 112-147 · 154 · 163-164 · 241
- [ ] `backend/src/game/handlers/lobby.ts` — 46-54 · 295-310 · 331
- [ ] `backend/src/game/handlers/connection.ts` — 44-46 · 124 · 153 · 198
- [ ] `backend/src/services/match.service.ts` 1-189 — PlayerStats, recordMatch, bumpModeStat

④ Lecture / affichage
- [ ] `backend/src/services/match.service.ts` 191-450 — summarizeLiveStats, getPersonalStats, getStatSummary, getRanking, getCombinedRanking, getLeaderboard
- [ ] `backend/src/controllers/stats.controller.ts` 1-88
- [ ] `backend/src/routes/stats.ts` 1-16
- [ ] `backend/src/game/handlers/stats.ts` 1-39 — request_match_stats (touche H), request_run_recap
- [ ] `frontend/src/modals/LeaderboardModal.tsx` 1-286
- [ ] `frontend/src/modals/MatchHistoryModal.tsx` 1-25
- [ ] `frontend/src/modals/statsModes.ts` 1-17
- [ ] `frontend/src/lib/rank.ts` 1-4
- [ ] `frontend/src/components/home/LeaderboardBoard.tsx` 1-129
- [ ] `frontend/src/game/ui/MatchStatsScreen.ts` 1-204
- [ ] `frontend/src/game/network/types.ts` 137, 175-200
- [ ] `frontend/src/game/network/GameSync.ts` 89-90, 188-189, 319, 409-417, 816-848, 881-883
- [ ] `frontend/src/game/scenes/BaseDungeonScene.ts` 115-116, 434-445, 471, 713-807
- [ ] `frontend/src/game/scenes/MainScene.ts` 69-71, 396-444
- [ ] `frontend/src/game/scenes/HouseScene.ts` 333-337
- ⚠ Piège : les commentaires « Catégorie de danger pour le score » dans `frontend/src/game/entities/*.ts` sont périmés — le client ne calcule plus rien, c'est `enemy.ts` côté serveur (cf. GameSync.ts:89-90).

---

## Suivi des allègements / refactors

| # | Bloc | Piste | État |
|---|---|---|---|
| 1 | Infra | Attente Postgres en double + `postgresql-client` (−63 Mo) | ✅ PR #129 MERGÉE (commit 0e32134) |
| 2 | Infra | `nginx/https.conf` : en-têtes proxy répétés 4× → une fois au niveau `server` + `map` WebSocket (79 → 49 l.) | ✅ PR #130 MERGÉE (commit 5a3c903) |
| 3 | Infra | Boucle `.env` du entrypoint → nécessite de charger `dotenv` en 1er dans `index.ts` (piège : `mail.service.ts:4` lit l'env à l'import) | plus tard, avec test |
| 4 | Infra | `vite.config.ts` : plugin `smartOpen` + proxy inutiles dans Docker (~70 l.) | à valider avec Alessio/Daniel |
| 5 | Infra | Makefile Linux-only (~25 l.) | gardé pour la fin (version prod stable) |
| 5b | Infra | **Passage en mode prod** : front `vite build` servi en statique par nginx, back `tsc` + `node dist`, plus de bind mounts → débloque CSP/HSTS | fin de projet, gros chantier, avec le Makefile |
| 5c | Infra | Rate-limit par IP dans nginx (`limit_req_zone` + `error_page 429 = @json` → 200 JSON, testé) | possible mais déconseillé : byEmail/byUser restent au backend, pas de `retryIn` exact |
| 6 | BDD | `deleteAccount` : transaction + verrou `FOR UPDATE` (atomicité + isolation face à `recordMatch`) | ✅ PR #132 MERGÉE (commit cba2e48) |
| 7 | BDD | Fusion des 23 migrations en une seule | fin de projet, bases vides, avec l'équipe |
| 8 | BDD | Utilisateur Postgres à droits limités (moindre privilège) | fin de projet, optionnel, en même temps que la 7 |
| 10 | GitHub OAuth | OAuth-1 : réponses `/user` et `/user/emails` non vérifiées → `githubId "undefined"` → détournement de compte pendant une panne GitHub | ✅ PR #133 MERGÉE (commit 22a0013) |
| 11 | GitHub OAuth | OAuth-2 : `generateNonce` : repli `Math.random` mort retiré, `getRandomValues` gardé (pas randomUUID : HTTP, cf. lib/id.ts) · OAuth-3 : `'::1'` et `'127.0.0.1'` redondants dans `isPrivateOrLocalHost` | ✅ PR #134 MERGÉE (commit 0e664bf) |
| 9 | Auth (Alessio) | Garde `basename` + regex avant `unlink` d'avatar (défense en profondeur, pas une faille) | suggestion à transmettre |
| — | GitHub OAuth | à analyser | — |
| 12 | Score | S-1 : `category` des ennemis côté client, jamais lue (11 fichiers, −26 l., JS livré : 9 lignes `category = N` en moins, rien d'autre) | ✅ PR #135 MERGÉE (commit 8f5abce) |
| 13 | Score | S-3 : somme des stats par zone écrite 3× (`sumZones`, `summarizeLiveStats`, `runTotals`). Version retenue : seul `summarizeLiveStats` appelle `sumZones` (+1/−4) ; `runTotals` laissé tel quel (le réécrire le ralentissait ×2 à ×12) | ✅ PR #136 ouverte (commit 4e0d548), en attente de review |
| 14 | Score | S-2 : « Score » affiché 2× (onglet Ranking via `Stat` + métrique Score via `MatchStat`) | ❌ abandonné (11/11) : retire une option visible, gain ~3 lignes, interface d'un coéquipier |
| — | Score | S-4 `Match.endedAt` jamais lu · S-5 stockage par zone jamais affiché | déconseillés : à expliquer, pas à refaire |
| — | Tous | README conforme au sujet (p. 27-28 : Description, Resources + IA, Team, Tech stack, **DB Schema**, Features, **Modules / 14 points**) | fin de projet, BLOQUANT |
| — | Tous | Tests automatisés dans le dépôt | non : 0 point, pas exigé ; preuves dans les PR |
| ∞ | Tous | Passe commentaires : ne garder que l'essentiel, lisible | à faire fichier par fichier — déjà repérés : `score.ts` (DMG_POOL « miroir des category client », supprimées par S-1 ; en-tête « score par segment depuis le dernier wipe », or la run est enregistrée en entier) |

---

## Hors périmètre, mais j'y ai touché

- Correctifs « pas de ligne rouge dans la console » : `backend/src/controllers/auth.controller.ts`, `backend/src/controllers/friends.controller.ts`, `frontend/src/lib/friends.ts`, `frontend/src/screens/Lobby.tsx`, `backend/src/middleware/rateLimit.ts`
- Attributs autocomplete/name : `frontend/src/components/ChatPanel.tsx`, `frontend/src/components/FriendsPanel.tsx`, `frontend/src/modals/InvitePlayersModal.tsx`, `frontend/src/modals/ProfileModal.tsx`, `frontend/src/game/config.ts`
- Petits fix de jeu : `frontend/src/game/entities/RemotePlayer.ts` (pseudo au-dessus du héros), `frontend/src/game/network/GameSync.ts` (8f6bd12, resync objets après reconnexion)
