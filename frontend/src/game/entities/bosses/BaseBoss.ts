/**
 * File: BaseBoss.ts
 *
 * Role: ce que les deux boss ont en commun (Dragon, donjon 4 ; Ange, donjon 11). Comme pour les ennemis ordinaires
 * (voir BaseEnemy.ts), le serveur simule tout et le boss ne fait qu'AFFICHER ce qu'il annonce : PV, position, coups
 * reçus, mort. Différences avec un ennemi ordinaire :
 *   - quand il est touché, il clignote pendant toute son invulnérabilité (applyHitFlash) ;
 *   - sa mort ne fait pas tomber de butin elle-même : la scène pose un anneau de butin (voir spawnBossLoot) ;
 *   - ses attaques spéciales (flammes, tornades) sont effacées à sa mort (clearSpecialAttacks).
 *
 * Chaque boss décrit son apparence (BossLook), ses attaques spéciales (applyRemoteSpecialAttack) et sa façon de choisir son
 * animation (setPositionFromServer).
 */

import Phaser from "phaser";
import { setPositionByNetwork } from "../networkBody";

/** Ce que la scène fait à la mort du boss : poser son anneau de butin et ouvrir la sortie. */
export type BossDeathCallback = (x: number, y: number) => void;

/** L'apparence d'un boss. */
export interface BossLook {
    // Nom de la texture, et préfixe des animations : "dragon" donne "dragon-down", "dragon-left"...
    texture:  string;
    scale:    number;
    // Hitbox, en pixels de la texture (avant l'échelle).
    body:     { w: number; h: number; offX: number; offY: number };
    // Durée de l'invulnérabilité après un coup (le serveur ignore les coups pendant ce temps).
    invulMs:  number;
}

export abstract class BaseBoss {
    readonly sprite: Phaser.Physics.Arcade.Sprite;

    // Assigné par la scène juste après la construction : l'id que le serveur connaît.
    id    = "";
    // Index de session dans les instantanés 'world'.
    idx?: number;
    hp:   number;
    readonly maxHp: number;

    protected scene: Phaser.Scene;
    // Vrai dès le début de la mort, voir die().
    protected dying = false;
    private onDeath?: BossDeathCallback;
    private invulMs:  number;
    private currentAnim: string;

    constructor(scene: Phaser.Scene, x: number, y: number, look: BossLook, onDeath?: BossDeathCallback, hp?: number) {
        this.scene   = scene;
        this.onDeath = onDeath;
        this.invulMs = look.invulMs;
        this.hp      = hp ?? 20;
        this.maxHp   = this.hp;

        // Feuille 4×4 : une rangée par direction (bas, gauche, droite, haut), 4 images de marche par rangée.
        (["down", "left", "right", "up"] as const).forEach((dir, row) => {
            const key = `${look.texture}-${dir}`;
            if (!scene.anims.exists(key)) {
                scene.anims.create({
                    key,
                    frames:    scene.anims.generateFrameNumbers(look.texture, { frames: [0, 1, 2, 3].map(i => row * 4 + i) }),
                    frameRate: 6,
                    repeat:    -1,
                });
            }
        });

        this.sprite = scene.physics.add.sprite(x, y, look.texture);
        this.sprite.setScale(look.scale).setDepth(3).setCollideWorldBounds(true);

        const body = this.sprite.body as Phaser.Physics.Arcade.Body;
        body.setSize(look.body.w, look.body.h).setOffset(look.body.offX, look.body.offY);
        body.setAllowGravity(false);
        // Comme BaseEnemy : le joueur ne pousse pas le boss (c'est le serveur qui le place). Sinon le collider le décalait
        // à chaque image et placeServerEnemies le remettait en place : saccades.
        body.pushable = false;

        this.currentAnim = `${look.texture}-down`;
        this.sprite.anims.play(this.currentAnim, true);
    }

    /** Position et animation décidées par le serveur : chaque boss choisit son animation à sa façon. */
    abstract setPositionFromServer(x: number, y: number, anim?: string | null): void;

    /** Ses attaques spéciales posées au sol, décidées par le serveur ('boss_fire', voir SyncableBoss). */
    abstract applyRemoteSpecialAttack(patches: { x: number; y: number; angleDeg: number }[]): void;

    /** Efface ses attaques spéciales (et ses effets en cours) au moment de sa mort. */
    protected abstract clearSpecialAttacks(): void;

    /** Les PV décidés par le serveur. */
    setHpFromServer(hp: number): void {
        this.hp = hp;
    }

    /**
     * La mort décidée par le serveur. Une seule mort : la scène rappelle forceDie() à chaque image tant que le sprite est
     * actif (voir syncBossDeath), et chaque appel ferait retomber un anneau de butin supplémentaire, aux mêmes identifiants.
     */
    forceDie(): void {
        if (!this.sprite.active || this.dying)
            return;
        this.die();
    }

    /** Clignotement pendant l'invulnérabilité qui suit un coup (le recul, lui, est dans la position du serveur). */
    flashOnHit(): void {
        if (!this.sprite.active)
            return;
        this.applyHitFlash();
    }

    /** Joue une animation, sans la relancer si elle tourne déjà. */
    protected playAnim(key: string): void {
        if (this.currentAnim === key)
            return;
        this.currentAnim = key;
        this.sprite.anims.play(key, true);
    }

    /** Snap sur la position du serveur (setPositionByNetwork annule aussi toute vélocité locale, voir networkBody.ts). */
    protected snapTo(x: number, y: number): void {
        setPositionByNetwork(this.sprite, x, y);
    }

    /** Clignotement presque invisible / visible toutes les 60 ms, pendant toute l'invulnérabilité. */
    private applyHitFlash(): void {
        let visible = true;
        const flash = this.scene.time.addEvent({
            delay:    60,
            repeat:   Math.floor(this.invulMs / 60),
            callback: () => {
                visible = !visible;
                this.sprite.setAlpha(visible ? 1 : 0.1);
            },
        });
        this.scene.time.delayedCall(this.invulMs, () => {
            flash.remove();
            this.sprite.setAlpha(1);
        });
    }

    /** Séquence de mort : attaques effacées, clignotement, puis la scène est prévenue. Le recul est dans la position du serveur. */
    private die(): void {
        this.dying = true;
        this.clearSpecialAttacks();
        const dx = this.sprite.x;
        const dy = this.sprite.y;

        // Désactivé ICI (pas dans onComplete) : sinon un boss à 0 PV pourrait encore toucher un joueur pendant le clignotement.
        const body = this.sprite.body as Phaser.Physics.Arcade.Body;
        body.setEnable(false);

        this.scene.tweens.add({
            targets:  this.sprite,
            alpha:    0,
            duration: 80,
            repeat:   4,
            yoyo:     true,
            onComplete: () => {
                this.sprite.setActive(false).setVisible(false);
                body.debugShowBody     = false;
                body.debugShowVelocity = false;
                this.onDeath?.(dx, dy);
            },
        });
    }
}
