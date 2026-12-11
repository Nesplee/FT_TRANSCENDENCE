// GameSync.ts : le facteur. Écoute le socket, envoie ma position, gère les fantômes, caisses, butins. Une instance par scène.
import Phaser from "phaser";
import { socketManager } from "./SocketManager";
import { Player } from "../entities/players/Player";
import { RemotePlayer } from "../entities/players/RemotePlayer";
import { DEBUG } from "../constants";
import { DebugOverlay } from "../ui/DebugOverlay";
import { WorldSnapshots } from "./WorldSnapshots";
import type {
    MultiplayerRegistryData,
    SyncableEnemy,
    SyncableBox,
    SyncableDrop,
    SyncableBoss,
    SyncableNpc,
    EnemySpawnPayload,
    GameSyncOptions,
} from "./syncTypes";
import type {
    PartyPlayer,
    PlayerMovedPayload,
    PlayerAttackedPayload,
    PlayerLeftPayload,
    PlayersUpdatedPayload,
    EnemyUpdatePayload,
    EnemyDeadPayload,
    BoxUpdatePayload,
    ObjectStatePayload,
    SceneChangedPayload,
    DropCollectedPayload,
    BossFirePayload,
    MountStatePayload,
    PlayerDownPayload,
    PlayerRespawnPayload,
    PlayerHurtPayload,
    PlayerHealedPayload,
    PlayerCorrectPayload,
    WorldSnapshotPayload,
    StoryStatePayload,
    MatchStatsPayload,
} from "./types";

const EMIT_INTERVAL_MS = 50; // ~20 ticks/seconde, suffisant pour un RPG lent

// Lissage des caisses poussées par un AUTRE joueur.
const BOX_FOLLOW_SPEED      = 0.25; // à chaque image, la caisse fait 25 % du chemin restant
const BOX_TELEPORT_DISTANCE = 96;   // px : plus loin que ça, on la pose directement
const BOX_ARRIVED_DISTANCE  = 0.5;  // px : plus près que ça, elle est arrivée
const BOX_MOVE_EPSILON  = 0.5; // px, ignore le bruit flottant, évite de spammer le réseau

// Plan de la classe (chaque partie a son titre "// ── N. ..." plus bas) :
//   1. Données              2. Démarrage / arrêt          3. Chaque image
//   4. Envoi au serveur     5. Coéquipiers (fantômes)     6. Mon joueur
//   7. Ennemis et boss      8. Caisses, leviers, coffres  9. Butin et pièces
//  10. Histoire, scènes, fin de partie
//
// Règle de nom : l'event socket 'player_moved' est traité par handlePlayerMoved, 'world' par handleWorld, etc.

// L'objet est créé dans BaseScene.ts (voir `new GameSync`), une fois par scène.
export class GameSync {
    // ── 1. Données ───────────────────────────────────────────────────────────

    private scene:  Phaser.Scene;
    private player: Player;
    private socket  = socketManager.connect();
    // Références VIVANTES (pas des copies) : des ennemis peuvent être ajoutés après coup (interrupteur).
    private enemies:      SyncableEnemy[];
    private extraEnemies: SyncableEnemy[];
    private boxes:        SyncableBox[];
    private drops:        SyncableDrop[];
    private bosses:       SyncableBoss[];
    private npcs:         SyncableNpc[];

    // Fonctions données par la scène (voir GameSyncOptions) : on les appelle quand le serveur annonce quelque chose.
    private onPlayerHurt?:        (payload: PlayerHurtPayload) => void;
    private onPlayerHealed?:      (payload: PlayerHealedPayload) => void;
    private onPlayerCorrect?:     (payload: PlayerCorrectPayload) => void;
    private onEnemySpawn?:        (spawn: EnemySpawnPayload) => void;
    private onStoryState?:        (state: StoryStatePayload) => void;
    private onMountState?:        (state: MountStatePayload) => void;
    private onRemoteSceneChange?: (scene: string, data?: Record<string, unknown>) => void;
    private onDropClaimed?:       (drop: SyncableDrop) => void;
    private onRunCoins?:          (coins: number) => void;
    private onRemoteGameOver?:    () => void;
    private onPlayerRespawn?:     (x: number, y: number, allyMounted?: boolean) => void;
    private onMatchStats?:        (stats: MatchStatsPayload) => void;
    private onCutscene?:          (id: string, fromX?: number, fromY?: number) => void;
    private onMountDismount?:     (id: string, x: number, y: number) => void;

