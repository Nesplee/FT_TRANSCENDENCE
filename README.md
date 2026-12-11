<div align="center">
  <img src=".assets/banner.png" width="100%" alt="ft_transcendence banner" />

  <p>
    <b>A team-built, server-authoritative web platform around a real-time co-op action game: accounts, friends, chat, lobbies, statistics, all served over HTTPS behind NGINX with a single <code>make</code>.</b>
  </p>

  <p>
    <a href="https://42lausanne.ch"><img src="https://img.shields.io/badge/42-Lausanne-000000?style=for-the-badge&logo=42&logoColor=white" alt="42 Lausanne" /></a>
    <img src="https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white" alt="TypeScript" />
    <img src="https://img.shields.io/badge/React-20232A?style=for-the-badge&logo=react&logoColor=61DAFB" alt="React" />
    <img src="https://img.shields.io/badge/Docker-2496ED?style=for-the-badge&logo=docker&logoColor=white" alt="Docker" />
    <img src="https://img.shields.io/badge/grade-123%2F100-5ec8c5?style=for-the-badge" alt="Grade 123/100" />
  </p>

  <p>
    <img src="https://img.shields.io/badge/-Overview-2b3137?style=flat-square" alt="Overview" />
    <img src="https://img.shields.io/badge/-Highlights-2b3137?style=flat-square" alt="Highlights" />
    <img src="https://img.shields.io/badge/-Tech%20Stack-2b3137?style=flat-square" alt="Tech Stack" />
    <img src="https://img.shields.io/badge/-Features-2b3137?style=flat-square" alt="Features" />
    <img src="https://img.shields.io/badge/-Modules-2b3137?style=flat-square" alt="Modules" />
    <img src="https://img.shields.io/badge/-Database%20Schema-2b3137?style=flat-square" alt="Database Schema" />
    <img src="https://img.shields.io/badge/-Team-2b3137?style=flat-square" alt="Team" />
    <img src="https://img.shields.io/badge/-Build%20%26%20Usage-2b3137?style=flat-square" alt="Build & Usage" />
    <img src="https://img.shields.io/badge/-Design%20Notes-2b3137?style=flat-square" alt="Design Notes" />
    <img src="https://img.shields.io/badge/-Project%20Structure-2b3137?style=flat-square" alt="Project Structure" />
    <img src="https://img.shields.io/badge/-Component%20Reference-2b3137?style=flat-square" alt="Component Reference" />
    <img src="https://img.shields.io/badge/-Result-2b3137?style=flat-square" alt="Result" />
  </p>
</div>

<img src=".assets/divider.png" width="100%" alt="" />

<a name="overview"></a>
<h2 align="center">Overview</h2>

<div align="center">

`ft_transcendence` is the final project of the 42 Common Core: a complete, secure, multi-user
web application. Ours is **Zeldou**, a browser-based Zelda-like action game playable solo or
in co-op (up to 4 players), wrapped in a full platform with e-mail and GitHub accounts, friends
with online presence, party and global chat, lobbies, a leaderboard, and achievements.

The interesting part isn't drawing a game in a canvas, it's that the **server owns the world**:
enemies, hits, loot and score are computed on the backend at 50 Hz, and clients only send
requests, so a leaderboard entry means something.

**[Read the full subject](transcendence.pdf)** · **[Team README](docs/README_TEAM.md)**

</div>

<img src=".assets/divider.png" width="100%" alt="" />

<a name="highlights"></a>
<h2 align="center">Highlights</h2>

