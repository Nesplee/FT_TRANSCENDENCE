/**
 * File: HouseScene.ts
 * Role: la maison (door_3 du village). Deux entrées : normale (sans princesse), ou après un sauvetage
 * (Dungeon5/12) avec une cinématique où la princesse parle puis sort. door_1 ramène au village.
 */

import Phaser from "phaser";
import houseData from "../../maps/house.json";
import { Princess, tiledFacingToDir, type PrincessCharacter } from "../../entities/npcs/Princess";
import { type Direction } from "../../characters/characters";
import { CHARACTERS } from "../../characters/data";
import { DialogueBox }  from "../../ui/DialogueBox";
import {
    SCALE_X, SCALE_Y, SRC_TILE,
    type TiledLayer, type TiledObject,
    addObjectZone, getObjects, getProp, objCenter, toScreen,
} from "../../maps/mapUtils";
import { BaseScene } from "../BaseScene";
import { playerState } from "../../PlayerState";
import { PRINCESS_DEFAULTS } from "../../constants";

// Carte de 15×10 tuiles (au lieu de 30×20), à l'échelle normale : juste un monde plus petit.
const COLS_H  = houseData.width;
const ROWS_H  = houseData.height;
const WORLD_W = SCALE_X * SRC_TILE * COLS_H;
const WORLD_H = SCALE_Y * SRC_TILE * ROWS_H;

// Textes provisoires, à remplacer par les vrais dialogues quand ils seront prêts.
const PRINCESS_NAMES: Record<PrincessCharacter, string> = {
    bubblegum: "Bubblegum",
    daisy:     "Daisy",
};
const RESCUE_DIALOGUE: Record<PrincessCharacter, string[]> = {
    bubblegum: [
        "Thank you for bringing me home...",
        "I'll never forget what you did for me.",
        "This is my house now, come visit anytime!",
    ],
    daisy: [
        "I still can't believe I'm finally safe...",
        "Thank you for saving me from that nightmare.",
        "I'll be staying here from now on. Thank you, hero.",
    ],
};

// Durée de l'anim "reward" avant que la princesse parte vers la porte.
const REWARD_PAUSE_MS = 1800;
// Délai max de sa marche vers la porte (voir princessExitTimer).
const PRINCESS_EXIT_TIMEOUT_MS = 3000;

export default class HouseScene extends BaseScene {

    private walls!:     Phaser.Physics.Arcade.StaticGroup;
    private dialogue!:  DialogueBox;
    // Direction de départ : property Tiled "facing" du spawn, "down" par défaut.
    private spawnFacing: Direction = "down";
    private door1Zone: Phaser.GameObjects.Zone | null = null;
    private door1Pos   = { x: 0, y: 0 };

    // Princesse sauvée, undefined pour une entrée normale.
    private rescuedCharacter?: PrincessCharacter;
    private princess?: Princess;
    // Détruit quand elle part, pour que joueur et princesse ne se bloquent pas.
    private princessCollider: Phaser.Physics.Arcade.Collider | null = null;
    // Détruit aussi quand elle part, sinon elle se coince contre les murs.
    private princessWallsCollider: Phaser.Physics.Arcade.Collider | null = null;

    // ── Cinématique de sauvetage ──────────────────────────────────────────────
    private inDialogue    = false;
    private rewardActive  = false;
    private rewardTimer   = 0;
    private princessLeaving = false;
    // Si elle se coince avant la porte, elle disparaît quand même après PRINCESS_EXIT_TIMEOUT_MS.
    private princessExitTimer = 0;

    constructor() { super("HouseScene"); }

    // ── Cycle de vie Phaser ──────────────────────────────────────────────────