    // Ennemis et PNJ venus de l'instantané 'world' : tout le calcul est dans WorldSnapshots.ts.
    private worldSnapshots: WorldSnapshots;
    private debugOverlay?: DebugOverlay;

    // Les fantômes des coéquipiers, rangés par socketId.
    private ghosts = new Map<string, RemotePlayer>();
    private lastEmitAt    = 0;
    private lastSentAnim: string | null = null;
    private lastBoxPos    = new Map<string, { x: number; y: number }>();
    // Caisse poussée par un AUTRE joueur : cible rejointe en douceur (voir followRemoteBoxes), pas téléportée.
    private remoteBoxTargets = new Map<string, { x: number; y: number }>();
    // État des leviers / coffres / portes, tel que le serveur l'annonce ('object_state').
    private objectStates  = new Map<string, boolean>();
    // Butins ramassés avant que leur DropItem existe (pendant la mort de l'ennemi) : à ne pas faire apparaître ensuite.
    private remoteCollectedDrops = new Set<string>();
    private destroyed     = false;

    // ── 2. Démarrage / arrêt ─────────────────────────────────────────────────

    constructor(scene: Phaser.Scene, player: Player, options: GameSyncOptions = {}) {
        this.scene               = scene;
        this.player              = player;
        this.enemies             = options.enemies ?? [];
        this.extraEnemies        = options.extraEnemies ?? [];
        this.boxes               = options.boxes ?? [];
        this.drops               = options.drops ?? [];
        this.bosses              = options.bosses ?? [];
        this.npcs                = options.npcs ?? [];
        // On donne les MÊMES tableaux (pas des copies) : WorldSnapshots voit les ennemis ajoutés plus tard.
        this.worldSnapshots      = new WorldSnapshots(this.player, this.enemies, this.extraEnemies, this.npcs);
        this.onRemoteSceneChange = options.onRemoteSceneChange;
        this.onDropClaimed       = options.onDropClaimed;
        this.onRunCoins          = options.onRunCoins;
        this.onRemoteGameOver    = options.onRemoteGameOver;
        this.onPlayerRespawn     = options.onPlayerRespawn;
        this.onMatchStats        = options.onMatchStats;
        this.onCutscene          = options.onCutscene;
        this.onMountDismount     = options.onMountDismount;
        this.onPlayerHurt        = options.onPlayerHurt;
        this.onPlayerHealed      = options.onPlayerHealed;
        this.onPlayerCorrect     = options.onPlayerCorrect;
        this.onEnemySpawn        = options.onEnemySpawn;
        this.onStoryState        = options.onStoryState;
        this.onMountState        = options.onMountState;

        // Position de départ de chaque caisse : sinon le premier update() croirait qu'elles ont toutes bougé.
        this.boxes.forEach(box => this.lastBoxPos.set(box.id, { x: box.sprite.x, y: box.sprite.y }));

        // Liste de départ, peut-être incomplète (reconnexion en cours) : handlePlayersUpdated rattrape.
        const data = scene.game.registry.get("multiplayer") as MultiplayerRegistryData | undefined;
        if (data) {
            data.players
                .filter(partyPlayer => partyPlayer.socketId !== data.selfSocketId)
                .forEach(partyPlayer => this.spawnGhost(partyPlayer));
        }

        // Scène prête : le serveur accepte notre prochaine position (avant, elle venait encore de l'ancienne salle).
        this.socket.emit("scene_arrived");

        // Un event du serveur = une fonction handle... (même nom, écrit autrement).
        // Écrites avec => pour que socket.off() retrouve et enlève exactement la même fonction.
        this.socket.on("world",           this.handleWorld);
        this.socket.on("player_hurt",     this.handlePlayerHurt);
        this.socket.on("player_healed",   this.handlePlayerHealed);
        this.socket.on("player_correct",  this.handlePlayerCorrect);
        this.socket.on("enemy_spawn",     this.handleEnemySpawn);
        this.socket.on("story_state",     this.handleStoryState);
        this.socket.on("mount_state",     this.handleMountState);
        this.socket.on("player_moved",    this.handlePlayerMoved);
        this.socket.on("player_attacked", this.handlePlayerAttacked);
        this.socket.on("player_left",     this.handlePlayerLeft);
        this.socket.on("players_updated", this.handlePlayersUpdated);
        this.socket.on("enemy_update",    this.handleEnemyUpdate);
        this.socket.on("enemy_dead",      this.handleEnemyDead);
        this.socket.on("enemy_alert",     this.handleEnemyAlert);
        this.socket.on("box_update",      this.handleBoxUpdate);
        this.socket.on("object_state",    this.handleObjectState);
        this.socket.on("scene_changed",   this.handleSceneChanged);
        this.socket.on("drop_collected",  this.handleDropCollected);
        this.socket.on("boss_fire",       this.handleBossFire);
        this.socket.on("game_over_all",   this.handleGameOverAll);
        this.socket.on("player_down",     this.handlePlayerDown);
        this.socket.on("player_respawn",  this.handlePlayerRespawn);
        this.socket.on("match_stats",     this.handleMatchStats);
        this.socket.on("cutscene",        this.handleCutscene);
        this.socket.on("mount_dismount",  this.handleMountDismount);
        this.socket.on("object_states",   this.handleObjectStates);
        // Reconnexion en pleine scène : on rattrape ce qui a été diffusé pendant la coupure.
        this.socket.on("connect",         this.handleConnect);
        // Ma propre reconnexion : game-main.tsx range la liste à jour dans le registry (voir handleOwnRejoin).
        scene.game.registry.events.on("changedata-multiplayer", this.handleOwnRejoin);

        this.debugOverlay = new DebugOverlay(scene, DEBUG);

        // Une scène est détruite/relancée à chaque transition : sans ce nettoyage les listeners s'empileraient.
        scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.destroy());
        scene.events.once(Phaser.Scenes.Events.DESTROY,  () => this.destroy());

