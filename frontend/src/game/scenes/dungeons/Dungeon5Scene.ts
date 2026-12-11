/**
 * File: Dungeon5Scene.ts
 *
 * Role: Rescue chamber, contains the princess NPC.
 *
 * Mechanics:
 *   - Princess wanders freely within her spawn radius (from NpcSpawn layer).
 *   - Press E near the princess to trigger dialogue (player is frozen during it).
 *   - After the dialogue, a door appears at exitSpawn; player and princess
 *     automatically walk to it and transition to HouseScene (not MainScene,
 *     the rescued princess ends up in the player's house, see HouseScene).
 *   - door_1 (bottom) is only the entrance marker from Dungeon4, no way
 *     back once the dragon is beaten (one-way, same rule as Dungeon12Scene).
 */

import Phaser from "phaser";
import dungeon5Data from "../../maps/dungeon5.json";
import { Princess, tiledFacingToDir, type PrincessCharacter } from "../../entities/npcs/Princess";
import { DialogueBox } from "../../ui/DialogueBox";
import {
    MAP_W, MAP_H, COLS, ROWS,
    type TiledLayer,
    getObjects, getProp, toScreen, SCALE_X,
} from "../../maps/mapUtils";
import { BaseScene } from "../BaseScene";
import type { GameSyncOptions, SyncableNpc } from "../../network/syncTypes";
import type { StoryStatePayload } from "../../network/types";
import { PRINCESS_DEFAULTS } from "../../constants";

const PRINCESS_DIALOGUE = [
    "You did it! The dragon is defeated!",
    "I've been trapped in this dungeon for so long...",
    "Thank you, hero. Please lead me out of here.",
];

// ↔ serveur PRINCESS_RANGE = 80 × 1.5 (sim/story/constants.ts), la marge absorbe la latence.
const PRINCESS_RANGE = 80;
const OUTRO_SPEED    = 90;
// Id de la cinématique de party (dialogue princesse), voir GameSync 'cutscene'.
const CUTSCENE_ID = "dungeon5-princess";

export default class Dungeon5Scene extends BaseScene {

    private walls!:       Phaser.Physics.Arcade.StaticGroup;
    private princess!:    Princess;
    private dialogue!:    DialogueBox;
    // Détruit au début de l'outro, sinon bloque le joueur
    private princessCollider: Phaser.Physics.Arcade.Collider | null = null;

    // dialogue state
    private inDialogue   = false;

    // outro state, activated when dialogue is finished
    private outroActive  = false;
    private exitX        = 0;
    private exitY        = 0;

    constructor() { super("Dungeon5Scene"); }

    // ── Phaser lifecycle ──────────────────────────────────────────────────────

    init(): void {
        super.init();
        this.inDialogue       = false;
        this.outroActive      = false;
        this.exitX            = 0;
        this.exitY            = 0;
        this.princessCollider = null;
        this.deriveSpawn();
    }

    preload(): void {
        this.load.image("dungeon5",      "src/game/assets/maps/dungeon5.png");
        this.load.image("exit-door",     "src/game/assets/objects/door.png");
        this.preloadCommon();
        const character = this.findPrincessObj();
        if (character)
            Princess.preload(this, getProp<PrincessCharacter>(character, "name_npc") ?? "bubblegum");
    }

    // Objet NpcSpawn de la princesse, property "type_npc"
    private findPrincessObj() {
        return getObjects(dungeon5Data.layers as TiledLayer[], "NpcSpawn")
            .find(o => getProp<string>(o, "type_npc") === "princess");
    }

    create(): void {
        this.createBackground("dungeon5");

        this.walls  = this.buildWalls(dungeon5Data.layers as TiledLayer[]);
        this.createPlayerAndHud();

        this.readExitSpawn();
        this.spawnPrincess();

        this.dialogue  = new DialogueBox(this, "Princess");

        this.physics.add.collider(this.player.sprite, this.walls);
        this.addBoxColliders(this.walls);

        this.setupCamera();
        this.setupInput();
        this.hud.update(this.player.hp);
    }

