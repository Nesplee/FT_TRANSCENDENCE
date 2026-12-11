/**
 * File: Dungeon7Scene.ts
 *
 * Role: septième donjon (dungeon7.json), un donjon d'eau avec une monture. Carte 40×30 tuiles (monde et caméra plus
 * grands, tuiles à la taille standard, comme Dungeon9Scene).
 *
 * Spécifique à cette scène :
 *   - Calque "Water" : à pied le joueur est bloqué par l'eau ; sur un Lapras (touche E dans une zone control_mount),
 *     il est bloqué par tout SAUF l'eau (deux colliders activés/désactivés, voir setMounted).
 *   - Gyarados : ennemis aquatiques confinés à l'eau ; chest_1/2/3 toujours présents ; retour vers Dungeon6Scene.
 *
 * Logique commune (murs, butin, caméra, clavier, game over) : BaseScene.
 */

import Phaser from "phaser";
import dungeon7Data from "../../maps/dungeon7.json";
import { Lapras, LAPRAS_TEXTURE } from "../../interactive/Lapras";
import { Chest }        from "../../interactive/Chest";
import {
    MAP_W, MAP_H, COLS, ROWS, SCALE_X, SCALE_Y, SRC_TILE,
    type TiledLayer,
    addObjectZone, getObjects, getProp, getTileData, toScreen, polygonScreenPoints,
} from "../../maps/mapUtils";
import { BaseScene, type DoorTargets } from "../BaseScene";
import { type GameSyncOptions } from "../../network/syncTypes";
import { DEBUG } from "../../constants";
import type { MountStatePayload, StoryStatePayload } from "../../network/types";

const COLS7 = dungeon7Data.width;
const ROWS7 = dungeon7Data.height;

// Taille réelle du monde : mêmes tuiles qu'ailleurs (SCALE_X/Y) mais plus nombreuses (40×30 au lieu de 30×20),
// donc monde et caméra grandissent, contrairement au MAP_W/MAP_H fixe des autres donjons.
const WORLD_W = SCALE_X * SRC_TILE * COLS7;
const WORLD_H = SCALE_Y * SRC_TILE * ROWS7;

// Distance max pour attraper le Lapras le plus proche depuis une zone control_mount (pire cas de control_mount_1 : ~161 px).
// Jamais plus : on ne doit pas pouvoir monter un Lapras hors écran ; descendre reste toujours possible.
const MOUNT_RANGE    = 145;   // ↔ serveur MOUNT_RANGE = 145 × 1.25 (sim/story/constants.ts)

export default class Dungeon7Scene extends BaseScene {

    private walls!:      Phaser.Physics.Arcade.StaticGroup;
    private waterWalls!: Phaser.Physics.Arcade.StaticGroup;
    private landWalls!:  Phaser.Physics.Arcade.StaticGroup;
    private waterCollider!: Phaser.Physics.Arcade.Collider; // actif à pied, bloque l'eau
    private landCollider!:  Phaser.Physics.Arcade.Collider; // actif monté, bloque la terre

    private lapras:        Lapras[] = [];
    // control_mount_1 est un rectangle Tiled (zone Arcade) ; control_mount_2 est un POLYGONE : Arcade n'a pas de corps
    // polygonal, on teste donc « le joueur est dedans » via Phaser.Geom.Polygon.Contains.
    private mountZones:    Phaser.GameObjects.Zone[] = [];
    private mountPolygons: Phaser.Geom.Polygon[]     = [];
    private riddenLapras?: Lapras;
    // Vrai si on est mort en selle : on réapparaît alors au PlayerSpawn (terre), pas sur un coéquipier qui peut être dans l'eau.
    private diedMounted = false;

    constructor() { super("Dungeon7Scene"); }

    // ── Phaser lifecycle ──────────────────────────────────────────────────────

    init(): void {
        super.init();
        this.lapras        = [];
        this.mountZones    = [];
        this.mountPolygons = [];
        this.riddenLapras  = undefined;
        this.diedMounted   = false;
        this.deriveSpawn();
    }

