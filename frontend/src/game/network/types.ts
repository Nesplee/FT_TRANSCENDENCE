// Contrats des events socket, DOIT rester en miroir du serveur (backend/src/game/).
// Les noms d'events et la forme des payloads sont définis côté serveur ;
// ce fichier ne fait que les documenter côté client pour avoir l'autocomplete.

import type { UnlockedTier } from "../../lib/achievementIcons"

export interface PartyPlayer {
    socketId: string
    userId:   number
    username: string
    ready?:   boolean
    // Personnage choisi dans le lobby (voir backend 'select_character').
    // null/undefined = pas encore choisi (le joueur ne peut pas se mettre
    // prêt). Utilisé en jeu pour afficher le bon sprite des coéquipiers
    // (voir RemotePlayer), 'finn' par défaut si absent.
    sprite?:  string | null
    avatar?:  string | null
    // Dernière position connue du serveur (absente avant son 1er 'player_move') : place son fantôme dès sa création.
    x?: number
    y?: number
    // À terre (spectateur) : son fantôme est créé masqué (voir GameSync.spawnGhost).
    down?: boolean
}

export interface LobbySnapshot {
    code:    string
    ownerId: string
    players: PartyPlayer[]
}

export interface GameStartPayload {
    code:    string
    players: PartyPlayer[]
}

export interface PartyErrorPayload {
    message: string
}

// ── In-game ──────────────────────────────────────────────────────────────────

export interface PlayerMovedPayload {
    socketId: string
    x:        number
    y:        number
    dir:      string
    anim:     string | null
    t?:       number // performance.now() de l'émetteur (voir RemotePlayer.setTarget)
}

export interface PlayerAttackedPayload {
    socketId: string
    dir:      string
}

export interface PlayerLeftPayload {
    socketId: string
    // Pour le bandeau "X left the game".
    username?: string
    // Hôte parti : 'party_closed' affiche déjà son message, pas de bandeau.
    isHost?: boolean
}

// Clé du coffre doré (Dungeon10), ressource PARTAGÉE de la party (voir backend
// 'key_collected'/'key_used'). Diffusé à tous quand l'état change, et renvoyé
// au seul joueur qui se reconnecte (rejoin_game).
export interface KeyStatePayload {
    hasKey: boolean
}

export interface PlayersUpdatedPayload {
    players: PartyPlayer[]
}

// hitFromX/Y + attackerId : position du coup et auteur. Le recul, lui, est dans les positions du serveur.
export interface EnemyUpdatePayload {
    enemyId:    string
    hp:         number
    hitFromX:   number
    hitFromY:   number
    attackerId: string
}

export interface EnemyDeadPayload {
    enemyId:  string
    // Décidé par le serveur (voir backend/src/game.ts) pour que tous les
    // clients voient le même butin apparaître au même endroit.
    dropType: "coin" | "heart" | null
    // Où tombe le butin, décidé par le serveur : le même endroit chez tous (pas la position locale, en retard).
    x: number
    y: number
    hitFromX:   number
    hitFromY:   number
    attackerId: string
}

export interface BoxUpdatePayload {
    boxId: string
    x:     number
    y:     number
    // socketId de celui qui pousse cette caisse en ce moment (Party.boxOwners côté serveur).
    ownerId?: string
}

export interface ObjectStatePayload {
    id:    string
    value: boolean
}

export interface SceneChangedPayload {
    scene: string
    data?: Record<string, unknown>
}

export interface DropCollectedPayload {
    dropId:      string
    // socketId du ramasseur : seul ce client applique la récompense.
    collectorId: string
    // Pièces de la run du ramasseur, comptées par le serveur : c'est ce chiffre que son HUD affiche.
    collectorCoins?: number
}

export interface BossFirePayload {
    bossId:  string
    patches: { x: number; y: number; angleDeg: number }[]
}

// ── Mort / spectateur / respawn ──────────────────────────────────────────────
// Mort avec un coéquipier en vie : spectateur pendant le délai, puis respawn sur lui (player_respawn).
// Tout le monde mort : game_over_all.

export interface PlayerDownPayload {
    // Pas d'heure de respawn : les horloges client/serveur diffèrent. Chaque client compte avec la sienne,
    // le vrai respawn vient du serveur ('player_respawn').
    socketId: string
}

export interface PlayerRespawnPayload {
    socketId: string
    // Position du coéquipier vivant où réapparaître ; absente s'il n'a jamais bougé (on prend alors son fantôme).
    x?: number
    y?: number
}

// ── Fin de partie / stats ────────────────────────────────────────────────────
// Émis par le serveur une fois le Match + ses MatchStat enregistrés en base
// (voir backend/src/game/party/lifecycle.ts finishMatch → match.service.recordMatch),
// après 'game_over_all' en cas de défaite (WIPED), donc pas
// forcément au même tick réseau ; seul event envoyé en cas de victoire
// (CLEARED), qui n'a pas de 'game_over_all'.
export interface MatchStatsPlayerRow {
    userId:          number
    username:        string
    damageDealt:     number
    heartsCollected: number
    coinsCollected:  number
    enemiesKilled:   number
    deaths:          number
    // Score du joueur pour ce segment/cette run (voir backend score.ts).
    // "IN_PROGRESS" : combat seul (pas de bonus de temps). Peut être négatif.
    score:           number
}