    // Pendant le dialogue et la sortie, le clavier ne déplace plus le joueur (voir BaseScene.update).
    protected isPlayerFrozen(): boolean {
        return this.inDialogue || this.outroActive;
    }

    /**
     * Cinématique de la princesse, à chaque image : sortie vers la porte, dialogue (E pour avancer), ou E pour parler.
     * Le serveur fait errer la princesse ; le client n'affiche que ses positions (voir WorldSnapshots.placeServerNpcs).
     */
    protected onUpdate(): void {
        const eJustDown = Phaser.Input.Keyboard.JustDown(this.actionKey);

        if (this.outroActive) {
            this.updateOutro();
        } else if (this.inDialogue) {
            (this.player.sprite.body as Phaser.Physics.Arcade.Body).setVelocity(0, 0);
            this.dialogue.update(this.game.loop.delta);
            if (eJustDown)
                this.dialogue.advance();
            if (this.dialogue.isFinished()) {
                this.inDialogue = false;
                this.startOutro();
            }
        } else if (!this.isDown && eJustDown) {
            this.tryStartDialogue();
        }
    }

    /** Dialogue déjà lancé quand ce client arrive (page rechargée) : on le rejoue. */
    protected onStoryStateApplied(state: StoryStatePayload): void {
        if (state.cutscene)
            this.onRemoteCutscene(state.cutscene.id, state.cutscene.fromX, state.cutscene.fromY);
    }

    /** PNJ à synchroniser en plus des ennemis/boss, voir la note sur onUpdate ci-dessus. */
    protected extraSyncOptions(): Partial<GameSyncOptions> {
        const npcs: SyncableNpc[] = this.princess ? [this.princess] : [];
        return { npcs };
    }

    // ── Spawn position ────────────────────────────────────────────────────────

    private deriveSpawn(): void {
        this.spawnAtMapObject(dungeon5Data.layers as TiledLayer[]);
    }

    // ── Exit spawn ────────────────────────────────────────────────────────────

    private readExitSpawn(): void {
        const layer = (dungeon5Data.layers as TiledLayer[])
            .find(l => l.name === "ExitSpawn" && l.type === "objectgroup");
        const obj = layer?.objects?.[0];
        if (!obj)
            return;
        const pos  = toScreen(obj.x, obj.y);
        this.exitX = pos.x;
        this.exitY = pos.y;
    }

    // ── Princess ──────────────────────────────────────────────────────────────

    private spawnPrincess(): void {
        const pnjObj = this.findPrincessObj();
        if (!pnjObj)
            return;

        const pos       = toScreen(pnjObj.x, pnjObj.y);
        const character = getProp<PrincessCharacter>(pnjObj, "name_npc") ?? "bubblegum";
        const rawSpd    = getProp<number>(pnjObj, "speed")        ?? PRINCESS_DEFAULTS.speed;
        const facing    = tiledFacingToDir(getProp<string>(pnjObj, "facing") ?? "down");

        this.princess = new Princess(this, pos.x, pos.y, character, rawSpd * SCALE_X, facing);
        this.physics.add.collider(this.princess.sprite, this.walls);
        (this.princess.sprite.body as Phaser.Physics.Arcade.Body).setImmovable(true);
        this.princessCollider = this.physics.add.collider(this.player.sprite, this.princess.sprite);
    }

    // ── Dialogue ──────────────────────────────────────────────────────────────