    init(data?: { fromDungeon5?: boolean; fromDungeon12?: boolean }): void {
        // Fin de run : le serveur remet tout le monde debout (finishMatch). Son 'player_respawn' peut arriver pendant
        // le preload de la House et être perdu : on efface donc l'état "à terre" ICI, avant que super.init() le lise.
        if (data?.fromDungeon5 || data?.fromDungeon12) {
            this.game.registry.set("carriedDown", undefined);
            playerState.hp = playerState.maxHp;
        }
        super.init();
        this.door1Zone        = null;
        this.princessCollider = null;
        this.princessWallsCollider = null;
        this.princess          = undefined;
        this.inDialogue        = false;
        this.rewardActive      = false;
        this.rewardTimer       = 0;
        this.princessLeaving   = false;
        this.princessExitTimer = 0;

        this.rescuedCharacter = data?.fromDungeon5 ? "bubblegum"
            : data?.fromDungeon12 ? "daisy"
            : undefined;

        this.deriveSpawn();
    }

    preload(): void {
        this.load.image("house", "src/game/assets/maps/house.png");
        this.preloadCommon();
        if (this.rescuedCharacter)
            Princess.preload(this, this.rescuedCharacter);
    }

    create(): void {
        this.createBackground("house", WORLD_W, WORLD_H);

        this.walls  = this.buildWalls(houseData.layers as TiledLayer[], COLS_H, ROWS_H);
        this.createPlayerAndHud(this.spawnFacing);

        this.setupDoor1();

        if (this.rescuedCharacter) {
            this.spawnPrincess(this.rescuedCharacter);
            this.alignPlayerFeetToPrincess();
            this.dialogue = new DialogueBox(this, PRINCESS_NAMES[this.rescuedCharacter]);
            this.startCutscene();

        }

        this.physics.add.collider(this.player.sprite, this.walls);

        this.setupCamera(WORLD_W, WORLD_H);
        this.setupInput();
        this.hud.update(this.player.hp);
    }

    // Pendant la cinématique, le clavier ne déplace plus le joueur (comme dans Dungeon5/12, voir BaseScene.update).
    protected isPlayerFrozen(): boolean {
        return this.inDialogue || this.rewardActive || this.princessLeaving;
    }

    /** Cinématique de la princesse (dialogue, récompense, sortie), puis porte vers le village. */
    protected onUpdate(): void {
        const eJustDown = Phaser.Input.Keyboard.JustDown(this.actionKey);

        if (this.inDialogue) {
            (this.player.sprite.body as Phaser.Physics.Arcade.Body).setVelocity(0, 0);
            this.dialogue.update(this.game.loop.delta);
            if (eJustDown)
                this.dialogue.advance();
            if (this.dialogue.isFinished()) {
                this.inDialogue = false;
                this.startReward();
            }
        } else if (this.rewardActive) {
            (this.player.sprite.body as Phaser.Physics.Arcade.Body).setVelocity(0, 0);
            this.rewardTimer -= this.game.loop.delta;
            if (this.rewardTimer <= 0)
                this.startPrincessExit();
        } else if (this.princessLeaving) {
            (this.player.sprite.body as Phaser.Physics.Arcade.Body).setVelocity(0, 0);
            this.updatePrincessExit();
        } else if (!this.isDown) {
            this.checkDoor1Exit();
        }
    }

    // ── Point d'apparition ───────────────────────────────────────────────────

    // spawn_player_1 (près de la princesse) après un sauvetage, spawn_player_2 (près de door_1) sinon.
    private deriveSpawn(): void {
        const name  = this.rescuedCharacter ? "spawn_player_1" : "spawn_player_2";
        const spawn = getObjects(houseData.layers as TiledLayer[], "PlayerSpawn")
            .find(o => o.name === name);
        if (spawn) {
            const pos   = toScreen(spawn.x, spawn.y);
            this.spawnX = pos.x;
            this.spawnY = pos.y;
            // Déjà au format Player ("down", "up"...) : pas besoin de tiledFacingToDir.
            this.spawnFacing = (getProp<string>(spawn, "facing") as Direction) ?? "down";
        }
    }

    // ── Princesse (sauvetage) ─────────────────────────────────────────────────

