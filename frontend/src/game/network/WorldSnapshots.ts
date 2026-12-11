// WorldSnapshots.ts : les positions des ennemis et des PNJ, à partir de l'event 'world' (50 fois/s).

import Phaser from "phaser";
import type { Player } from "../entities/players/Player";
import { spritesTouch } from "../entities/networkBody";
import type { DebugOverlay } from "../ui/DebugOverlay";
import type { WorldSnapshotPayload } from "./types";
import type { SyncableEnemy, SyncableNpc } from "./syncTypes";

// Retard d'affichage : 80 ms = 4 photos. Trop grand : un ennemi rapide semble toucher sans toucher. Trop petit : saccades.
const ENEMY_INTERP_DELAY_MS = 80;
// Fréquence de repli si une photo n'annonce pas la sienne (WorldSnapshotPayload.hz).
const DEFAULT_WORLD_HZ = 50;
// Si le flux prend du retard, on prolonge le dernier mouvement connu au plus ce temps, au lieu de figer puis de sauter.
const ENEMY_EXTRAPOLATE_MAX_MS = 150;
// Au-delà, saut direct au lieu de glisser (téléport de Gengar / Ange, changement de salle).
const ENEMY_TELEPORT_DIST   = 64;
const ENEMY_MAX_SNAPSHOTS   = 20;

// Une photo rangée pour un ennemi : heure (horloge locale), position, vitesse, animation, retourné ou non.
type EnemySnap = { time: number; x: number; y: number; vx: number; vy: number; anim: string; flipX: boolean };
// Une photo rangée pour un PNJ : heure, position, est-ce qu'il marche, sa direction.
type NpcSnap = { time: number; x: number; y: number; walking: boolean; facing: "front" | "back" | "left" | "right" };

export class WorldSnapshots {
    private player:       Player;
    // Références VIVANTES (les mêmes tableaux que GameSync et la scène).
    private enemies:      SyncableEnemy[];
    private extraEnemies: SyncableEnemy[];
    private npcs:         SyncableNpc[];

    // Instantanés reçus par ennemi / PNJ (heure LOCALE de réception), voir placeServerEnemies.
    private enemySnaps = new Map<string, EnemySnap[]>();
    private npcSnaps = new Map<string, NpcSnap[]>();
    // Écart entre l'horloge du serveur et la nôtre (le plus petit vu) : on date les photos à leur ENVOI, pas à leur
    // arrivée, pour que les paquets groupés ne fassent pas d'à-coups (même principe que SnapshotBuffer.push).
    private worldClockOffset: number | null = null;
    private lastWorldTick = -1;

    constructor(player: Player, enemies: SyncableEnemy[], extraEnemies: SyncableEnemy[], npcs: SyncableNpc[]) {
        this.player       = player;
        this.enemies      = enemies;
        this.extraEnemies = extraEnemies;
        this.npcs         = npcs;
    }

    /** Range une photo 'world' (déjà vérifiée pour notre salle par GameSync.handleWorld) dans la file de chaque ennemi / PNJ. */
    receive(snap: WorldSnapshotPayload, debugOverlay: DebugOverlay | undefined): void {
        const arrival = performance.now();
        const hz      = snap.hz ?? DEFAULT_WORLD_HZ;
        debugOverlay?.onSnapshot(snap.tick, arrival, hz);
        const sent    = snap.tick * 1000 / hz;
        // Un numéro de pas qui recule : nouveau monde (Restart, nouvelle salle). On repart d'une horloge neuve.
        if (snap.tick < this.lastWorldTick) {
            this.worldClockOffset = null;
            this.enemySnaps.clear();
            this.npcSnaps.clear();
        }
        this.lastWorldTick = snap.tick;
        const gap = arrival - sent;
        if (this.worldClockOffset === null || gap < this.worldClockOffset) {
            this.worldClockOffset = gap;
        }
        const now = sent + this.worldClockOffset;

        // Le serveur désigne chaque ennemi par un numéro (idx) : on fait la table numéro -> ennemi.
        const byIdx = new Map<number, SyncableEnemy>();
        for (const enemy of [...this.enemies, ...this.extraEnemies]) {
            if (enemy.idx !== undefined) {
                byIdx.set(enemy.idx, enemy);
            }
        }

        // Ennemis : on ajoute la nouvelle photo à la file de chacun.
        for (const serverEnemy of snap.enemies) {
            const enemy = byIdx.get(serverEnemy.i);
            if (!enemy) continue;
            let snapshots = this.enemySnaps.get(enemy.id);
            if (!snapshots) {
                snapshots = [];
                this.enemySnaps.set(enemy.id, snapshots);
            }
            const prev = snapshots[snapshots.length - 1];
            if (prev && now <= prev.time) continue;                       // paquet plus vieux que le dernier : ignoré
            // Vitesse entre les deux derniers instantanés, pour prolonger le mouvement si le flux prend du retard.
            let vx = 0;
            let vy = 0;
            if (prev && Math.hypot(serverEnemy.x - prev.x, serverEnemy.y - prev.y) <= ENEMY_TELEPORT_DIST) {
                vx = (serverEnemy.x - prev.x) / (now - prev.time);
                vy = (serverEnemy.y - prev.y) / (now - prev.time);
            }
            snapshots.push({
                time:  now,
                x:     serverEnemy.x,
                y:     serverEnemy.y,
                vx,
                vy,
                anim:  serverEnemy.a,
                flipX: serverEnemy.f === 1,
            });
            if (snapshots.length > ENEMY_MAX_SNAPSHOTS) snapshots.shift();
        }

        // PNJ : pareil.
        for (const serverNpc of snap.npcs ?? []) {
            let snapshots = this.npcSnaps.get(serverNpc.id);
            if (!snapshots) {
                snapshots = [];
                this.npcSnaps.set(serverNpc.id, snapshots);
            }
            const prev = snapshots[snapshots.length - 1];
            if (prev && now <= prev.time) continue;
            snapshots.push({
                time:    now,
                x:       serverNpc.x,
                y:       serverNpc.y,
                walking: serverNpc.w === 1,
                facing:  serverNpc.f,
            });
            if (snapshots.length > ENEMY_MAX_SNAPSHOTS) snapshots.shift();
        }
    }