- **The game simulation runs on the server, not in the browsers.** `backend/src/sim` simulates every room at 50 Hz: enemy AI, hits, damage, loot, interactive objects, death and respawn. Clients send requests (move, attack, change room) and render the snapshots they receive.
- **Movement is validated without lag.** Each player has a movement budget refilled at walking speed; a position that is too far or crosses a wall is refused and the client snaps back (`player_correct`).
- **One stack, one command.** `make` builds and starts NGINX, the Express/Socket.IO backend, PostgreSQL and the compiled React frontend through Docker Compose; `make dev` adds hot reload.
- **HTTPS only, single public entry point.** NGINX is the only service exposed to the host. It generates a self-signed certificate for the machine's LAN IP, so the game is playable from a phone on the same network.
- **Real-time co-op with reconnection.** Parties are Socket.IO rooms; a reload keeps the player by account for a 15 s grace period and `rejoin_game` restores their state.
- **Authentication has several layers.** E-mail verification, an e-mail 2FA code at every password login, GitHub OAuth, JWT in an httpOnly cookie, and a `tokenVersion` that revokes every session at once.
- **Statistics are written atomically.** A finished run is recorded in a single database transaction with an idempotence guard, then feeds the per-mode ranking, history and achievements.
- **22 module points validated** (8 Major + 6 Minor) against the 14 required.

<img src=".assets/divider.png" width="100%" alt="" />

<a name="tech-stack"></a>
<h2 align="center">Tech Stack</h2>

| Layer | Technology | Why |
|---|---|---|
| Frontend UI | **React 19** + **TypeScript**, **Tailwind CSS 4**, **Vite 8** | Component model for the many screens; fast dev server; consistent, responsive styling |
| Game engine | **Phaser 4** | Mature 2D engine (sprites, animations, tilemaps, input), fits a Zelda-like game |
| Backend | **Node.js** + **Express 5** + **TypeScript** | Same language as the frontend, simple REST API |
| Real-time | **Socket.IO 4** (server and client) | Rooms map naturally to parties; automatic reconnection; authenticated sockets |
| Auth / security | **bcrypt**, **jsonwebtoken**, rate limiters, GitHub OAuth, **Mailtrap** | Hashed passwords, revocable sessions, anti-brute-force, e-mail codes |
| Uploads | **multer** + **sharp** | Validation and re-encoding of avatars |
| Database | **PostgreSQL 15** via **Prisma 7** | Users, friendships and match statistics are relational data; Prisma gives typed queries and versioned migrations |
| Infrastructure | **Docker Compose**, **nginx**, **Makefile** | One command to start the stack; TLS and a single public entry point |

Major choices:

- **Server-authoritative simulation:** prevents cheating on score and loot, and keeps all players of a party consistent.
- **HTTPS only behind nginx:** the backend and the database are not reachable directly in production.

<img src=".assets/divider.png" width="100%" alt="" />

<a name="features"></a>
<h2 align="center">Features</h2>

| Feature | Description | Worked on by |
|---|---|---|
| Registration / login | E-mail + password, case-insensitive username/e-mail, verification code by e-mail, resend | apiscopo |
| Password reset | "Forgot password" code by e-mail, session revocation after reset | apiscopo |
| GitHub OAuth | Login/account creation through a GitHub account | dinguyen |
| Profile | Avatar choice/upload, bio, public profile, user search, account deletion | rabatist |
| Friends | Request / accept / remove / block / unblock, online presence | rabatist |
| Lobby and invitations | Create a party, invite friends, character selection, host role, reconnection | rabatist |
| Tutorials | Lobby tutorial and in-game tutorial (keyboard or touch version), shown once per account and replayable | rabatist |
| Chat | Party and global chat, rate limiting, messages of blocked users hidden | apiscopo, rabatist |
| Real-time synchronisation | Keeps the game clients and the server in sync | irobinso, apiscopo |
| Game simulation | Server-side enemies, bosses, NPCs, combat, loot, boxes, story/level logic | daafonso |
| Game client | Phaser scenes, entities, maps, HUD, animations, minimap, touch controls | daafonso, apiscopo, rabatist |
| Characters | Several playable characters, synchronised between players | daafonso |
| Solo and multiplayer (co-op) modes | Same game, 1 or several players per party | daafonso, irobinso |
| Statistics | Score computation, per-mode ranking, leaderboard, match history modals | dinguyen |
| Achievements and badges | Tiers for enemies killed and dungeons cleared, pixel-art badges, progress bar, toast at the end of a run | dinguyen |
| Security hardening | Rate limiters, socket validation, upload checks, HTTPS, least-privilege database role | rabatist, dinguyen, irobinso |
| Infrastructure | Docker Compose, nginx TLS, Makefile, access from the LAN under WSL | dinguyen |
| Legal pages | Privacy policy and Terms of Service screens | rabatist |