    private spawnPrincess(character: PrincessCharacter): void {
        const pnjObj: TiledObject | undefined = getObjects(houseData.layers as TiledLayer[], "NpcSpawn")[0];
        if (!pnjObj)
            return;

        const pos    = toScreen(pnjObj.x, pnjObj.y);
        const facing = tiledFacingToDir(getProp<string>(pnjObj, "facing") ?? "down");
        const rawSpd = getProp<number>(pnjObj, "speed") ?? PRINCESS_DEFAULTS.speed;
        // "behaviour": "idle" dans house.json : elle reste en place pour la cinématique.

        this.princess = new Princess(this, pos.x, pos.y, character, rawSpd * SCALE_X, facing);
        this.princessWallsCollider = this.physics.add.collider(this.princess.sprite, this.walls);
        (this.princess.sprite.body as Phaser.Physics.Arcade.Body).setImmovable(true);
        this.princessCollider = this.physics.add.collider(this.player.sprite, this.princess.sprite);
    }

    /** Aligne les pieds du joueur sur ceux de la princesse (utile seulement pour les skins ancrés aux pieds). */
    private alignPlayerFeetToPrincess(): void {
        if (!this.princess)
            return;
        const spriteKey = this.game.registry.get("sprite") as string | undefined;
        if (!spriteKey || !CHARACTERS[spriteKey])
            return;

        const princessFeetY = this.princess.sprite.y + this.princess.sprite.displayHeight / 2;
        (this.player.sprite.body as Phaser.Physics.Arcade.Body).reset(this.player.sprite.x, princessFeetY);
    }

    // ── Cinématique ───────────────────────────────────────────────────────────

    private startCutscene(): void {
        this.inDialogue = true;
        this.princess?.playTalk();
        // auto : défilement chronométré, la cinématique reste synchrone chez tous sans rien envoyer.
        this.dialogue.show(RESCUE_DIALOGUE[this.rescuedCharacter!], { auto: true });
    }

    private startReward(): void {
        this.rewardActive = true;
        this.rewardTimer  = REWARD_PAUSE_MS;
        this.princess?.playReward();
    }

    private startPrincessExit(): void {
        this.rewardActive       = false;
        this.princessLeaving    = true;
        this.princessExitTimer  = 0;

        // Sinon le joueur (immobile) et la princesse en marche se coincent.
        this.princessCollider?.destroy();
        this.princessCollider = null;

        // Plus de murs non plus : elle ne doit pas se prendre le cadre de la porte.
        this.princessWallsCollider?.destroy();
        this.princessWallsCollider = null;

        // Elle était immovable (pour ne pas être poussée) : on la libère pour qu'elle marche.
        (this.princess?.sprite.body as Phaser.Physics.Arcade.Body)?.setImmovable(false);
    }

    private updatePrincessExit(): void {
        if (!this.princess)
            return;
        this.princess.walkToward(this.door1Pos.x, this.door1Pos.y);
        const dist = Phaser.Math.Distance.Between(
            this.princess.sprite.x, this.princess.sprite.y,
            this.door1Pos.x, this.door1Pos.y,
        );

        this.princessExitTimer += this.game.loop.delta;
        const timedOut = this.princessExitTimer >= PRINCESS_EXIT_TIMEOUT_MS;

        if (dist < 10 || timedOut) {
            this.princess.sprite.destroy();
            this.princess        = undefined;
            this.princessLeaving = false;
            // Elle est sortie : on demande maintenant le récap de fin de run gardé par le serveur.
            this.multiplayerSync?.requestRunRecap();
        }
    }

    // ── Porte vers le village ────────────────────────────────────────────────

    private setupDoor1(): void {
        const door = getObjects(houseData.layers as TiledLayer[], "Interactive")
            .find(o => o.type === "door");
        if (!door)
            return;

        this.door1Pos  = objCenter(door);
        this.door1Zone = addObjectZone(this, door);
    }

    private checkDoor1Exit(): void {
        this.checkExitZone(this.door1Zone, "MainScene", { fromHouse: true });
    }
}
