/**
 * Role: sprite "fantôme" d'un autre joueur de la party, avec le skin qu'il a choisi au lobby. Sa position vient du
 * serveur (GameSync) et est interpolée entre deux paquets (~20/s, voir remote/SnapshotBuffer). Pas de corps physique :
 * il n'affiche que ce que le serveur dit. Ses feuilles et anims sont chargées par Player.preload.
 */

import Phaser from "phaser";
import { DIR_TO_FACE, FACE_TO_DIR, bodyAnchorOrigin, characterOrDefault, renderDirFor, type CharacterConfig, type Direction, type Face } from "../../characters/characters";
import { CHARACTERS } from "../../characters/data";
import { LAPRAS_TEXTURE } from "../../interactive/Lapras";
import { BODY_SIZE_MOUNT, BODY_OFFSET_MOUNT, applyMountLook } from "./mount";
import { ensurePlayerAnimations } from "./playerAssets";
import { SnapshotBuffer } from "./remote/SnapshotBuffer";
import { NameLabel } from "./remote/NameLabel";
import { OffscreenIndicator } from "./remote/OffscreenIndicator";

// Place `value` à un nombre ENTIER de pixels de `anchor` (le joueur local, suivi par la caméra) : le coéquipier bouge
// alors par pixels entiers à l'écran, sans trembler. Ex. anchor 10.3, value 15.9 → écart 5.6 arrondi à 6 → 16.3.
function snapToAnchor(value: number, anchor: number): number {
    return anchor + Math.round(value - anchor);
}

export class RemotePlayer {
    readonly sprite: Phaser.GameObjects.Sprite;
    readonly username: string;

    // Pseudo au-dessus de la tête, et pastille au bord de l'écran quand ce coéquipier est hors champ.
    private readonly nameLabel: NameLabel;
    private readonly offscreenIndicator: OffscreenIndicator;

    // Positions reçues du serveur et position à afficher (interpolation).
    private readonly positions = new SnapshotBuffer();

    // true tant que ce coéquipier est à terre (voir setDown) : il n'est plus une cible pour les ennemis.
    private down = false;

    // Faux tant qu'aucune vraie position n'a été reçue : le fantôme reste caché, au lieu d'apparaître sur le joueur local.
    private positionKnown: boolean;
    private facingDir: Direction = "down";
    // Dernière direction gauche/droite vue, repli pour un skin sans dos/face (ex. Mordecai, voir renderDirFor).
    private lastHorizontalDir: Direction = "right";

    // Skin de ce joueur : une clé de CHARACTERS ("finn"...), DEFAULT_CHARACTER s'il est inconnu.
    private readonly character: string;
    private readonly config: CharacterConfig;

    // true quand ce coéquipier est sur un Lapras (détecté sur la clé d'anim reçue, voir setTarget) :
    // la monture se dessine à CHAR_SCALE, pas à l'échelle de son skin.
    private mounted = false;

    constructor(scene: Phaser.Scene, x: number, y: number, username: string, sprite: string | undefined, positionKnown: boolean) {
        this.username = username;
        this.positionKnown = positionKnown;
        this.character = characterOrDefault(sprite);
        this.config    = CHARACTERS[this.character];

        // Idempotent, ne recrée rien si le joueur local a déjà le même skin.
        ensurePlayerAnimations(scene, this.character);

        this.sprite = scene.add.sprite(x, y, `${this.character}-idle-${DIR_TO_FACE[this.renderDir()]}`, 0);
        this.sprite.setScale(this.config.scale);
        this.syncOrigin();
        // Depth 1.5 : sous le joueur local (2), au-dessus du décor (1).
        this.sprite.setDepth(1.5);
        this.sprite.on("animationcomplete", this.onAnimComplete, this);

        // Créé ICI : le sprite a déjà sa frame idle, son échelle et son origine (le pseudo se cale dessus).
        this.nameLabel = new NameLabel(scene, this.sprite, username);
        this.offscreenIndicator = new OffscreenIndicator(scene, username);

        // Position pas encore connue : caché jusqu'au premier setTarget (sinon il apparaît sur le joueur local).
        if (!this.positionKnown) {
            this.sprite.setVisible(false);
            this.nameLabel.setVisible(false);
        }
    }

    /** true dès qu'une VRAIE position réseau a été reçue pour ce joueur (voir positionKnown). */
    get hasKnownPosition(): boolean {
        return this.positionKnown;
    }

    /** Appelé à chaque 'player_moved' reçu pour ce joueur. sentAt = heure d'envoi chez l'émetteur (voir SnapshotBuffer.push). */
    setTarget(x: number, y: number, dir: string, anim: string | null, sentAt?: number) {
        this.positions.push(x, y, sentAt);

        // Première vraie position reçue : posée directement (pas de glissement depuis le joueur local),
        // puis le fantôme est révélé, sauf s'il est à terre.
        if (!this.positionKnown) {
            this.positionKnown = true;
            this.sprite.setPosition(x, y);
            if (!this.down) {
                this.sprite.setVisible(true);
                this.nameLabel.setVisible(true);
            }
        }
        this.setFacing(dir as Direction);

        // En selle, le joueur distant diffuse ses anims "lapras-<dir>" (voir Player.currentAnimKey).
        this.setMounted(!!anim && anim.startsWith(`${LAPRAS_TEXTURE}-`));

        if (anim) {
            // Clé reçue telle quelle ("walk-finn-left"...), créée par ensurePlayerAnimations.
            this.sprite.anims.play(anim, true);
            this.syncOrigin();
            return;
        }

        // anim null = repos, mais un idle arrivé en retard ne coupe pas une attaque en cours.
        if (this.sprite.anims.isPlaying && this.sprite.anims.currentAnim?.key.startsWith("attack-"))
            return;

        this.sprite.anims.play(this.animKey("idle"), true);
        this.syncOrigin();
    }

