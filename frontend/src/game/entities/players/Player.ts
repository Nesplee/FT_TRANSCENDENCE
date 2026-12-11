/**
 * Role: joueur local. Lit le clavier, déplace et anime le sprite, gère l'attaque, la monture et les coups reçus (décidés
 * par le serveur). Les maths du déplacement sont dans movement.ts, le chargement des skins dans playerAssets.ts.
 */

import Phaser from "phaser";
import { DIR_TO_FACE, bodyAnchorOrigin, characterOrDefault, renderDirFor, type CharacterConfig, type Direction } from "../../characters/characters";
import { CHARACTERS } from "../../characters/data";
import { BODY_SIZE_MOUNT, BODY_OFFSET_MOUNT, applyMountLook } from "./mount";
import { WALK_SPEED, inputToVelocity, knockbackVelocity } from "./movement";
import { ensurePlayerAnimations, preloadPlayerSkins } from "./playerAssets";
import { PLAYER_MAX_HP } from "../../PlayerState";

/** Vitesse max du corps (px/s), toutes causes confondues (marche, recul...). */
const MAX_VELOCITY = 300;
/** Durée du recul après un coup (ms) : le clavier est ignoré pendant ce temps. */
const KNOCKBACK_MS = 200;
/** Clignotement après un coup : alpha visé, durée d'un demi-clignotement (ms), nombre de répétitions. */
const FLASH_ALPHA  = 0.3;
const FLASH_MS     = 80;
const FLASH_REPEAT = 7;   // (FLASH_REPEAT + 1) × FLASH_MS × 2 ↔ serveur INVINCIBLE_MS (sim/world/constants.ts)

type AnimAction = "idle" | "walk" | "attack";
type Keys       = Phaser.Input.Keyboard.Key;
type WasdKeys   = { up: Keys; down: Keys; left: Keys; right: Keys };

export class Player {
    readonly sprite: Phaser.Physics.Arcade.Sprite;
    private readonly scene: Phaser.Scene;

    // ── État de jeu (lu par les scènes et GameSync) ──────────────────────────
    hp = PLAYER_MAX_HP;
    isAttacking = false;
    // true pendant le recul d'un coup : bloque move(), sinon il écraserait la vitesse du recul.
    knockedBack = false;

    // Direction regardée : facingDir pour l'anim (4 directions), facingDirX/Y pour la zone d'attaque (8 directions).
    facingDir: Direction = "down";
    facingDirX = 0;   // -1 gauche | 0 neutre | +1 droite
    facingDirY = 1;   // -1 haut   | 0 neutre | +1 bas (face en bas par défaut)

    /** Appelé au début de chaque coup : le client n'envoie que la direction, le serveur calcule la zone, les cibles et les dégâts. */
    onAttackStart?: (dirX: number, dirY: number) => void;

    // ── Monture (Lapras, voir Dungeon7Scene) : pas d'attaque en selle ────────
    mounted = false;
    private mountTextureKey = "";
    private mountSpeed = WALK_SPEED;

    // ── Skin ─────────────────────────────────────────────────────────────────
    // Skin choisi au lobby (registry "sprite", posé par game-main.tsx), DEFAULT_CHARACTER s'il est inconnu.
    private readonly character: string;
    // Config du skin (taille, hitbox, cadence des anims), voir characters/data.ts.
    private readonly config: CharacterConfig;
    // Dernière direction gauche/droite : repli d'affichage pour les skins sans face ni dos (voir renderDir).
    private lastHorizontalDir: Direction = "right";

    /** Charge les skins du joueur et des coéquipiers : à appeler dans le preload de toute scène qui crée un Player. */
    static preload(scene: Phaser.Scene): void {
        preloadPlayerSkins(scene);
    }

    constructor(scene: Phaser.Scene, x: number, y: number, initialFacing: Direction = "down") {
        this.scene = scene;
        this.character = characterOrDefault(scene.game.registry.get("sprite") as string | undefined);
        this.config    = CHARACTERS[this.character];
        // Fixé en premier : le corps et l'anim initiaux lisent facingDir (voir HouseScene, "facing":"right").
        this.setFacing(initialFacing);

        const dir0 = this.renderDir();
        this.sprite = scene.physics.add.sprite(x, y, `${this.character}-idle-${DIR_TO_FACE[dir0]}`);
        this.sprite.setDepth(2).setCollideWorldBounds(true);

        // Origine posée sur la hitbox par applyDirBody ; idle/walk/attack partagent le même canevas.
        this.sprite.setScale(this.config.scale);
        this.applyDirBody(dir0);
        this.body.setMaxVelocity(MAX_VELOCITY, MAX_VELOCITY);
        // Un ennemi ne peut pas pousser le joueur à travers un mur (vaut pour toutes les scènes).
        this.body.pushable = false;

        ensurePlayerAnimations(this.scene, this.character);
        this.sprite.anims.play(this.animKey("idle", dir0), true);
        this.sprite.on("animationcomplete", this.onAnimComplete, this);
    }

