*This project has been created as part of the 42 curriculum by daafonso, rabatist, apiscopo, dinguyen, irobinso.*

# ft_transcendence

## Table of Contents

- [ft\_transcendence](#ft_transcendence)
  - [Table of Contents](#table-of-contents)
  - [Description](#description)
  - [Instructions](#instructions)
    - [Prerequisites](#prerequisites)
    - [Environment setup](#environment-setup)
    - [Run](#run)
    - ["Your connection is not private" warning](#your-connection-is-not-private-warning)
  - [Team Information](#team-information)
  - [Project Management](#project-management)
  - [Technical Stack](#technical-stack)
  - [Database Schema](#database-schema)
  - [Features List](#features-list)
  - [Modules](#modules)
    - [Module of choice (Major): server-authoritative game simulation](#module-of-choice-major-server-authoritative-game-simulation)
  - [Individual Contributions](#individual-contributions)
  - [Resources](#resources)
    - [Documentation and references](#documentation-and-references)
    - [Use of AI](#use-of-ai)
  - [Credits](#credits)

## Description

**ft_transcendence** is a real-time, browser-based, Zelda-like action game (working title **"Zeldou"**), playable solo or in co-op, wrapped in a full web platform: accounts, friends, chat, lobbies, statistics and a leaderboard.

**Goal:** deliver a complete, secure, multi-user web application served over HTTPS and started with a single command (`make`).

**Overview:** a React application hosts the platform screens and a Phaser game canvas; an Express + Socket.IO backend provides the REST API, the real-time layer and the game simulation, with PostgreSQL for storage. The gameplay is **server-authoritative**: the server computes enemies, hits, loot and score, and checks the positions sent by the clients.

**Key features**

- Account system: e-mail registration with verification code, login, password reset by e-mail, GitHub OAuth, avatar upload, bio, account deletion.
- Friends system (request / accept / block) with online presence.
- Real-time co-op parties: invite flow, lobby, character selection, party and global chat.
- Solo and multiplayer game modes with several zones, dungeons, bosses, NPCs and an ending.
- Statistics: per-mode ranking, leaderboard, per-player match history, score computation.
- Security hardening: rate limiting (HTTP and sockets), input validation, JWT with session versioning, HTTPS only.
- Touch controls and responsive UI (the game is playable from another device on the LAN).

Game controls: move with **WASD / arrow keys**, **Space** to attack, **E** to interact.

## Instructions

### Prerequisites

- **Docker** and **Docker Compose** (`docker compose`) - tested with Docker 29.5.3 and Docker Compose v5.1.4
- **GNU Make**
- A modern browser - tested with Google Chrome 152.0.7977.64 (Linux)
- Required to create e-mail accounts: a [Mailtrap](https://mailtrap.io) account (API token + verified sending domain).
- Optional, for GitHub login: a GitHub OAuth App (client id / secret).
- Node.js is **not** required on the host: everything runs inside containers.

### Environment setup

1. Clone the repository and enter it:

   ```sh
   git clone <repository-url> ft_transcendence
   cd ft_transcendence
   ```

2. Run `make`. The first run creates `.env` from `.env.example`, with a random JWT secret and PostgreSQL password.

3. Complete `.env` (Mailtrap, and GitHub is needed), then run `make re`. The file is never committed.

   | Variable | Purpose |
   |---|---|
   | `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB` | PostgreSQL credentials / database name |
   | `DATABASE_URL` | Prisma connection string (host `postgres` inside Docker) |
   | `PORT` | Backend port (3000, internal) |
   | `HTTPS_PORT` | Host port published by nginx (default `8443`; use `443` where allowed to get plain `https://localhost`) |
   | `JWT_SECRET` | At least 32 random characters (`openssl rand -hex 32`) |
   | `MAILTRAP_TOKEN`, `MAIL_FROM_EMAIL`, `MAIL_FROM_NAME` | Sending of verification / reset codes. **Required**: without them, e-mail accounts cannot be verified |
   | `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET` | GitHub OAuth App |
   | `FRONTEND_URL` | Public origin of the game (e.g. `https://localhost:8443`) |

   For GitHub login, register every origin you use as an *Authorization callback URL* of the OAuth App (`https://localhost:8443/api/auth/github/callback`, same with `<LAN-IP>`).

### Run

```sh
make          # same as `make up`
make up       # PRODUCTION: build the images, start everything in the background, print the URL
make dev      # DEVELOPMENT: same, with source folders mounted and hot reload
make logs     # follow the logs of all services (Ctrl+C to quit)
make ps       # status of the containers
make down     # stop and remove containers/networks (database and uploads kept)
make re       # down + up, in production mode (database kept; regenerates the certificate if the LAN IP changed)
make clean    # DANGER: asks for confirmation, then deletes containers AND volumes (database, uploads)
```

The game is served over **HTTPS only**, through nginx:

- `https://localhost:<HTTPS_PORT>` on the host machine (default `https://localhost:8443`)
- `https://<LAN-IP>:<HTTPS_PORT>` (printed by `make up`) from another device on the same network

nginx is the only service exposed to the host: it serves the compiled frontend and forwards `/api` and `/socket.io` to the backend. Database migrations run automatically at startup. In development (`make dev`), a Vite container serves the frontend with hot reload, and PostgreSQL is also published on `127.0.0.1:5433`.

### "Your connection is not private" warning

Expected: nginx generates a **self-signed certificate** at startup. Accept it once per browser (*Advanced -> Accept the risk and continue* or *Proceed to ...*). If you switch networks, run `make re` to regenerate it for the new IP.

## Team Information

| Member | Role(s) | Responsibilities |
|---|---|---|
| **daafonso** | Product Owner (PO), Developer (gameplay) | Gameplay priorities, server simulation and game client (except networking) |
| **rabatist** | Project Manager (PM), Developer (frontend / lobby) | Team coordination, platform UI and design system, lobby, profiles, friends, mobile support |
| **apiscopo** | Developer (authentication / security, chat) | Login and account security (frontend and backend), mail services, chat, minimap, home page |
| **dinguyen** | Tech Lead, Developer (infrastructure / backend) | Docker / nginx, database, GitHub OAuth, score, statistics and achievements |
| **irobinso** | Developer (multiplayer / networking) | Parties, client/server synchronisation, reconnection, death / spectator / respawn, JWT authentication (httpOnly cookie), `GameSync` refactoring, box-push sync |

## Project Management

- **Organisation:** feature / fix branches merged into `main` through GitHub Pull Requests.
- **Work tracking:** GitHub (branches, Pull Requests and reviews before merging into `main`).
- **Communication:** Discord for daily discussion; a weekly meeting, in person when possible, otherwise as a Discord call.
- **Version control:** Git + GitHub, repository `daniel149afonso/ft_transendence`.
- **Code quality:** TypeScript on both sides, ESLint on the frontend.

## Technical Stack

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

## Database Schema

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

## Features List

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

## Modules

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

## Individual Contributions

- **daafonso**
  - *Game client:* player movement and attack, scenes, maps, enemies, bosses, interactive objects, playable characters, DEFEAT screen.
  - *Server simulation:* built on the base introduced by apiscopo: house moved to the server, simpler structure, gameplay fixes and documentation.
  - *Match history and score:* first score, timer and ranking.
  - *Challenges:* the client moves its player itself to stay responsive, but must not be able to teleport, solved by a server-side movement budget that refuses any position that is too far or crosses a wall (`player_correct`); client and server showed different coin totals, solved by displaying only the total sent by the server.
- **rabatist**
  - *Platform UI:* design system, migration to Tailwind CSS, mobile touch controls, tutorials, sound options, Privacy and Terms pages.
  - *Lobby and social:* lobby, invitations, friends panel with presence, Global / Party chat channels.
  - *Accounts:* profile, avatar upload, bio and account deletion (frontend and backend), rate limits and upload checks.
  - *Challenges:* real-time edge cases (reload, duplicated tabs, host leaving) fixed on the server so the client cannot get out of sync; avatar files left behind when the database write failed, now deleted on error.
- **apiscopo**
  - *Login and account security (frontend and backend):* registration, e-mail verification, login with an e-mail 2FA code, password reset with session revocation, the login screen and its 6 steps (kept across a page reload).
  - *Chat:* party and global channels on the server (message cleaning, length limit, anti-spam per account) and the shared chat store used by the lobby and the game.
  - *Other:* base of the server-side simulation and of the network layer, first version of the minimap, home page.
  - *Challenges:* several requests sent at the same time could all pass the 5-attempt limit on a code while bcrypt was comparing, solved by reserving the attempt atomically in the database before the comparison; the login revealed which e-mails had an account, solved by returning the same "Invalid credentials" message for every failure; a stolen session stayed valid after a password reset, solved by a `tokenVersion` stored in the JWT and incremented on reset, which also closes the open sockets; when the verification e-mail could not be sent, the address stayed blocked by an unusable account, solved by deleting the account and letting the user try again.
- **dinguyen**
  - *Infrastructure:* production and development stacks, HTTPS through nginx, random secrets.
  - *Database and GitHub OAuth:* Prisma models and migrations, least-privilege SQL role, GitHub login and account creation.
  - *Score, statistics, achievements:* stats dashboard, runs recorded in one transaction, badges, progress bar and toast.
  - *Challenges:* ports below 1024 cannot be opened at 42, solved with a configurable port and a certificate generated for the LAN IP; a run could be counted twice or half written, solved with an idempotence guard and one database transaction per run.
- **irobinso**
  - *Multiplayer:* parties, synchronisation of players, enemies and boxes between clients, reconnection after a reload, death / spectator / respawn, return to the lobby.
  - *Authentication:* first JWT login / register, then the move of the JWT from browser storage to an httpOnly cookie (also used by the Socket.IO handshake).
  - *Refactoring:* `GameSync` split into `WorldSnapshots` and `syncTypes`, clearer names on the server side (`respawnTimeByUser`...).
  - *Challenges:* a reload (F5) gave the player a new socket and removed them from the game, solved by keeping players by account with a 15 s grace period and a `rejoin_game` that restores their state; teammates moved in jumps, solved by drawing them 100 ms in the past and sliding between two received positions; two players pushing the same box overwrote each other, solved by a short server lease so one player pushes at a time.

## Resources

### Documentation and references

- Official documentation of the main technologies: [React](https://react.dev), [Phaser](https://phaser.io/docs), [Vite](https://vite.dev), [Tailwind CSS](https://tailwindcss.com/docs), [Express](https://expressjs.com), [Socket.IO](https://socket.io/docs/v4/), [Prisma](https://www.prisma.io/docs), [PostgreSQL](https://www.postgresql.org/docs/), [nginx](https://nginx.org/en/docs/), [Docker Compose](https://docs.docker.com/compose/), [JWT](https://jwt.io/introduction), [GitHub OAuth](https://docs.github.com/en/apps/oauth-apps), [Mailtrap](https://docs.mailtrap.io)

### Use of AI

The team used **Claude** (Anthropic) during development, for:

- **Writing code:** help on features and components, always adapted to the project by the team member working on it.
- **Debugging:** finding the cause of bugs from error messages, logs and code.
- **Advice:** architecture, design and best-practice questions.
- **Learning the stack:** understanding technologies that were new to the team (React, Phaser, Prisma, Socket.IO, Docker...).
- **Generating image** we're not graphists it's a simple use to have image ressources

Rule applied: all AI-generated content must be reviewed, understood and testable by the team member who submits it.

## Credits

Game sprites and tilesets:

- [The Spriters Resource](https://www.spriters-resource.com)
- [Sprite Database](https://spritedatabase.net): materials belong to their original creators and copyright holders, provided "for private or non-commercial use" (site notice)
- [Zelda-like tilesets and sprites](https://opengameart.org/content/zelda-like-tilesets-and-sprites) (OpenGameArt) by **ArMM1998**, dedicated to the public domain ([CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/))

Font: [Press Start 2P](https://fonts.google.com/specimen/Press+Start+2P), loaded from Google Fonts.

Sound and video:

- Click sound (`click.mp3`): [Mixkit](https://mixkit.co), free to use under the Mixkit Sound Effects Free License, no attribution required.
- Background music (`music.m4a`) and home page background video (`background.mp4`): from the **Warcraft** franchise by **Blizzard Entertainment**. All rights belong to Blizzard Entertainment; the team claims no ownership over them and uses them only for this non-commercial, educational project.

Images:

- Lobby host crown (`crown.png`), sound icons (`volumes/up.png`, `volumes/down.png`) and tutorial parchment (`parchment.png`): found through Google Images, original authors unknown.
- Logo (`title.png`): generated with an AI image tool.
- Favicon (`favicon.ico`): made by the team (rabatist) with an online favicon maker.
- Avatars (`avatar1` to `avatar8`) and home page icons (map, coop, loot): found on the internet, original authors and licences unknown.
- Tutorial videos (`Attack.mp4`, `Explore.mp4`): recorded by the team in Zeldou.
- Team photos (`home/assets/profile`): belong to the team members.

Except for the OpenGameArt pack, the sprites come from existing video games or depict characters from existing video games, anime or cartoons, and were found on the sites listed above. Some were edited by the team (resized and recomposed into new spritesheets). All rights remain with their original creators and copyright holders. The team claims no ownership over them and is not affiliated with their owners; they are used only for this non-commercial, educational project.