    preload(): void {
        this.load.image("dungeon7",         "src/game/assets/maps/dungeon7.png");
        this.preloadCommon();
        this.load.spritesheet(LAPRAS_TEXTURE, "src/game/assets/mount/lapras.png",   { frameWidth: 31, frameHeight: 32 });
        this.load.spritesheet("gyarados",   "src/game/assets/enemies/gyarados.png", { frameWidth: 33, frameHeight: 32 });
        Chest.preload(this);
    }

    create(): void {
        this.createBackground("dungeon7", WORLD_W, WORLD_H);

        this.walls = this.buildWalls(dungeon7Data.layers as TiledLayer[], COLS7, ROWS7);
        this.buildWaterGroups();

        this.createPlayerAndHud();

        this.addChests(dungeon7Data.layers as TiledLayer[]);
        this.addMounts();
        this.addMountZones();

        this.physics.add.collider(this.player.sprite, this.walls);
        this.waterCollider = this.physics.add.collider(this.player.sprite, this.waterWalls);
        this.landCollider  = this.physics.add.collider(this.player.sprite, this.landWalls);
        this.landCollider.active = false; // pas monté au départ
        this.addBoxColliders(this.walls);

        this.setupTransition();
        this.setupCamera(WORLD_W, WORLD_H);
        this.setupInput();
        this.hud.update(this.player.hp);
    }

    protected onUpdate(): void {
        this.updateMountSync();
        const actionPressed = Phaser.Input.Keyboard.JustDown(this.actionKey);
        // Descendre de monture téléporte le joueur sur la rive la plus proche
        const mountHandled = this.checkMountInteraction(actionPressed);
        this.checkChestInteraction(actionPressed && !mountHandled);
    }

    /**
     * Mort en selle : le joueur réapparaît au point de spawn (sur terre), et le Lapras retourne à SA place dans l'eau.
     * Sans ce nettoyage, le joueur réapparaissait en Lapras sur la terre ferme, et la monture restait marquée prise.
     */
    protected shouldRespawnAtSpawn(): boolean { return this.diedMounted; }

    protected onForceRespawnCleanup(): void {
        this.diedMounted = false;
        if (!this.player.mounted)
            return;
        const lapras = this.riddenLapras;
        if (lapras) {
            lapras.showAt(lapras.spawnX, lapras.spawnY);
        }
        this.riddenLapras = undefined;
        this.player.setMounted(false);
        this.waterCollider.active = true;
        this.landCollider.active  = false;
    }

    // ── Spawn position ────────────────────────────────────────────────────────

    // Toujours le PlayerSpawn de la carte : une position calculée près de door_1 renvoyait un grand skin (Finn)
    // aussitôt vers Dungeon6.
    private deriveSpawn(): void {
        this.spawnAtMapObject(dungeon7Data.layers as TiledLayer[]);
    }

    // ── Water / land collision (voir l'en-tête du fichier) ───────────────────

    // Même taille de tuile standard que buildWalls (MAP_W/COLS, pas WORLD_W/COLS7)
    // seule l'indexation utilise COLS7 pour retomber sur la bonne case dans
    // une grille plus large.
    private buildWaterGroups(): void {
        const tileW = MAP_W / COLS;
        const tileH = MAP_H / ROWS;
        this.waterWalls = this.physics.add.staticGroup();
        this.landWalls  = this.physics.add.staticGroup();

        getTileData(dungeon7Data.layers as TiledLayer[], "Water").forEach((tile, idx) => {
            const x = (idx % COLS7) * tileW + tileW / 2;
            const y = Math.floor(idx / COLS7) * tileH + tileH / 2;
            const group = tile !== 0 ? this.waterWalls : this.landWalls;
            const s = group.create(x, y, "pixel") as Phaser.Physics.Arcade.Sprite;
            s.setVisible(false).setDisplaySize(tileW, tileH);
            (s.body as Phaser.Physics.Arcade.StaticBody).setSize(tileW, tileH);
            s.refreshBody();
        });
    }