    /** Clé d'anim actuellement JOUÉE (null si à l'arrêt), lue par GameSync pour savoir quoi envoyer aux coéquipiers. */
    get currentAnimKey(): string | null {
        return this.sprite.anims.isPlaying ? this.sprite.anims.currentAnim?.key ?? null : null;
    }

    // ── Actions appelées par les scènes ──────────────────────────────────────

    /** À chaque image (BaseScene.update) : Espace = attaque, sinon déplacement. Rien pendant un recul ou une attaque. */
    handleInput(cursors: Phaser.Types.Input.Keyboard.CursorKeys, wasd: WasdKeys, spaceKey: Keys): void {
        if (this.mounted) {
            if (!this.knockedBack)
                this.move(cursors, wasd);
            return;
        }
        // JustDown est lu même pendant un recul : il « consomme » l'appui, qui ne déclenchera pas une attaque en retard.
        if (Phaser.Input.Keyboard.JustDown(spaceKey) && !this.isAttacking && !this.knockedBack) {
            this.startAttack();
            return;
        }
        if (this.isAttacking || this.knockedBack)
            return;
        this.move(cursors, wasd);
    }

    /**
     * Joue l'anim de marche sans passer par le clavier, pour les séquences scriptées (ex: sortie de Dungeon5Scene). Ne pas
     * appeler sprite.anims.play(...) depuis une scène : la clé d'anim dépend du skin (voir animKey).
     */
    playWalkAnimation(dir: Direction): void {
        this.setFacing(dir);
        const renderDir = this.renderDir();
        this.sprite.anims.play(this.animKey("walk", renderDir), true);
        this.applyDirBody(renderDir);
    }

    /**
     * Monte/descend de monture (voir Dungeon7Scene) : texture, anims, vitesse ET hitbox, car le Lapras est bien plus large
     * que le joueur à pied. La scène bascule elle-même les colliders eau/terre. opts est ignoré au démontage.
     */
    setMounted(mounted: boolean, opts?: { textureKey: string; speed: number }): void {
        this.mounted = mounted;

        if (mounted && opts) {
            this.mountTextureKey = opts.textureKey;
            this.mountSpeed      = opts.speed;
            applyMountLook(this.sprite);
            this.sprite.setTexture(this.mountTextureKey);
            this.sprite.anims.play(this.mountAnimKey(), true);
            this.body.setSize(BODY_SIZE_MOUNT.w, BODY_SIZE_MOUNT.h).setOffset(BODY_OFFSET_MOUNT.x, BODY_OFFSET_MOUNT.y);
        } else {
            this.sprite.anims.stop();
            this.sprite.setScale(this.config.scale);
            const dir = this.renderDir();
            this.sprite.anims.play(this.animKey("idle", dir), true);
            this.applyDirBody(dir);
        }
    }

    /**
     * Coup reçu DÉCIDÉ PAR LE SERVEUR (c'est lui qui détecte le contact et fixe les PV, voir 'player_hurt'). On n'applique
     * ici que la conséquence visible : PV, recul, clignotement.
     */
    receiveHit(hp: number, fromX: number, fromY: number): void {
        this.hp = hp;
        const { vx, vy } = knockbackVelocity(this.sprite, { x: fromX, y: fromY }, this.body.blocked);
        this.body.setVelocity(vx, vy);
        this.knockedBack = true;
        this.scene.time.delayedCall(KNOCKBACK_MS, () => { this.knockedBack = false; });
        if (hp > 0)
            this.flashInvincible();
    }

    // ── Déplacement et attaque ───────────────────────────────────────────────

    private move(cursors: Phaser.Types.Input.Keyboard.CursorKeys, wasd: WasdKeys): void {
        const left  = cursors.left.isDown  || wasd.left.isDown;
        const right = cursors.right.isDown || wasd.right.isDown;
        const up    = cursors.up.isDown    || wasd.up.isDown;
        const down  = cursors.down.isDown  || wasd.down.isDown;

        const speed = this.mounted ? this.mountSpeed : WALK_SPEED;
        const { vx, vy } = inputToVelocity(left, right, up, down, speed);
        this.sprite.setVelocity(vx, vy);

        const moving = left || right || up || down;
        if (moving)
            this.updateFacing(left, right, up, down);
        this.playMoveAnim(moving);
    }