    /** Appelé à chaque 'player_attacked' reçu pour ce joueur. */
    playAttack(dir: string) {
        this.setFacing(dir as Direction);
        this.sprite.anims.play(this.animKey("attack"), true);
        this.syncOrigin();
    }

    /** Cache le fantôme pendant que ce joueur est à terre ('player_down' / 'player_respawn'), sinon son corps resterait visible. */
    setDown(down: boolean) {
        this.down = down;
        // Un fantôme dont la vraie position n'est pas encore connue reste caché, même en se relevant
        // (sinon il apparaîtrait un instant sur le joueur local).
        const visible = !down && this.positionKnown;
        this.sprite.setVisible(visible);
        this.nameLabel.setVisible(visible);
        if (!visible)
            this.offscreenIndicator.hide();
    }

    /** true tant que ce coéquipier chevauche une monture (Lapras, voir setMounted). */
    get isMounted(): boolean {
        return this.mounted;
    }

    /** true tant que ce coéquipier est spectateur (mort en attente de respawn). */
    get isDown(): boolean {
        return this.down;
    }

    /**
     * Appelé à chaque image par GameSync : affiche la position interpolée (voir SnapshotBuffer.displayPosition).
     * anchor = joueur local : le fantôme est posé à un nombre ENTIER de pixels de lui (voir snapToAnchor).
     */
    update(anchor: { x: number; y: number }) {
        // Rien à afficher tant que la vraie position n'est pas connue : sprite et pseudo restent cachés.
        if (!this.positionKnown)
            return;
        const pos = this.positions.displayPosition();
        if (pos) {
            this.sprite.x = snapToAnchor(pos.x, anchor.x);
            this.sprite.y = snapToAnchor(pos.y, anchor.y);
        }
        this.nameLabel.follow(this.sprite);
        if (!this.down)
            this.offscreenIndicator.update(this.sprite);
    }

    /**
     * Rectangle du CORPS de ce coéquipier (coin haut-gauche + taille, en px monde), pour bloquer les caisses (voir
     * Box.resolveBoxesForStep). Même formule que Phaser (Body.updateFromGameObject), calée sur la DERNIÈRE position
     * reçue, la plus proche de la réalité.
     */
    getBodyRect(): { x: number; y: number; w: number; h: number } {
        const size = this.mounted ? BODY_SIZE_MOUNT   : this.config.bodySize;
        const off  = this.mounted ? BODY_OFFSET_MOUNT : this.config.bodyOffset[this.displayedDir()];

        const last = this.positions.latest;
        const sx = last?.x ?? this.sprite.x;
        const sy = last?.y ?? this.sprite.y;
        const scaleX = Math.abs(this.sprite.scaleX);
        const scaleY = Math.abs(this.sprite.scaleY);
        return {
            x: sx + scaleX * (off.x - this.sprite.displayOriginX),
            y: sy + scaleY * (off.y - this.sprite.displayOriginY),
            w: size.w * scaleX,
            h: size.h * scaleY,
        };
    }

    destroy() {
        this.sprite.destroy();
        this.nameLabel.destroy();
        this.offscreenIndicator.destroy();
    }

    /** Fin d'une anim : après une attaque ("attack-<character>-<dir>"), retour au repos. */
    private onAnimComplete(anim: Phaser.Animations.Animation) {
        if (!anim.key.startsWith("attack-"))
            return;
        this.sprite.anims.play(this.animKey("idle"), true);
        this.syncOrigin();
    }

    /**
     * Bascule le rendu monture / à pied, comme Player.setMounted : la monture a son propre rendu (voir applyMountLook),
     * alors qu'un skin a sa propre échelle et l'origine ancrée sur sa hitbox.
     */
    private setMounted(mounted: boolean): void {
        if (mounted === this.mounted)
            return;
        this.mounted = mounted;
        if (mounted) {
            applyMountLook(this.sprite);
        } else {
            this.sprite.setScale(this.config.scale);
            this.syncOrigin();
        }
    }

    // ── Helpers de skin (miroir de Player.renderDir/animKey/applyDirBody) ──

    /**
     * Direction de la texture AFFICHÉE, lue sur son nom ("jinx-walk-left" → "left"). Elle fait foi, car la clé d'anim
     * vient telle quelle du joueur distant, même si notre facingDir diffère du sien.
     */
    private displayedDir(): Direction {
        const face = this.sprite.texture.key.split("-").pop() as Face;
        return FACE_TO_DIR[face] ?? this.renderDir();
    }

    /**
     * Même ancrage que le joueur local (voir Player.applyDirBody) : la position reçue est le centre de la hitbox, le
     * coéquipier est donc dessiné pile là où il est chez lui. À rappeler après chaque changement de texture.
     */
    private syncOrigin(): void {
        if (this.mounted)
            return;
        const origin = bodyAnchorOrigin(this.config, this.displayedDir());
        this.sprite.setOrigin(origin.x, origin.y);
    }

    private animKey(action: "idle" | "walk" | "attack"): string {
        return `${action}-${this.character}-${this.renderDir()}`;
    }

    /** Direction à afficher, même règle que le joueur local (voir renderDirFor). */
    private renderDir(): Direction {
        return renderDirFor(this.config, this.facingDir, this.lastHorizontalDir);
    }

    /** Change la direction regardée, et retient la dernière gauche/droite (repli d'affichage, voir renderDir). */
    private setFacing(dir: Direction): void {
        this.facingDir = dir;
        if (dir === "left" || dir === "right")
            this.lastHorizontalDir = dir;
    }
}