    // ── Monture (Lapras) ──────────────────────────────────────────────────────

    private addMounts(): void {
        getObjects(dungeon7Data.layers as TiledLayer[], "MountSpawn").forEach(obj => {
            const pos   = toScreen(obj.x, obj.y);
            const speed = getProp<number>(obj, "speed") ?? 120;
            const lapras = new Lapras(this, pos.x, pos.y, speed);
            lapras.id = `Dungeon7Scene-${obj.name.trim()}`;
            // Bloque le joueur tant qu'il n'est pas monté dessus (body désactivé
            // par Lapras.hide() pendant la balade, donc inactif tout seul à ce moment-là).
            this.physics.add.collider(this.player.sprite, lapras.sprite);
            this.lapras.push(lapras);
        });
    }

    private addMountZones(): void {
        getObjects(dungeon7Data.layers as TiledLayer[], "Interactive")
            .filter(o => o.type === "control_mount")
            .forEach(obj => {
                if (obj.polygon) {
                    // Pas un rectangle (voir mapUtils.polygonScreenPoints) : test « dedans » fait à l'appui de E
                    // (checkMountInteraction), une bounding box déformerait le contour en escalier de la rive.
                    const poly = new Phaser.Geom.Polygon(polygonScreenPoints(obj));
                    this.mountPolygons.push(poly);
                    // Un Geom.Polygon n'est pas un corps Arcade, donc le debug physique ne le dessine pas : on le trace à la main en DEBUG.
                    if (DEBUG) {
                        const g = this.add.graphics();
                        g.lineStyle(2, 0xff00ff, 1);
                        g.strokePoints(poly.points, true);
                        g.setDepth(1000);
                    }
                    return;
                }

                this.mountZones.push(addObjectZone(this, obj));
            });
    }

    /**
     * E dans une zone control_mount : demande au serveur de monter sur le Lapras libre le plus proche, ou de descendre.
     * Le serveur replace aussi le joueur sur une case valide (dans l'eau en montant, sur la rive en descendant), sinon il
     * resterait sur une case devenue solide pour son nouvel état. Renvoie true si l'appui a servi, pour qu'il n'ouvre pas
     * aussi un coffre proche (voir onUpdate).
     */
    private checkMountInteraction(actionPressed: boolean): boolean {
        if (!actionPressed)
            return false;
        // Zone rectangle : test de boîte habituel. Zone polygone (control_mount_2) : Arcade ne sait pas tester un polygone
        // contre une boîte, donc on teste le centre et les 4 coins de la hitbox (tester les seuls pieds était trop strict).
        const body = this.player.sprite.body as Phaser.Physics.Arcade.Body;
        const samplePoints = [
            { x: body.center.x, y: body.center.y },
            { x: body.left,     y: body.top },
            { x: body.right,    y: body.top },
            { x: body.left,     y: body.bottom },
            { x: body.right,    y: body.bottom },
        ];
        const inZone = this.mountZones.some(z => this.physics.overlap(this.player.sprite, z))
            || this.mountPolygons.some(poly => samplePoints.some(p => Phaser.Geom.Polygon.Contains(poly, p.x, p.y)));
        if (!inZone)
            return false;

        // Monter / descendre est une INTENTION : le serveur vérifie la zone, la portée, que la monture est libre,
        // calcule la rive où l'on atterrit, puis répond par 'mount_state' (voir applyMountState).
        return this.requestMount();
    }

    /**
     * Un Lapras monté par un AUTRE joueur disparaît ici aussi, puis réapparaît une fois relâché (état on/off partagé par
     * son id, comme les interrupteurs, voir onObjectState). Celui que CE joueur monte est géré par applyMountState.
     */
    private updateMountSync(): void {
        this.lapras.forEach(l => {
            // Le hide/show de sa propre monture reste géré par applyMountState (il a la vraie position de démontage).
            if (l === this.riddenLapras)
                return;

            // Ici l.ridden est toujours false : l'état lu ne reflète que ce que le serveur annonce des autres joueurs.
            l.setRemoteRidden(this.onObjectState(l.id));
        });
    }