export interface MatchStatsPayload {
    matchId:  number
    playedAt: string
    // "IN_PROGRESS" : réponse à une demande de stats en cours de partie (touche
    // 'h', voir GameSync.requestMatchStats), jamais persisté, matchId vaut 0.
    result:   "CLEARED" | "WIPED" | "IN_PROGRESS"
    // Durée de la run en ms (entrée donjon → dialogue princesse), renseigné
    // seulement sur un CLEARED, pour l'affichage du récap.
    clearTimeMs: number | null
    players:  MatchStatsPlayerRow[]
    // Paliers de succès franchis par CETTE run, pour le joueur qui reçoit le récap uniquement (CLEARED).
    unlocked?: UnlockedTier[]
}

// Envoyé au joueur qui arrive (join_party / rejoin_game) : il voit la conversation en cours.
export interface FeedHistoryPayload {
    entries: ChatEntry[]
}

// Anti-spam : au seul émetteur quand il dépasse CHAT_BURST, le message n'est pas diffusé.
export interface ChatRejectedPayload {
    reason: string
}

export type ChatChannel = "global" | "party"

export interface ChatEntry {
    id:       string
    channel:  ChatChannel
    ts:       number
    userId:   number
    username: string
    text:     string
}

export interface ChatMessagePayload {
    text:    string
    channel: ChatChannel
}

export interface PartyInvitePayload {
  code:         string
  fromUserId:   number
  fromUsername: string
}

// ── Écran d'attente au lancement (voir backend Party.sceneReadyUserIds) ─────
// 'scene_ready_progress' : combien de joueurs ont fini de charger ("2/3" sur l'écran d'attente).
export interface SceneReadyProgressPayload {
    ready: number
    total: number
}
// 'all_players_ready' (sans payload) : tout le monde est là, on lève l'écran d'attente.

// Un ennemi vivant de la salle, dans 'story_state' (rattrapage à la construction de la scène).
export interface EnemySnapshot {
    enemyId: string
    kind:    string
    x:       number
    y:       number
    hp:      number
    speed:   number
    // Simulation serveur uniquement : index de session (voir WorldSnapshotPayload) et PV max.
    idx?:    number
    maxHp?:  number
}

// ── Simulation serveur (voir backend/SIM.md) ─────────────────────────────────
// 'world' : instantané diffusé à CHAQUE tick (50 Hz). Les ennemis y sont désignés
// par leur index de session, annoncé dans 'enemy_spawn' (plus compact que l'id).
export interface WorldSnapshotPayload {
    tick:    number
    // Clé de la scène simulée par ce monde : une scène encore à l'écran pendant le fondu d'un changement de salle
    // ignore l'instantané de la nouvelle salle. Absent = on l'applique (anciens serveurs).
    scene?:  string
    // Pas de simulation par seconde du serveur (voir backend TICK_HZ).
    hz?:     number
    enemies: { i: number; x: number; y: number; a: string; f: 0 | 1 }[]
    // PNJ qui errent (villageois, princesse) : w = 1 s'il marche, f = sa direction.
    npcs?:   { id: string; x: number; y: number; w: 0 | 1; f: 'front' | 'back' | 'left' | 'right' }[]
}

// 'player_hurt', un ennemi vient de toucher un joueur (PV décidés par le serveur).
// socketId : le joueur touché. fromX/Y : d'où vient le coup, pour le recul visuel.
export interface PlayerHurtPayload {
    socketId?: string
    hp:        number
    fromX:     number
    fromY:     number
}

// 'story_state', réponse à 'request_story_state' : le monde d'une scène d'histoire simulée par le serveur.
export interface  StoryStatePayload {
    sim:      boolean
    scene?:   string
    enemies?: EnemySnapshot[]
    drops?:   { dropId: string; x: number; y: number; type: 'coin' | 'heart' }[]
    hp?:      number
    // Pièces de la run de CE joueur (compteur du serveur, le même que le panneau 'h').
    coins?:   number
    // Donjon 7 : les Lapras (position, pris ou non) et celui que CE joueur chevauche.
    mounts?:    { id: string; x: number; y: number; ridden: boolean }[]
    mountedId?: string
    // Donjons 5 et 12 : le dialogue de la princesse est déjà lancé.
    cutscene?:  { id: string; fromX: number; fromY: number }
}

// 'mount_state', adressé au joueur qui monte / descend d'un Lapras (le serveur a tranché). (x, y) : où il se
// retrouve ; (lx, ly) : où le Lapras reste. teleport faux : mort en selle, le joueur ne bouge pas.
export interface MountStatePayload { id: string; mounted: boolean; x: number; y: number; lx: number; ly: number; teleport: boolean }

// 'player_healed', adressé au seul joueur soigné (coeur ramassé).
export interface PlayerHealedPayload { hp: number }

// 'player_correct' : position refusée (trop rapide, ou à travers un mur), le joueur se replace ici.
export interface PlayerCorrectPayload { x: number; y: number }