    /** Direction regardée d'après les touches enfoncées (au moins une). */
    private updateFacing(left: boolean, right: boolean, up: boolean, down: boolean): void {
        // 8 directions pour la zone d'attaque (diagonales comprises).
        this.facingDirX = left ? -1 : right ? 1 : 0;
        this.facingDirY = up   ? -1 : down  ? 1 : 0;
        // 4 directions pour l'anim : l'horizontale passe avant la verticale en diagonale.
        this.setFacing(left ? "left" : right ? "right" : up ? "up" : "down");
    }

    /** Anim de marche si le joueur bouge, de repos sinon. La monture n'a qu'une anim, qui tourne en boucle. */
    private playMoveAnim(moving: boolean): void {
        if (this.mounted) {
            this.sprite.anims.play(this.mountAnimKey(), true);
            return;
        }
        const dir = this.renderDir();
        this.sprite.anims.play(this.animKey(moving ? "walk" : "idle", dir), true);
        // Hitbox de CETTE direction, sprite ancré dessus (sinon la hitbox saute en se retournant).
        if (moving)
            this.applyDirBody(dir);
    }

    private startAttack(): void {
        this.onAttackStart?.(this.facingDirX, this.facingDirY);
        this.isAttacking = true;
        this.sprite.setVelocity(0);
        // Pas de setOffset : même canevas pour idle/walk/attack, la hitbox posée par move() reste valable.
        this.sprite.anims.play(this.animKey("attack", this.renderDir()), true);
    }

    /** Fin d'une anim : après une attaque, retour au repos (même canevas, la hitbox ne change pas). */
    private onAnimComplete(anim: Phaser.Animations.Animation): void {
        if (!anim.key.startsWith("attack-"))
            return;
        this.isAttacking = false;
        this.sprite.anims.play(this.animKey("idle", this.renderDir()), true);
    }

    /** Clignotement seulement : l'invincibilité elle-même est gérée par le serveur. */
    private flashInvincible(): void {
        this.scene.tweens.add({
            targets:  this.sprite,
            alpha:    FLASH_ALPHA,
            duration: FLASH_MS,
            repeat:   FLASH_REPEAT,
            yoyo:     true,
            onComplete: () => { this.sprite.setAlpha(1); },
        });
    }

    // ── Skin : direction affichée, clés d'anim, hitbox ───────────────────────

    /** Corps physique du sprite (toujours Arcade : le sprite est créé par physics.add.sprite). */
    private get body(): Phaser.Physics.Arcade.Body {
        return this.sprite.body as Phaser.Physics.Arcade.Body;
    }

    /** Change la direction regardée, et retient la dernière gauche/droite (repli d'affichage, voir renderDir). */
    private setFacing(dir: Direction): void {
        this.facingDir = dir;
        if (dir === "left" || dir === "right")
            this.lastHorizontalDir = dir;
    }

    /**
     * Direction utilisée pour l'AFFICHAGE (texture, anim, hitbox), voir renderDirFor. facingDir reste la vraie direction,
     * utilisée par la logique de jeu (zone d'attaque, réseau) : n'appeler ceci que pour choisir quoi afficher.
     */
    private renderDir(): Direction {
        return renderDirFor(this.config, this.facingDir, this.lastHorizontalDir);
    }

    /** Clé d'anim commune à tous les skins : "<action>-<character>-<dir>" (ex. "walk-finn-left"). */
    private animKey(action: AnimAction, dir: Direction): string {
        return `${action}-${this.character}-${dir}`;
    }

    /** Clé d'anim de la monture : "<texture>-<dir>" (ex. "lapras-left"), une par direction, voir Lapras.ts. */
    private mountAnimKey(): string {
        return `${this.mountTextureKey}-${this.facingDir}`;
    }

    /**
     * Hitbox d'une direction + ancrage du sprite sur elle (voir bodyAnchorOrigin dans characters.ts) :
     * quand le joueur se retourne, la hitbox ne bouge pas, ce qui l'empêche d'entrer dans un mur.
     */
    private applyDirBody(dir: Direction): void {
        const origin = bodyAnchorOrigin(this.config, dir);
        this.sprite.setOrigin(origin.x, origin.y);
        const off = this.config.bodyOffset[dir];
        this.body.setSize(this.config.bodySize.w, this.config.bodySize.h).setOffset(off.x, off.y);
    }
}