    /** Position de démontage d'un AUTRE joueur, pour que son Lapras réapparaisse au bon endroit et pas à son spawn. */
    protected extraSyncOptions(): Partial<GameSyncOptions> {
        return {
            onMountState: state => this.applyMountState(state),
            onMountDismount: (id, x, y) => {
                const l = this.lapras.find(l => l.id === id);
                // riddenLapras exclu : sa position est locale (voir showAt), on n'écrase jamais notre propre monture.
                if (l && l !== this.riddenLapras)
                    l.setRemoteDismountPos(x, y);
            },
        };
    }

    // ── Monture décidée par le serveur ────────────────────────────────────────

    /** E dans une zone : on demande au serveur de monter sur le Lapras le plus proche, ou de descendre. */
    private requestMount(): boolean {
        if (!this.multiplayerSync)
            return false;
        if (this.player.mounted) {
            if (this.riddenLapras)
                this.multiplayerSync.reportState(this.riddenLapras.id, false);
            return true;
        }
        const free = this.lapras.filter(l => !l.ridden && !(this.multiplayerSync?.getRemoteState(l.id) ?? false));
        if (free.length === 0)
            return false;
        const dist = (l: Lapras) => Phaser.Math.Distance.Between(this.player.sprite.x, this.player.sprite.y, l.sprite.x, l.sprite.y);
        const nearest = free.reduce((best, l) => (dist(l) < dist(best) ? l : best));
        if (dist(nearest) > MOUNT_RANGE)
            return false;
        this.multiplayerSync.reportState(nearest.id, true);
        return true;
    }

    /** Le serveur nous a fait monter / descendre : on applique ce qu'il a décidé (position comprise). */
    private applyMountState(s: MountStatePayload): void {
        const l = this.lapras.find(x => x.id === s.id);
        if (s.teleport) {
            // body.reset déplace aussi le sprite.
            (this.player.sprite.body as Phaser.Physics.Arcade.Body).reset(s.x, s.y);
        }
        if (s.mounted) {
            if (!l)
                return;
            l.hide();
            this.riddenLapras = l;
            this.player.setMounted(true, { textureKey: LAPRAS_TEXTURE, speed: l.speed });
            this.waterCollider.active = false;
            this.landCollider.active  = true;
        } else {
            // Mort en selle (teleport faux) : on ne bouge pas, le Lapras retourne à son point de départ.
            if (!s.teleport && this.player.mounted)
                this.diedMounted = true;
            l?.showAt(s.lx, s.ly);
            this.riddenLapras = undefined;
            this.player.setMounted(false);
            this.waterCollider.active = true;
            this.landCollider.active  = false;
        }
    }

    /** Monde du serveur à l'arrivée : où sont les Lapras, et lequel on chevauchait avant un rechargement. */
    protected onStoryStateApplied(state: StoryStatePayload): void {
        for (const m of state.mounts ?? []) {
            const l = this.lapras.find(x => x.id === m.id);
            if (!l)
                continue;
            if (state.mountedId === m.id)
                this.applyMountState({ id: m.id, mounted: true, x: m.x, y: m.y, lx: m.x, ly: m.y, teleport: false });
            else if (!m.ridden && (m.x !== l.spawnX || m.y !== l.spawnY))
                l.setRemoteDismountPos(m.x, m.y);
        }
    }

    // ── Transition back to Dungeon6 (door_1 → door_3) ────────────────────────

    private static readonly DOOR_TARGETS: DoorTargets = {
        door_1: { scene: "Dungeon6Scene", data: { fromDungeon7: true } },
    };

    private setupTransition(): void {
        this.addDoorTransitions(dungeon7Data.layers as TiledLayer[], Dungeon7Scene.DOOR_TARGETS);
    }
}
