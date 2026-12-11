/**
 * File: Dungeon10Scene.ts
 *
 * Role: dixième donjon (dungeon10.json). Carte 32×20 tuiles (monde un peu plus large, tuiles à la taille standard).
 *
 *   - Deux Steelix gardent la salle (voir Steelix.ts).
 *   - chest_gold_1 (clé) n'apparaît que quand les DEUX Steelix sont morts ; touche E pour l'ouvrir.
 *   - Une seule entrée : door_1 (nord) ↔ door_2 de Dungeon9 (sud).
 *
 * Logique commune (murs, butin, caméra, clavier, game over) : BaseScene.
 */

import Phaser from "phaser";
import dungeon10Data from "../../maps/dungeon10.json";
import { Steelix }     from "../../entities/enemies/Steelix";
import { Chest }       from "../../interactive/Chest";
import { playerState } from "../../PlayerState";
import {
    SRC_TILE, SCALE_X, SCALE_Y,
    type TiledLayer, type TiledObject,
    getObjects, getProp, objCenter, objScreenSize,
} from "../../maps/mapUtils";
import { BaseScene, type DoorTargets } from "../BaseScene";

const COLS10 = dungeon10Data.width;
const ROWS10 = dungeon10Data.height;

// Même principe que Dungeon9Scene : mêmes tuiles physiques qu'ailleurs, juste
// une grille un peu plus large (32 au lieu de 30) ⇒ le monde grandit un peu.
const WORLD_W = SCALE_X * SRC_TILE * COLS10;
const WORLD_H = SCALE_Y * SRC_TILE * ROWS10;

export default class Dungeon10Scene extends BaseScene {

    private walls!: Phaser.Physics.Arcade.StaticGroup;

    private chest?:        Chest;
    private chestObj?:     TiledObject;

    constructor() { super("Dungeon10Scene"); }

    // ── Phaser lifecycle ──────────────────────────────────────────────────────

    init(): void {
        super.init();
        this.chest       = undefined;
        this.chestObj    = undefined;
        this.deriveSpawn();
    }

    preload(): void {
        this.load.image("dungeon10",        "src/game/assets/maps/dungeon10.png");
        this.load.spritesheet("drop-key",   "src/game/assets/items/key.png",       { frameWidth: 16, frameHeight: 17 });
        this.preloadCommon();
        this.load.spritesheet("steelix",    "src/game/assets/enemies/steelix.png", { frameWidth: 64, frameHeight: 65 });
        // Clés de texture DÉDIÉES : le cache de textures de Phaser est global, réutiliser les clés génériques
        // "chest-closed"/"chest-opened" (voir Chest.ts) écraserait le coffre des autres donjons.
        this.load.image("chest-gold-closed", "src/game/assets/objects/chest_key.png");
        this.load.image("chest-gold-opened", "src/game/assets/objects/chest_key_opened.png");
    }

    create(): void {
        this.createBackground("dungeon10", WORLD_W, WORLD_H);

        this.walls = this.buildWalls(dungeon10Data.layers as TiledLayer[], COLS10, ROWS10);

        this.createPlayerAndHud();

        this.indexChestObject();
        // Déjà nettoyé lors d'un passage précédent (voir playerState.dungeon10Cleared) :
        // pas de Steelix à refaire apparaître, le coffre reste ouvert tel quel.
        if (playerState.dungeon10Cleared)
            this.revealChest(true);

        this.physics.add.collider(this.player.sprite, this.walls);
        this.addBoxColliders(this.walls);

        this.setupTransition();
        this.setupCamera(WORLD_W, WORLD_H);
        this.setupInput();
        this.hud.update(this.player.hp);
    }

    protected onUpdate(): void {
        // Simulation serveur : le coffre doré apparaît quand le serveur annonce que le dernier steelix est tombé
        // (il tient le compte, plus cette scène). `opened` : salle déjà nettoyée à une visite précédente.
        const chestId = `${this.scene.key}-${this.chestObj?.name}`;
        if (!this.chest && this.multiplayerSync?.getRemoteState(`${chestId}-revealed`))
            this.revealChest(this.multiplayerSync.getRemoteState(chestId));
        const actionPressed = Phaser.Input.Keyboard.JustDown(this.actionKey);
        this.checkChestInteraction(actionPressed);

        // Armure Steelix : le serveur annonce son état (object_state `<id>-armor`) ; le halo doré s'affiche chez tous.
        this.enemies.forEach(e => {
            if (e instanceof Steelix)
                e.setArmored(this.multiplayerSync?.getRemoteState(`${e.id}-armor`) ?? false);
        });
    }

    // ── Spawn position ────────────────────────────────────────────────────────

    // Toujours le PlayerSpawn de la carte : une position calculée près de door_1 renvoyait un grand skin (Finn)
    // aussitôt vers Dungeon9.
    private deriveSpawn(): void {
        this.spawnAtMapObject(dungeon10Data.layers as TiledLayer[]);
    }

    // ── Chest (révélé quand les 2 Steelix sont morts) ────────────────────────

    private indexChestObject(): void {
        this.chestObj = getObjects(dungeon10Data.layers as TiledLayer[], "Interactive")
            .find(o => o.type === "chest_gold");
    }

    private revealChest(alreadyOpened = false): void {
        if (this.chest || !this.chestObj)
            return;

        const obj      = this.chestObj;
        const c        = objCenter(obj);
        const s        = objScreenSize(obj);
        const rawType  = getProp<string>(obj, "dropType") ?? "key";
        const dropType = rawType === "key" ? "key" : rawType === "heart" ? "heart" : "coin";
        const count    = getProp<number>(obj, "numberItem") ?? 1;

        this.chest = new Chest(this, c.x, c.y, s.w, s.h, dropType, count, `${this.scene.key}-${obj.name}`, this.player.sprite,
            "chest-gold-closed", "chest-gold-opened");
        this.chests.push(this.chest);
        if (alreadyOpened)
            this.chest.markAlreadyOpened();
    }

    // ── Transition (door_1 ↔ Dungeon9's door_2) ──────────────────────────────

    private static readonly DOOR_TARGETS: DoorTargets = {
        door_1: { scene: "Dungeon9Scene", data: { fromDungeon10: true } },
    };

    private setupTransition(): void {
        this.addDoorTransitions(dungeon10Data.layers as TiledLayer[], Dungeon10Scene.DOOR_TARGETS);
    }
}
