/**
 * File: BaseEnemy.ts
 *
 * Role: ce que les 8 ennemis ordinaires ont en commun (Woodman, Bat, Arbok, Machamp, Gyarados, Electrode, Gengar,
 * Steelix). Le serveur simule tout (IA, dégâts, mort, butin : voir backend/src/sim) ; un ennemi ne fait qu'AFFICHER
 * ce qu'il annonce :
 *   - setHpFromServer       : ses PV ;
 *   - setPositionFromServer : sa position, son animation et son sens (instantanés 'world', voir GameSync) ;
 *   - flashOnHit      : un clignotement quand un joueur le touche ;
 *   - forceDie            : sa mort, avec le butin que le serveur a tiré et l'endroit où il tombe.
 *
 * Chaque ennemi hérite de cette classe et ne décrit que son apparence (EnemyLook) et ses particularités : l'armure du
 * Steelix, le fondu du Gengar, l'explosion de l'Electrode. Les boss, eux, ont leur propre base (voir BaseBoss.ts).
 */

import Phaser from "phaser";
import type { ItemType } from "../../interactive/DropItem";
import { setPositionByNetwork } from "../networkBody";

/** Ce que la scène fait à la mort de l'ennemi : afficher son butin (voir BaseScene.createServerEnemy). */
export type EnemyDeathCallback = (x: number, y: number, dropType?: ItemType | null) => void;

/** L'apparence d'un ennemi : tout ce qui change d'un ennemi à l'autre à la création. */
export interface EnemyLook {
    texture:   string;
    scale:     number;
    // Hitbox, en pixels de la texture (avant l'échelle).
    body:      { w: number; h: number; offX: number; offY: number };
    // Animations en boucle : [clé, images de la texture, images par seconde].
    anims:     Array<[string, number[], number]>;
    firstAnim: string;
}

// Recul du cadavre dans l'axe du coup fatal.
const DEATH_LAUNCH_DIST = 28;
const DEATH_LAUNCH_MS   = 240;

export abstract class BaseEnemy {
    readonly sprite: Phaser.Physics.Arcade.Sprite;

    // Assigné par la scène juste après la construction : l'id que le serveur connaît.
    id = "";
    // Index de session dans les instantanés 'world' (annoncé avec le monstre).
    idx?: number;
    hp: number;
    readonly maxHp: number;

    protected scene: Phaser.Scene;
    private onDeath: EnemyDeathCallback;
    // Butin tranché par le serveur (voir forceDie).
    protected networkDropType?: ItemType | null;
    // Où tombe le butin, tel que le serveur l'a décidé, pas la position locale, forcément un peu en retard.
    protected networkDropPos?: { x: number; y: number };

    // hp : les PV annoncés par le serveur (voir BaseScene.createServerEnemy).
    constructor(scene: Phaser.Scene, x: number, y: number, look: EnemyLook, onDeath: EnemyDeathCallback, hp: number) {
        this.scene   = scene;
        this.onDeath = onDeath;
        this.hp      = hp;
        this.maxHp   = this.hp;

        // Les animations sont partagées par la scène : on ne les crée qu'une fois.
        look.anims.forEach(([key, frames, frameRate]) => {
            if (!scene.anims.exists(key))
                scene.anims.create({ key, frames: scene.anims.generateFrameNumbers(look.texture, { frames }), frameRate, repeat: -1 });
        });

        this.sprite = scene.physics.add.sprite(x, y, look.texture);
        this.sprite.setScale(look.scale).setDepth(2).setCollideWorldBounds(true);

        const body = this.sprite.body as Phaser.Physics.Arcade.Body;
        body.setSize(look.body.w, look.body.h).setOffset(look.body.offX, look.body.offY);
        body.setAllowGravity(false);
        body.pushable = false;

        this.sprite.anims.play(look.firstAnim);
    }

    /** Les PV décidés par le serveur. */
    setHpFromServer(hp: number): void {
        this.hp = hp;
    }

    /**
     * Position, animation et sens décidés par le serveur. setPositionByNetwork (voir networkBody.ts) annule aussi toute
     * vélocité locale, sans le glitch d'un frame de body.reset() seul.
     */
    setPositionFromServer(x: number, y: number, anim: string | null, flipX: boolean): void {
        if (!this.sprite.active)
            return;
        setPositionByNetwork(this.sprite, x, y);
        this.sprite.setFlipX(flipX);
        if (anim && this.sprite.anims.currentAnim?.key !== anim)
            this.sprite.anims.play(anim, true);
    }

    /** La mort décidée par le serveur : le butin, où il tombe, et d'où est venu le coup fatal (le cadavre part dans son axe). */
    forceDie(dropType?: ItemType | null, x?: number, y?: number, fromX?: number, fromY?: number): void {
        if (!this.sprite.active)
            return;
        this.networkDropType = dropType;
        this.networkDropPos  = (x !== undefined && y !== undefined) ? { x, y } : undefined;
        this.die(fromX, fromY);
    }

    /** Petit clignotement (tween d'opacité) quand un joueur le touche. Le recul, lui, est dans la position du serveur. */
    flashOnHit(): void {
        if (!this.sprite.active)
            return;
        this.scene.tweens.add({
            targets:    this.sprite,
            alpha:      0.3,
            duration:   60,
            yoyo:       true,
            onComplete: () => this.sprite.setAlpha(1),
        });
    }

    /**
     * Séquence de mort : recul dans l'axe du coup (fromX/fromY), clignotement, puis disparition et butin. Un ennemi
     * peut la redéfinir pour ajouter ses propres effets (Steelix, Gengar) ou la remplacer (Electrode).
     */
    protected die(fromX?: number, fromY?: number): void {
        const dropX = this.networkDropPos?.x ?? this.sprite.x;
        const dropY = this.networkDropPos?.y ?? this.sprite.y;

        // Désactivé ICI (pas dans onComplete) : sinon le corps reste collidable pendant tout le clignotement.
        const body = this.sprite.body as Phaser.Physics.Arcade.Body;
        body.setEnable(false);

        // Le corps est désactivé : le recul se rejoue à la main, en pixels.
        if (fromX !== undefined && fromY !== undefined) {
            const dir = new Phaser.Math.Vector2(
                this.sprite.x - fromX,
                this.sprite.y - fromY,
            ).normalize();
            this.scene.tweens.add({
                targets:  this.sprite,
                x:        this.sprite.x + dir.x * DEATH_LAUNCH_DIST,
                y:        this.sprite.y + dir.y * DEATH_LAUNCH_DIST,
                duration: DEATH_LAUNCH_MS,
                ease:     "Cubic.easeOut",
            });
        }

        this.scene.tweens.add({
            targets:    this.sprite,
            alpha:      0,
            duration:   60,
            repeat:     3,
            yoyo:       true,
            onComplete: () => {
                this.sprite.setActive(false).setVisible(false);
                body.debugShowBody     = false;
                body.debugShowVelocity = false;
                this.reportDeath(dropX, dropY);
            },
        });
    }

    /** Prévient la scène, qui fait apparaître le butin choisi par le serveur. */
    protected reportDeath(x: number, y: number): void {
        this.onDeath(x, y, this.networkDropType);
    }
}