<img src=".assets/divider.png" width="100%" alt="" />

<a name="modules"></a>
<h2 align="center">Modules</h2>

Points: **Major = 2, Minor = 1**. Module names follow the subject (version 21.2).

**Total: 22 points** (8 Major + 6 Minor). The subject requires 14 points and counts at most 5 bonus points on top.

| Module | Category | Type | Points | Implementation | Who |
|---|---|---|---|---|---|
| Use a framework for both the frontend and backend | Web | Major | 2 | React 19 (frontend), Express 5 (backend) | all |
| Real-time features using WebSockets | Web | Major | 2 | Socket.IO: lobbies, chat, presence, game snapshots; rejoin after a disconnection | rabatist, apiscopo, irobinso |
| Allow users to interact with other users | Web | Major | 2 | Chat, public profiles, friends (add, remove, block) | rabatist, apiscopo |
| Use an ORM for the database | Web | Minor | 1 | Prisma 7 with PostgreSQL, versioned migrations | dinguyen |
| Custom-made design system | Web | Minor | 1 | More than 10 reusable components, shared colour palette, fonts and icons | rabatist |
| Standard user management and authentication | User Management | Major | 2 | Profile page and update, avatar upload with a default one, friends with online status | rabatist |
| Game statistics and match history | User Management | Minor | 1 | Wins, losses, ranking, match history, achievements and progression, leaderboard | dinguyen |
| Remote authentication with OAuth 2.0 | User Management | Minor | 1 | Login with a GitHub account | dinguyen |
| Two-Factor Authentication | User Management | Minor | 1 | 6-digit e-mail code at every password login | apiscopo |
| Complete web-based game | Gaming | Major | 2 | Phaser adventure game (14 rooms, 10 enemy types). Win: rescue the princess. Loss: give up after dying | daafonso |
| Remote players | Gaming | Major | 2 | Real-time play on separate computers; a disconnected player rejoins with their state restored | daafonso, irobinso |
| Multiplayer game | Gaming | Major | 2 | Co-op parties of up to 4 players, kept in sync in real time | daafonso, irobinso |
| A gamification system to reward users for their actions | Gaming | Minor | 1 | Achievements, badges and leaderboards, with a progress bar and a toast on unlock | dinguyen, daafonso, rabatist, apiscopo |
| **Module of choice: server-authoritative game simulation** | Module of choice | Major | 2 | Game rules run on the server. See [below](#module-of-choice-major-server-authoritative-game-simulation) | daafonso |

**Why these modules:**

- **Web:** a co-op game needs a structured app, live communication and a consistent UI.
- **User Management:** scores belong to players, so accounts must be easy to create and secure.
- **Gaming:** co-op adventure is the core of the project, and rewards make players come back.
- **Module of choice:** scores must be trustworthy (see below).

### Module of choice (Major): server-authoritative game simulation

**What it is.** The game rules run on the server, not in the browsers. `backend/src/sim` simulates every room at 50 Hz: enemy AI, hits, damage, loot, interactive objects, death and respawn. Clients send **requests** (move, attack, use an object, change room); the server checks them and broadcasts the resulting world. To keep the controls responsive, the client still computes its own position and the pushing of boxes, and the server refuses invalid ones.

**Why we chose it.** In our first version, the host's browser ran the enemies and the server only relayed messages. Any player could cheat by editing their client, and players could see different worlds. Since scores feed a public leaderboard, we needed results the server can trust.

**Technical challenges.**

- **Validating without lag:** each player has a movement budget refilled at walking speed; a refused position snaps the client back.
- **Isolated core:** the simulation code (`sim/`) only computes the game. Sockets, the database and the real clock are handled by the code around it, which calls one simulation step every 20 ms. Random draws (loot, enemy wandering, boss attacks) are made by the server, so a client cannot choose them.
- **One clock:** a single fixed-step ticker (20 ms) drives every party.
- **Gameplay rules:** 10 enemy types, bosses included, and the interactive objects of 14 rooms.
- **Same map on both sides:** the server reads the client's Tiled maps, converted by `backend/scripts/sim/gen-map-data.js`.
- **Network edge cases:** late messages from the previous room, a reload while dead, several players reaching a door together.

**Value for the project.** The server never accepts results such as "enemy killed" or "score +100", so scores and the leaderboard are meaningful. All players of a party share one reference world, and clients no longer run enemy AI, combat or loot.

**Why it deserves Major status.** "Remote players" and "Multiplayer" only require players to be synchronised, which our relay version already did. Moving the rules to the server is separate work on top of it: about 3,700 lines in 37 files, plus the session clock and the map generator.

**How to verify it.**

- Open the game in two browsers in the same party: both players see the same enemies at the same positions and the same loot.
- In game, set `DEBUG` to `true` in `frontend/src/game/constants.ts` to draw the server's hitboxes and attack zones.

<img src=".assets/divider.png" width="100%" alt="" />

<a name="database-schema"></a>
<h2 align="center">Database Schema</h2>

Defined in `backend/prisma/schema.prisma`; migrations in `backend/prisma/migrations`.

```mermaid
erDiagram
    User ||--o{ Friendship : "sends (senderId)"
    User ||--o{ Friendship : "receives (receiverId)"
    User ||--o{ MatchStat : "plays"
    User ||--o{ Stat : "aggregates"
    Match ||--o{ MatchStat : "has"

    User {
        int id PK
        string username UK
        string email UK
        string password "nullable (GitHub accounts)"
        string avatar "nullable"
        string bio "nullable"
        boolean isVerified
        string verification "e-mail code (+ expiry, attempts)"
        string resetCode "password reset code (+ expiry, attempts)"
        string loginCode "2FA code, hashed (+ expiry, attempts)"
        int tokenVersion "JWT revocation"
        boolean tutorialDone "also welcomeDone"
        string githubId UK "nullable"
    }
    Friendship {
        int id PK
        int senderId FK
        int receiverId FK
        enum status "PENDING, ACCEPTED, BLOCKED"
        datetime createdAt
    }
    Match {
        int id PK
        enum mode "SOLO, MULTI"
        enum result "CLEARED, WIPED"
        datetime startedAt
        datetime endedAt
        int clearTimeMs
    }
    MatchStat {
        int id PK
        int matchId FK
        int userId FK "nullable"
        int deletedUserId "no FK"
        string zone
        int damageDealt
        int heartsCollected
        int coinsCollected
        int enemiesKilled
        int deaths
        int score
        boolean contextOnly
    }
    Stat {
        int id PK
        int userId FK
        enum mode "SOLO, MULTI"
        int wins
        int losses
        int gamesPlayed
        int totalScore
        int bestScore
    }
```

Key points:

- `Friendship`: unique `(senderId, receiverId)`; cascade delete with either user.
- `MatchStat`: one row per player and per zone, unique `(matchId, userId, zone)`. When an account is deleted, `userId` becomes `NULL` so teammates keep their history; `deletedUserId` only groups the anonymised rows. `contextOnly` marks teammate rows kept for display only.
- `Stat`: aggregate per player and mode, unique `(userId, mode)`, cascade delete; feeds the ranking and leaderboard.
- `User.tokenVersion` is embedded in each JWT: incrementing it invalidates every existing session.

<img src=".assets/divider.png" width="100%" alt="" />

<a name="team"></a>
<h2 align="center">Team</h2>

| Member | Role(s) | Responsibilities |
|---|---|---|
| **daafonso** | Product Owner (PO), Developer (gameplay) | Gameplay priorities, server simulation and game client (except networking) |
| **rabatist** | Project Manager (PM), Developer (frontend / lobby) | Team coordination, platform UI and design system, lobby, profiles, friends, mobile support |
| **apiscopo** | Developer (authentication / security, chat) | Login and account security (frontend and backend), mail services, chat, minimap, home page |
| **dinguyen** | Tech Lead, Developer (infrastructure / backend) | Docker / nginx, database, GitHub OAuth, score, statistics and achievements |
| **irobinso** | Developer (multiplayer / networking) | Parties, client/server synchronisation, reconnection, death / spectator / respawn, JWT authentication (httpOnly cookie), `GameSync` refactoring, box-push sync |

Individual contributions and challenges per member are detailed in the [Team README](docs/README_TEAM.md#individual-contributions).

<img src=".assets/divider.png" width="100%" alt="" />

<a name="build--usage"></a>
<h2 align="center">Build & Usage</h2>

```bash
cp .env.example .env   # or just run `make`: it creates .env with random secrets
make          # production: build images, start everything, print the URL
make dev      # development: source folders mounted, hot reload
make logs     # follow all services
make down     # stop containers (database and uploads kept)
make re       # down + up
make clean    # DANGER: also deletes volumes (database, uploads)
```

The game is then served at `https://localhost:8443` (or `https://<LAN-IP>:8443` from another
device). The self-signed certificate triggers a browser warning once: accept it.

Mailtrap credentials (`MAILTRAP_TOKEN`, ...) are required to verify e-mail accounts, and
`GITHUB_CLIENT_ID` / `GITHUB_CLIENT_SECRET` enable GitHub login. See `.env.example`; the full
variable table is in the [Team README](docs/README_TEAM.md#environment-setup).

Controls: **WASD / arrows** to move, **Space** to attack, **E** to interact.

<img src=".assets/divider.png" width="100%" alt="" />

<a name="design-notes"></a>
<h2 align="center">Design Notes</h2>

Most of the real constraints come from not trusting the client and not trusting a single request.

> [!NOTE]
> **The server never accepts results.** "Enemy killed" or "score +100" are never read from a client message; they are computed by the simulation. That is what makes the public leaderboard trustworthy, and it is why the project claims it as its module of choice.

> [!IMPORTANT]
> **A simulation step must stay isolated from I/O.** `sim/` only computes the game. Sockets, the database and the real clock live in the code around it, which calls one fixed 20 ms step for every party, and random draws (loot, boss attacks) are made by the caller so the core stays testable.

> [!TIP]
> **The server reads the same maps as the client.** Tiled maps are converted by `backend/scripts/sim/gen-map-data.js`, so both sides agree on walls and doors instead of drifting apart.

> [!WARNING]
> **Concurrent requests can beat a counter.** Several parallel requests could all pass the 5-attempt limit on a code while bcrypt was still comparing. The attempt is now reserved atomically in the database before the comparison.

<img src=".assets/divider.png" width="100%" alt="" />

<a name="project-structure"></a>
<h2 align="center">Project Structure</h2>

```text
FT_TRANSCENDENCE/
├── backend/
│   ├── src/api/            # REST: auth, users, friends, stats, middleware
│   ├── src/game/           # Socket.IO handlers, parties, network layer
│   ├── src/sim/            # Server-authoritative simulation (entities, physics, story, world)
│   └── prisma/             # Schema and versioned migrations (PostgreSQL)
├── frontend/
│   └── src/
│       ├── screens/ components/ modals/   # Platform UI (React + Tailwind)
│       └── game/                          # Phaser scenes, entities, maps, network sync
├── nginx/                  # TLS termination, reverse proxy for /api and /socket.io
├── docker-compose*.yml     # Production, development and Let's Encrypt stacks
├── Makefile                # up / dev / logs / down / re / clean
├── docs/                   # Architecture diagram, team README
└── transcendence.pdf       # Subject
```

<img src=".assets/divider.png" width="100%" alt="" />

<a name="component-reference"></a>
<h2 align="center">Component Reference</h2>

<table width="100%">
<tr><th width="26%">Component</th><th>Purpose<img src=".assets/spacer.png" width="900" height="1" alt="" /></th></tr>
<tr><td colspan="2" align="right"><b>Backend</b></td></tr>
<tr><td align="center"><a href="backend/src/api"><code>api/</code></a></td><td>REST endpoints: registration, login, 2FA, password reset, GitHub OAuth, profiles, friends, statistics</td></tr>
<tr><td align="center"><a href="backend/src/game"><code>game/</code></a></td><td>Socket.IO layer: lobbies, parties, chat, presence, snapshots, reconnection</td></tr>
<tr><td align="center"><a href="backend/src/sim"><code>sim/</code></a></td><td>50 Hz authoritative simulation: enemies, bosses, combat, loot, story and level logic</td></tr>
<tr><td align="center"><a href="backend/prisma"><code>prisma/</code></a></td><td>User, Friendship, Match, MatchStat and Stat models with migrations</td></tr>
<tr><td colspan="2" align="right"><b>Frontend</b></td></tr>
<tr><td align="center"><a href="frontend/src/screens"><code>screens/</code></a> / <a href="frontend/src/components"><code>components/</code></a></td><td>Platform screens and the reusable design system</td></tr>
<tr><td align="center"><a href="frontend/src/game"><code>game/</code></a></td><td>Phaser scenes, entities, maps, HUD, minimap, touch controls, client-side sync</td></tr>
<tr><td colspan="2" align="right"><b>Infrastructure</b></td></tr>
<tr><td align="center"><a href="nginx"><code>nginx/</code></a></td><td>Self-signed certificate for the LAN IP, static frontend, proxy to the backend</td></tr>
<tr><td align="center"><a href="Makefile"><code>Makefile</code></a></td><td>One entry point for the production and development stacks</td></tr>
</table>

<img src=".assets/divider.png" width="100%" alt="" />

<a name="skills-developed"></a>
<h2 align="center">Skills Developed</h2>

<table width="100%">
<tr><th>Learning Outcome<img src=".assets/spacer.png" width="900" height="1" alt="" /></th><th width="28%">Piscine Skill Area</th></tr>
<tr><td>Designing a full-stack TypeScript application with a REST API and a real-time layer</td><td align="center">Web</td></tr>
<tr><td>Authentication, session revocation, rate limiting and input validation</td><td align="center">Rigor</td></tr>
<tr><td>Server-authoritative game simulation and client/server synchronisation</td><td align="center">Algorithms & AI</td></tr>
<tr><td>Containerized deployment with Docker Compose, NGINX and TLS</td><td align="center">Network & system administration</td></tr>
<tr><td>Working as a team of five with branches, pull requests and reviews</td><td align="center">Group & interpersonal</td></tr>
</table>

<img src=".assets/divider.png" width="100%" alt="" />

<a name="result"></a>
<h2 align="center">Result</h2>

<div align="center">
  <img src=".assets/123.png" alt="ft_transcendence grade" width="220px" />
  <br/>
  <sup><i>Validated on December 9, 2026 · Team project with <a href="https://github.com/daniel149afonso">@daniel149afonso</a>, <a href="https://github.com/RaulBatista1912">@RaulBatista1912</a>, <a href="https://github.com/Rjot90">@Rjot90</a> and <a href="https://github.com/isaiahrbs">@isaiahrbs</a></i></sup>
</div>

<img src=".assets/divider.png" width="100%" alt="" />

<div align="center">

<sub>42 Lausanne · Common Core</sub>

</div>
