// syncTypes.ts : les types. Ce qu'un ennemi, une caisse ou un boss doit avoir pour être synchronisé.

import type Phaser from "phaser";
import type { ItemType } from "../interactive/DropItem";
import type {
    PartyPlayer,
    PlayerHurtPayload,
    PlayerHealedPayload,
    PlayerCorrectPayload,
    StoryStatePayload,
    MountStatePayload,
    MatchStatsPayload,
} from "./types";

export interface MultiplayerRegistryData {
    // Coéquipiers CONNECTÉS, sert à créer les fantômes (voir GameSync).
    players:      PartyPlayer[];
    selfSocketId: string | undefined;
    // Toute la party, même les pas encore reconnectés : Player.preload charge tous les skins d'avance.
    roster?:      PartyPlayer[];
}

// Ce que GameSync attend d'un ennemi pour l'afficher (Woodman, Bat, ... et les boss).
export interface SyncableEnemy {
    id:            string;
    // Index de session dans les instantanés 'world', annoncé dans 'enemy_spawn' / 'story_state'.
    idx?:          number;
    maxHp:         number;
    sprite:        Phaser.GameObjects.Sprite;
    setHpFromServer: (hp: number) => void;
    // anim et flipX obligatoires : sinon les boss (2 paramètres) ne compilent pas.
    setPositionFromServer: (x: number, y: number, anim: string | null, flipX: boolean) => void;
    // Un joueur (moi compris) vient de toucher cet ennemi : clignotement (le recul est dans les positions du serveur).
    flashOnHit: () => void;
    // Mort décidée par le serveur ; dropType et x/y = le butin qu'il a tiré et l'endroit où il tombe.
    forceDie:      (dropType?: ItemType | null, x?: number, y?: number, fromX?: number, fromY?: number) => void;
    // Optionnel : ennemi à télégraphe (Electrode), le "!" s'affiche quand le serveur annonce l'alerte.
    remoteAlert?:  () => void;
}

// Ce que GameSync attend d'une caisse poussable pour la synchroniser.
export interface SyncableBox {
    id:                  string;
    sprite:              Phaser.GameObjects.Sprite;
    setPositionFromServer: (x: number, y: number) => void;
    // Rattrapage initial ('object_states') : comme setPositionFromServer, sans marquer la caisse comme possédée.
    setCatchUpPosition:  (x: number, y: number) => void;
    // Vrai tant qu'un AUTRE client possède cette caisse (voir Box.isRemoteOwned).
    isRemoteOwned?:      (now: number) => boolean;
}

// Ce que GameSync attend d'un butin (pièce/cœur/clé) : le serveur décide qui le ramasse.
export interface SyncableDrop {
    id:      string;
    type:    ItemType;
    // Marque l'objet comme ramassé et joue son animation. true la première fois seulement.
    collect: () => boolean;
}

// Un boss (Dragon, Ange) : bouge comme un ennemi ('world') ; ici seulement ses flammes / tornades à dessiner.
export interface SyncableBoss {
    id:              string;
    applyRemoteSpecialAttack: (patches: { x: number; y: number; angleDeg: number }[]) => void;
}

// Un PNJ qui erre (villageois, princesse) : le serveur le déplace, le client l'affiche.
export interface SyncableNpc {
    id:                  string;
    sprite:              Phaser.GameObjects.Sprite;
    applyServerState:    (x: number, y: number, walking: boolean, facing: "front" | "back" | "left" | "right") => void;
    // Vrai pendant une cinématique locale (princesse en dialogue) : on ne suit plus le serveur.
    isLocallyDriven?:    () => boolean;
}

/** Un ennemi qui apparaît : tout ce qu'il faut pour l'afficher chez chacun. */
export interface EnemySpawnPayload {
    enemyId: string;
    kind:    string;
    x:       number;
    y:       number;
    hp:      number;
    speed:   number;
    // Index de session (voir WorldSnapshotPayload) et PV max.
    idx?:    number;
    maxHp?:  number;
    // La salle dont cet ennemi fait partie.
    scene?:  string;
}

export interface GameSyncOptions {
    enemies?:      SyncableEnemy[];
    extraEnemies?: SyncableEnemy[];
    boxes?:        SyncableBox[];
    drops?:        SyncableDrop[];
    bosses?:       SyncableBoss[];
    npcs?:         SyncableNpc[];
    onRemoteSceneChange?: (scene: string, data?: Record<string, unknown>) => void;
    // Appelé UNIQUEMENT quand le serveur confirme que CE client a ramassé le butin (voir 'drop_collected').
    onDropClaimed?:       (drop: SyncableDrop) => void;
    // Pièces de la run de CE joueur, comptées par le SERVEUR : le HUD recopie ce chiffre (BaseDungeonScene.setRunCoins).
    onRunCoins?:          (coins: number) => void;
    // 'game_over_all' : plus AUCUN joueur de la party n'est en vie, la scène affiche son écran de game over.
    onRemoteGameOver?:    () => void;
    // CE joueur est ressuscité, x/y = position à laquelle réapparaître.
    onPlayerRespawn?:     (x: number, y: number, allyMounted?: boolean) => void;
    // Le serveur a fini d'enregistrer le Match (victoire ou défaite) ou répond à 'request_match_stats'.
    onMatchStats?:        (stats: MatchStatsPayload) => void;
    // Le serveur a accepté le dialogue de la princesse (donjons 5 et 12) : la scène le joue, en même temps chez tous.
    onCutscene?:         (id: string, fromX?: number, fromY?: number) => void;
    // Un AUTRE joueur descend d'une monture : position réelle du Lapras relâché (voir Dungeon7Scene).
    onMountDismount?:    (id: string, x: number, y: number) => void;
    // ── Simulation serveur ───────────────────────────────────────────────────
    // CE joueur vient d'être touché / soigné / replacé : le serveur décide, la scène n'applique que la conséquence.
    onPlayerHurt?:    (payload: PlayerHurtPayload) => void;
    onPlayerHealed?:  (payload: PlayerHealedPayload) => void;
    onPlayerCorrect?: (payload: PlayerCorrectPayload) => void;
    // Histoire : un ennemi apparaît (groupe déclenché par un interrupteur) et le monde complet à la construction.
    onEnemySpawn?:    (spawn: EnemySpawnPayload) => void;
    onStoryState?:    (state: StoryStatePayload) => void;
    // Donjon 7 : le serveur a accepté (ou fait descendre) CE joueur d'un Lapras.
    onMountState?:    (state: MountStatePayload) => void;
}