    /** Un ennemi est mort : on oublie ses instantanés (voir GameSync.handleEnemyDead). */
    forgetEnemy(enemyId: string): void {
        this.enemySnaps.delete(enemyId);
    }

    /** Place les ennemis (après le déplacement du joueur local, voir GameSync.onPostUpdate) à leur position d'il y a 80 ms. */
    placeServerEnemies(): void {
        const displayTime = performance.now() - ENEMY_INTERP_DELAY_MS;
        const playerX = this.player.sprite.x;
        const playerY = this.player.sprite.y;
        for (const enemy of [...this.enemies, ...this.extraEnemies]) {
            const snapshots = this.enemySnaps.get(enemy.id);
            if (!snapshots || snapshots.length === 0 || !enemy.sprite.active) continue;
            // On jette les photos trop vieilles : il reste "older" (avant displayTime) et "newer" (après).
            while (snapshots.length >= 2 && snapshots[1].time <= displayTime) snapshots.shift();
            const older = snapshots[0];
            const newer = snapshots[1];
            let x = older.x;
            let y = older.y;
            if (newer && displayTime > older.time) {
                if (Math.hypot(newer.x - older.x, newer.y - older.y) > ENEMY_TELEPORT_DIST) {
                    x = newer.x;
                    y = newer.y;
                } else {
                    // progress : 0 = sur "older", 1 = sur "newer".
                    const progress = (displayTime - older.time) / (newer.time - older.time);
                    x = Phaser.Math.Linear(older.x, newer.x, progress);
                    y = Phaser.Math.Linear(older.y, newer.y, progress);
                }
            } else if (!newer && displayTime > older.time) {
                // Le flux a du retard : on prolonge le dernier mouvement (borné) au lieu de figer puis de sauter à la reprise.
                const ahead = Math.min(displayTime - older.time, ENEMY_EXTRAPOLATE_MAX_MS);
                x = older.x + older.vx * ahead;
                y = older.y + older.vy * ahead;
            }
            // Au contact du joueur (ennemis solides) : position exacte, sans arrondi.
            if (spritesTouch(this.player.sprite, enemy.sprite)) {
                enemy.setPositionFromServer(x, y, older.anim, older.flipX);
            } else {
                // On arrondit l'écart avec le joueur à un pixel entier : sinon l'ennemi tremble quand la caméra bouge.
                enemy.setPositionFromServer(playerX + Math.round(x - playerX), playerY + Math.round(y - playerY), older.anim, older.flipX);
            }
        }
    }

    /** Les PNJ : même interpolation que les ennemis (voir placeServerEnemies). */
    placeServerNpcs(): void {
        const displayTime = performance.now() - ENEMY_INTERP_DELAY_MS;
        const playerX = this.player.sprite.x;
        const playerY = this.player.sprite.y;
        for (const npc of this.npcs) {
            const snapshots = this.npcSnaps.get(npc.id);
            if (!snapshots) continue;
            if (snapshots.length === 0) continue;
            if (!npc.sprite.active) continue;
            if (npc.isLocallyDriven?.()) continue;
            while (snapshots.length >= 2 && snapshots[1].time <= displayTime) snapshots.shift();
            const older = snapshots[0];
            const newer = snapshots[1];
            let x = older.x;
            let y = older.y;
            if (newer && displayTime > older.time && Math.hypot(newer.x - older.x, newer.y - older.y) <= ENEMY_TELEPORT_DIST) {
                const progress = (displayTime - older.time) / (newer.time - older.time);
                x = Phaser.Math.Linear(older.x, newer.x, progress);
                y = Phaser.Math.Linear(older.y, newer.y, progress);
            } else if (newer && displayTime > older.time) {
                x = newer.x;
                y = newer.y;
            }
            // Au contact du joueur, on garde la position exacte du serveur.
            if (spritesTouch(this.player.sprite, npc.sprite)) {
                npc.applyServerState(x, y, older.walking, older.facing);
            } else {
                // On arrondit l'écart avec le joueur à un pixel entier : sinon le PNJ tremble quand la caméra bouge.
                npc.applyServerState(playerX + Math.round(x - playerX), playerY + Math.round(y - playerY), older.walking, older.facing);
            }
        }
    }
}