        // Placement des fantômes, ennemis et PNJ : voir onPostUpdate.
        scene.events.on(Phaser.Scenes.Events.POST_UPDATE, this.onPostUpdate);

        // Rattrape l'état des déclencheurs (coffres, leviers, portes...) et les positions de caisses.
        if (this.socket.connected) this.socket.emit("request_object_states");
    }

    // Peut être appelé deux fois (SHUTDOWN puis DESTROY) : le flag `destroyed` fait sortir tout de suite la 2e fois.
    destroy(): void {
        if (this.destroyed) return;
        this.destroyed = true;

        this.socket.off("world",           this.handleWorld);
        this.socket.off("player_hurt",     this.handlePlayerHurt);
        this.socket.off("player_healed",   this.handlePlayerHealed);
        this.socket.off("player_correct",  this.handlePlayerCorrect);
        this.socket.off("enemy_spawn",     this.handleEnemySpawn);
        this.socket.off("story_state",     this.handleStoryState);
        this.socket.off("mount_state",     this.handleMountState);
        this.socket.off("player_moved",    this.handlePlayerMoved);
        this.socket.off("player_attacked", this.handlePlayerAttacked);
        this.socket.off("player_left",     this.handlePlayerLeft);
        this.socket.off("players_updated", this.handlePlayersUpdated);
        this.socket.off("enemy_update",    this.handleEnemyUpdate);
        this.socket.off("enemy_dead",      this.handleEnemyDead);
        this.socket.off("enemy_alert",     this.handleEnemyAlert);
        this.socket.off("box_update",      this.handleBoxUpdate);
        this.socket.off("object_state",    this.handleObjectState);
        this.socket.off("scene_changed",   this.handleSceneChanged);
        this.socket.off("drop_collected",  this.handleDropCollected);
        this.socket.off("boss_fire",       this.handleBossFire);
        this.socket.off("game_over_all",   this.handleGameOverAll);
        this.socket.off("player_down",     this.handlePlayerDown);
        this.socket.off("player_respawn",  this.handlePlayerRespawn);
        this.socket.off("match_stats",     this.handleMatchStats);
        this.socket.off("cutscene",        this.handleCutscene);
        this.socket.off("mount_dismount",  this.handleMountDismount);
        this.socket.off("object_states",   this.handleObjectStates);
        this.socket.off("connect",         this.handleConnect);
        this.scene.game.registry.events.off("changedata-multiplayer", this.handleOwnRejoin);
        this.scene.events.off(Phaser.Scenes.Events.POST_UPDATE, this.onPostUpdate);

        this.ghosts.forEach(ghost => ghost.destroy());
        this.ghosts.clear();
        this.debugOverlay?.destroy();
        this.debugOverlay = undefined;
    }

    // ── 3. Chaque image ──────────────────────────────────────────────────────
    // Deux fonctions tournent à chaque image : update() ENVOIE ma position, onPostUpdate() PLACE les autres.

    /** Appelé chaque frame depuis la scène (update). */
    update(time: number): void {
        if (this.destroyed) return;

        // Frein : update tourne 60 fois/s, on n'envoie que toutes les 50 ms.
        if (time - this.lastEmitAt < EMIT_INTERVAL_MS) return;
        this.lastEmitAt = time;

        const anim = this.player.currentAnimKey;
        // Pas connecté : on n'envoie rien, sinon les vieux messages repartiraient tous à la reconnexion.
        if (!this.socket.connected) return;
        // bx/by : centre de la hitbox, utilisé par la sim du serveur. x/y : position du sprite, relayée aux fantômes.
        const body = this.player.sprite.body as Phaser.Physics.Arcade.Body;
        this.socket.emit("player_move", {
            x:    this.player.sprite.x,
            y:    this.player.sprite.y,
            bx:   body.center.x,
            by:   body.center.y,
            dir:  this.player.facingDir,
            anim,
            // Heure d'envoi, pour le glissement chez les autres (voir SnapshotBuffer.push).
            t:    performance.now(),
        });

        // Animation des autres, seulement au DÉBUT de l'attaque (les dégâts viennent de 'attack').
        if (anim?.startsWith("attack-") && anim !== this.lastSentAnim) {
            this.socket.emit("player_attack", { dir: this.player.facingDir });
        }
        this.lastSentAnim = anim;

        // On envoie seulement les caisses que JE pousse ; les autres arrivent par 'box_update'.
        this.boxes.forEach(box => {
            if (box.isRemoteOwned?.(time)) return;
            const last = this.lastBoxPos.get(box.id);
            const { x, y } = box.sprite;
            if (last && Math.abs(last.x - x) < BOX_MOVE_EPSILON && Math.abs(last.y - y) < BOX_MOVE_EPSILON) return;
            this.lastBoxPos.set(box.id, { x, y });
            this.socket.emit("box_moved", { boxId: box.id, x, y });
        });
    }

    /**
     * Place fantômes, ennemis et PNJ à chaque image, APRÈS que la physique a déplacé le joueur local (POST_UPDATE) :
     * plus tôt, on lirait sa position de l'image d'avant et tout tremblerait quand la caméra défile.
     */
    private onPostUpdate = (): void => {
        if (this.destroyed) return;
        this.ghosts.forEach(ghost => ghost.update(this.player.sprite));
        this.worldSnapshots.placeServerEnemies();
        this.worldSnapshots.placeServerNpcs();
        this.followRemoteBoxes();
        this.debugOverlay?.update(this.enemies.length + this.extraEnemies.length);
    };

    // ── 4. Envoi au serveur (intentions) ─────────────────────────────────────
    // Le client ne décide rien : il dit seulement "je veux faire ça", le serveur vérifie et répond.

    /** Intention d'attaque : le serveur calcule la zone, les cibles touchées et les dégâts. */
    reportAttack(dx: number, dy: number): void {
        this.socket.emit("attack", { dx, dy });
    }

    /** « J'actionne cet objet » (levier, coffre, porte à clé...) : le serveur vérifie puis diffuse 'object_state'. */
    reportState(id: string, value: boolean): void {
        this.socket.emit("object_state", { id, value });
    }

    /** « Je parle à la princesse » : le serveur accepte si tout le monde est près d'elle, puis lance le dialogue chez tous. */
    reportCutscene(): void {
        this.socket.emit("cutscene");
    }

    /** Demande les stats du match EN COURS (touche 'h'), la réponse arrive par onMatchStats. */
    requestMatchStats(): void {
        this.socket.emit("request_match_stats");
    }

    /** Réclame le récap de fin de donjon ('CLEARED') mis de côté par le serveur (voir HouseScene). */
    requestRunRecap(): void {
        this.socket.emit("request_run_recap");
    }

    /** Demande le monde du serveur pour la scène qu'on vient de construire (histoire). */
    requestStoryState(): void {
        this.socket.emit("request_story_state");
    }

    /** Demande à passer une porte (le serveur vérifie). Sans réponse en 2 s, on accepte plutôt que figer le joueur. */
    requestSceneChange(scene: string, data?: Record<string, unknown>): Promise<boolean> {
        return new Promise(resolve => {
            const timer = setTimeout(() => resolve(true), 2000);
            // Appelée quand le serveur répond : on annule le minuteur et on donne la réponse.
            const onAnswer = (ok: boolean) => {
                clearTimeout(timer);
                resolve(ok !== false);
            };
            this.socket.emit("scene_change", { scene, data }, onAnswer);
        });
    }

    // ── 5. Coéquipiers (fantômes) ────────────────────────────────────────────

    /** Crée le fantôme d'un coéquipier à sa dernière position connue, sinon caché jusqu'à son premier 'player_moved'. */
    private spawnGhost(p: PartyPlayer): void {
        const known = p.x !== undefined && p.y !== undefined;
        const ghost = new RemotePlayer(
            this.scene,
            known ? p.x! : this.player.sprite.x,
            known ? p.y! : this.player.sprite.y,
            p.username, p.sprite ?? "finn", known,
        );
        // Déjà à terre (son 'player_down' est arrivé avant ce fantôme) : il reste masqué.
        if (p.down) ghost.setDown(true);
        this.ghosts.set(p.socketId, ghost);
    }

    /** Corps des coéquipiers vivants (voir RemotePlayer.getBodyRect), bloque les caisses. */
    getRemoteBodies(): { x: number; y: number; w: number; h: number }[] {
        return Array.from(this.ghosts.values())
            .filter(ghost => !ghost.isDown)
            .map(ghost => ghost.getBodyRect());
    }

    /** Positions des autres joueurs de la party (minimap, caisses). Exclut les coéquipiers à terre. */
    getRemotePositions(): { x: number; y: number }[] {
        return Array.from(this.ghosts.values())
            // hasKnownPosition : un fantôme sans position connue est encore caché sur le joueur LOCAL.
            .filter(ghost => !ghost.isDown && ghost.hasKnownPosition)
            .map(ghost => ({ x: ghost.sprite.x, y: ghost.sprite.y }));
    }

    /** Un fantôme, de préférence vivant : point de réapparition (voir handlePlayerRespawn). */
    getFirstRemoteSprite(): Phaser.GameObjects.Sprite | undefined {
        const ghosts = Array.from(this.ghosts.values());
        return (ghosts.find(g => !g.isDown) ?? ghosts[0])?.sprite;
    }

    /** Coéquipier à regarder pendant qu'on est à terre : son sprite (caméra) et son pseudo. */
    getSpectateTarget(): { sprite: Phaser.GameObjects.Sprite; username: string } | undefined {
        const ghosts = Array.from(this.ghosts.values());
        const ghost  = ghosts.find(g => !g.isDown) ?? ghosts[0];
        return ghost ? { sprite: ghost.sprite, username: ghost.username } : undefined;
    }

    // 'player_moved' : un coéquipier a bougé, son fantôme le rejoint en douceur.
    private handlePlayerMoved = ({ socketId, x, y, dir, anim, t }: PlayerMovedPayload): void => {
        // Fantôme peut-être déjà supprimé (player_move arrivé après son player_left).
        this.ghosts.get(socketId)?.setTarget(x, y, dir, anim, t);
    };

    // 'player_attacked' : un coéquipier attaque, son fantôme joue l'animation.
    private handlePlayerAttacked = ({ socketId, dir }: PlayerAttackedPayload): void => {
        this.ghosts.get(socketId)?.playAttack(dir);
    };

    // 'player_left' : un coéquipier a quitté : on enlève son fantôme et on affiche un bandeau.
    private handlePlayerLeft = ({ socketId, username, isHost }: PlayerLeftPayload): void => {
        const ghost = this.ghosts.get(socketId);
        // Départ de l'hôte : 'party_closed' affiche déjà son message (game-main.tsx).
        if (!isHost) this.showLeftBanner(username ?? ghost?.username ?? "A player");
        ghost?.destroy();
        this.ghosts.delete(socketId);
    };

    /** Bandeau discret "X left the game", voir handlePlayerLeft. */
    private showLeftBanner(username: string): void {
        const cam = this.scene.cameras.main;
        const text = this.scene.add.text(cam.width / 2, 40, `${username} left the game`, {
            fontFamily:      "'Press Start 2P', monospace",
            fontSize:        "10px",
            color:           "#ffffff",
            stroke:          "#000000",
            strokeThickness: 3,
            align:           "center",
        })
            .setOrigin(0.5, 0)
            .setScrollFactor(0)
            .setDepth(1000)
            .setAlpha(0);

        this.scene.tweens.add({
            targets:    text,
            alpha:      1,
            duration:   200,
            yoyo:       true,
            hold:       2200,
            onComplete: () => text.destroy(),
        });
    }

    // Un AUTRE joueur s'est reconnecté : on enlève les fantômes d'anciens socketId et on crée les manquants.
    private handlePlayersUpdated = ({ players }: PlayersUpdatedPayload): void => {
        const currentIds = new Set(players.map(p => p.socketId));

        this.ghosts.forEach((ghost, socketId) => {
            if (currentIds.has(socketId)) return;
            ghost.destroy();
            this.ghosts.delete(socketId);
        });

        players
            .filter(p => p.socketId !== this.socket.id && !this.ghosts.has(p.socketId))
            .forEach(p => this.spawnGhost(p));
    };

    // Un AUTRE joueur est à terre : on masque son fantôme (pour moi, c'est 'player_hurt' à 0 PV qui s'en charge).
    private handlePlayerDown = ({ socketId }: PlayerDownPayload): void => {
        if (socketId === this.socket.id) return;
        this.ghosts.get(socketId)?.setDown(true);
    };

    // 'player_respawn' : un joueur revient en vie. Un coéquipier : on réaffiche son fantôme.
    // Moi : on dit à la scène où réapparaître.
    private handlePlayerRespawn = ({ socketId, x, y }: PlayerRespawnPayload): void => {
        if (socketId !== this.socket.id) {
            this.ghosts.get(socketId)?.setDown(false);
            return;
        }
        // Position du serveur, sinon un fantôme, sinon sur place. Allié sur un Lapras (dans l'eau) : la scène nous renvoie au spawn.
        const ally = this.getFirstRemoteSprite();
        const allyMounted = Array.from(this.ghosts.values()).find(g => g.sprite === ally)?.isMounted ?? false;
        const respawnX = x ?? ally?.x ?? this.player.sprite.x;
        const respawnY = y ?? ally?.y ?? this.player.sprite.y;
        this.onPlayerRespawn?.(respawnX, respawnY, allyMounted);
    };

    // ── 6. Mon joueur (le serveur décide : PV, position, monture) ────────────

    private handlePlayerHurt = (payload: PlayerHurtPayload): void => {
        if (payload.socketId === this.socket.id) this.onPlayerHurt?.(payload);
    };

    private handlePlayerHealed = (payload: PlayerHealedPayload): void => {
        this.onPlayerHealed?.(payload);
    };

    /** Position du serveur (centre du corps) vers la position du sprite à poser chez nous : l'écart varie avec le skin et la direction. */
    private toSpritePos(x: number, y: number): { x: number; y: number } {
        const body = this.player.sprite.body as Phaser.Physics.Arcade.Body;
        return { x: x - (body.center.x - this.player.sprite.x), y: y - (body.center.y - this.player.sprite.y) };
    }

    private handlePlayerCorrect = (payload: PlayerCorrectPayload): void => {
        this.onPlayerCorrect?.(this.toSpritePos(payload.x, payload.y));
    };

    private handleMountState = (state: MountStatePayload): void => {
        // Téléport : x/y = centre du corps côté serveur, à convertir. Le Lapras (lx, ly) n'est pas concerné.
        this.onMountState?.(state.teleport ? { ...state, ...this.toSpritePos(state.x, state.y) } : state);
    };

    // ── 7. Monde du serveur : ennemis, PNJ, boss ─────────────────────────────

    /** 'world' : chaque ennemi et PNJ reçoit un instantané daté, rejoint en douceur (voir WorldSnapshots.ts). */
    private handleWorld = (snap: WorldSnapshotPayload): void => {
        // Pendant le fondu d'une porte, on reçoit déjà les photos de la nouvelle salle : on les ignore.
        if (snap.scene && snap.scene !== this.scene.scene.key) return;
        this.worldSnapshots.receive(snap, this.debugOverlay);
    };

    private findEnemy(enemyId: string): SyncableEnemy | undefined {
        return this.enemies.find(e => e.id === enemyId) ?? this.extraEnemies.find(e => e.id === enemyId);
    }

    private handleEnemySpawn = (spawn: EnemySpawnPayload): void => { this.onEnemySpawn?.(spawn); };

    // Un coup vient de toucher un ennemi (le mien comme celui d'un coéquipier) : PV, recul et clignotement.
    private handleEnemyUpdate = ({ enemyId, hp }: EnemyUpdatePayload): void => {
        const enemy = this.findEnemy(enemyId);
        enemy?.setHpFromServer(hp);
        enemy?.flashOnHit();
    };

    private handleEnemyDead = ({ enemyId, dropType, x, y, hitFromX, hitFromY }: EnemyDeadPayload): void => {
        this.worldSnapshots.forgetEnemy(enemyId);
        const enemy = this.findEnemy(enemyId);
        enemy?.forceDie(dropType, x, y, hitFromX, hitFromY);
    };

    // Electrode : le serveur annonce l'alerte (le "!" rouge avant l'explosion).
    private handleEnemyAlert = ({ enemyId }: { enemyId: string }): void => {
        this.findEnemy(enemyId)?.remoteAlert?.();
    };

    // Flammes du Dragon, tornades de l'Ange : le serveur décide où, le client dessine les sprites.
    private handleBossFire = ({ bossId, patches }: BossFirePayload): void => {
        this.bosses.find(b => b.id === bossId)?.applyRemoteSpecialAttack(patches);
    };

    // ── 8. Caisses, leviers, coffres ─────────────────────────────────────────

    private handleBoxUpdate = ({ boxId, x, y }: BoxUpdatePayload): void => {
        // Un AUTRE pousse cette caisse (ou mon déplacement a été refusé) : cible rejointe en douceur par followRemoteBoxes.
        this.remoteBoxTargets.set(boxId, { x, y });
        // Sinon mon update() croirait que je l'ai poussée et la renverrait (ping-pong avec le vrai pousseur).
        this.lastBoxPos.set(boxId, { x, y });
    };

    /** Rapproche d'une frame les caisses poussées par un autre joueur de la dernière position reçue. */
    private followRemoteBoxes(): void {
        this.remoteBoxTargets.forEach((target, boxId) => {
            const box = this.boxes.find(b => b.id === boxId);
            if (!box) {
                this.remoteBoxTargets.delete(boxId);
                return;
            }
            const distance = Phaser.Math.Distance.Between(box.sprite.x, box.sprite.y, target.x, target.y);
            if (distance > BOX_TELEPORT_DISTANCE || distance < BOX_ARRIVED_DISTANCE) {
                box.setPositionFromServer(target.x, target.y);
                this.remoteBoxTargets.delete(boxId);
                return;
            }
            // setPositionFromServer : la caisse reste marquée "poussée par un autre" jusqu'à l'arrivée (voir Box.ts).
            box.setPositionFromServer(
                Phaser.Math.Linear(box.sprite.x, target.x, BOX_FOLLOW_SPEED),
                Phaser.Math.Linear(box.sprite.y, target.y, BOX_FOLLOW_SPEED),
            );
        });
    }

    // 'object_state' : le serveur annonce l'état d'un levier / coffre / porte.
    private handleObjectState = ({ id, value }: ObjectStatePayload): void => {
        this.objectStates.set(id, value);
    };

    /** Réponse à 'request_object_states', rattrapage à la construction de la scène, et à chaque reconnexion. */
    private handleObjectStates = ({ states, boxPositions }: {
        states:        Record<string, boolean>;
        boxPositions?: Record<string, { x: number; y: number }>;
    }): void => {
        Object.entries(states).forEach(([id, value]) => this.objectStates.set(id, value));

        // Caisses déjà déplacées avant mon arrivée : simple rattrapage, personne ne les pousse en ce moment.
        Object.entries(boxPositions ?? {}).forEach(([id, pos]) => {
            this.boxes.find(b => b.id === id)?.setCatchUpPosition(pos.x, pos.y);
            this.lastBoxPos.set(id, pos);
        });
    };

    // 'connect' : le socket vient de se RECONNECTER, on redemande l'état des objets.
    private handleConnect = (): void => {
        this.socket.emit("request_object_states");
    };

    // Moi reconnecté : j'ai pu rater des players_updated / player_left pendant la coupure, on relit la liste à jour.
    private handleOwnRejoin = (_parent: unknown, data: MultiplayerRegistryData): void => {
        this.handlePlayersUpdated({ players: data.players });
    };

    /** Dernier état de cet objet annoncé par le serveur (false si jamais reçu). */
    getRemoteState(id: string): boolean {
        return this.objectStates.get(id) ?? false;
    }

    // ── 9. Butin et pièces ───────────────────────────────────────────────────

    // Le serveur a décidé qui ramasse : le butin disparaît chez tous, seul le ramasseur est récompensé.
    private handleDropCollected = ({ dropId, collectorId, collectorCoins }: DropCollectedPayload): void => {
        // En PREMIER, avant de chercher le DropItem : voir updateMyRunCoins.
        this.updateMyRunCoins(collectorId, collectorCoins);

        const drop = this.drops.find(d => d.id === dropId);
        if (!drop) {
            // Ramassé pendant l'animation de mort de l'ennemi : le DropItem n'existe pas encore, on le note.
            this.remoteCollectedDrops.add(dropId);
            return;
        }

        const justCollected = drop.collect();
        // Filet de sécurité : un éventuel doublon de même identifiant disparaît avec lui.
        this.drops.forEach(d => { if (d !== drop && d.id === dropId) d.collect(); });
        if (justCollected && collectorId === this.socket.id) this.onDropClaimed?.(drop);
    };

    /**
     * Si c'est MOI qui ai ramassé : le HUD affiche le total de pièces compté par le serveur.
     * Appelé en premier dans handleDropCollected, car celui-ci s'arrête tôt si le DropItem n'existe pas encore.
     */
    private updateMyRunCoins(collectorId: string, collectorCoins: number | undefined): void {
        const pickedUpByMe = collectorId === this.socket.id;
        if (!pickedUpByMe) return;
        if (collectorCoins === undefined) return;   // ancien serveur qui n'envoie pas encore ce champ
        this.onRunCoins?.(collectorCoins);
    }

    /** Vrai si ce butin a déjà été ramassé avant que son DropItem n'existe (voir remoteCollectedDrops). */
    isDropAlreadyCollected(id: string): boolean {
        return this.remoteCollectedDrops.has(id);
    }

    // ── 10. Histoire, scènes, fin de partie ──────────────────────────────────

    private handleSceneChanged = ({ scene, data }: SceneChangedPayload): void => {
        this.onRemoteSceneChange?.(scene, data);
    };

    private handleStoryState = (state: StoryStatePayload): void => { this.onStoryState?.(state); };

    private handleCutscene = ({ id, fromX, fromY }: { id: string; fromX?: number; fromY?: number }): void => {
        this.onCutscene?.(id, fromX, fromY);
    };

    private handleMountDismount = ({ id, x, y }: { id: string; x: number; y: number }): void => {
        this.onMountDismount?.(id, x, y);
    };

    private handleMatchStats = (stats: MatchStatsPayload): void => {
        this.onMatchStats?.(stats);
    };

    // 'game_over_all' : PLUS AUCUN joueur de la party n'est en vie, fin réelle de la partie.
    private handleGameOverAll = (): void => {
        this.onRemoteGameOver?.();
    };
}

/** Levier, coffre... : « j'ai appuyé » est envoyé au serveur, on n'ouvre qu'après sa réponse ('object_state'). */
export function checkNetworkedTrigger(pressedHere: boolean, id: string, sync: GameSync | undefined): boolean {
    if (pressedHere) sync?.reportState(id, true);
    return sync?.getRemoteState(id) ?? false;
}