    /** Appui sur E près de la princesse, lance la cinématique SI toute la party est là. */
    private tryStartDialogue(): void {
        if (!this.princess || this.inDialogue || this.outroActive)
            return;

        const px = this.princess.sprite.x;
        const py = this.princess.sprite.y;
        const near = (p: { x: number; y: number }) =>
            Phaser.Math.Distance.Between(p.x, p.y, px, py) <= PRINCESS_RANGE;

        if (!near(this.player.sprite))
            return;

        // Gate multi : tous les coéquipiers VIVANTS doivent être près de la princesse (getRemotePositions exclut
        // les spectateurs à terre). En solo, remotes est vide : seul le joueur local compte.
        const remotes = this.multiplayerSync?.getRemotePositions() ?? [];
        if (!remotes.every(near)) {
            this.flashHint("Your teammate must reach the princess too");
            return;
        }

        // Une intention : c'est le serveur qui accepte le dialogue (tout le monde près de la princesse) et le lance
        // chez tous, nous compris ('cutscene' → onRemoteCutscene).
        this.multiplayerSync?.reportCutscene();
    }

    /** Reçu du réseau : un coéquipier a lancé la cinématique, on la joue aussi. */
    protected onRemoteCutscene(id: string, fromX?: number, fromY?: number): void {
        if (id !== CUTSCENE_ID || this.inDialogue || this.outroActive)
            return;
        // Repli sur le joueur local si l'ancienne version du client n'envoie pas de position.
        this.beginPrincessCutscene(fromX ?? this.player.sprite.x, fromY ?? this.player.sprite.y);
    }

    /**
     * Démarre le dialogue synchronisé (déclencheur ET receveurs passent par ici).
     * faceX/faceY : position du joueur qui a parlé à la princesse EN PREMIER,
     * elle se tourne vers lui sur TOUS les écrans. Avant, chaque client la
     * tournait vers son propre joueur local (signalé).
     */
    private beginPrincessCutscene(faceX: number, faceY: number): void {
        this.inDialogue = true;
        this.princess?.pause(faceX, faceY);
        // auto : le texte défile à vitesse fixe → tous les clients restent
        // alignés sans diffuser chaque appui sur E (voir DialogueBox).
        this.dialogue.show(PRINCESS_DIALOGUE, { auto: true });
    }

    // ── Outro sequence ────────────────────────────────────────────────────────

    private startOutro(): void {
        this.outroActive = true;

        const tileW = MAP_W / COLS;
        const tileH = MAP_H / ROWS;

        // Show the exit door image at the exit spawn position
        this.add.image(this.exitX, this.exitY, "exit-door")
            .setDisplaySize(tileW, tileH)
            .setDepth(1);

        // La princesse ne bloque plus le joueur : elle peut se déplacer librement
        (this.princess.sprite.body as Phaser.Physics.Arcade.Body).setImmovable(false);

        // Détruit le collider joueur/princesse : les deux marchent vers le MÊME point (exitX, exitY),
        // sinon ils se repoussent et n'atteignent jamais le seuil de distance qui déclenche la sortie.
        this.princessCollider?.destroy();
        this.princessCollider = null;
    }

    private updateOutro(): void {
        if (this.transitioning)
            return;

        // ── Player auto-walk ──────────────────────────────────────────────────
        const px   = this.player.sprite.x;
        const py   = this.player.sprite.y;
        const dx   = this.exitX - px;
        const dy   = this.exitY - py;
        const dist = Math.sqrt(dx * dx + dy * dy);

        if (dist > 20) {
            const norm = 1 / dist;
            this.player.sprite.setVelocity(dx * norm * OUTRO_SPEED, dy * norm * OUTRO_SPEED);
            // Update walk animation to match direction
            const dir = Math.abs(dx) > Math.abs(dy)
                ? (dx > 0 ? "right" : "left")
                : (dy  > 0 ? "down"  : "up");
            this.player.playWalkAnimation(dir);
        } else {
            this.player.sprite.setVelocity(0, 0);
        }

        // ── Princess auto-walk ────────────────────────────────────────────────
        this.princess?.walkToward(this.exitX, this.exitY);

        // ── Trigger transition when player reaches the door ───────────────────
        if (dist < 30) {
            this.startSceneTransition("HouseScene", { fromDungeon5: true }, false, 600);
        }
    }
}
