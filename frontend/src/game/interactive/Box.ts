import Phaser from "phaser";
import { setPositionByNetwork } from "../entities/networkBody";
import { resolvePlayerVsBox, type Rect } from "./boxResolver";
import type { Player } from "../entities/players/Player";
import { MAP_W, MAP_H, COLS, ROWS, type TiledLayer, objCenter, objScreenSize } from "../maps/mapUtils";

// Pendant ce délai après une position reçue, la caisse est considérée comme poussée par un AUTRE joueur : GameSync ne
// rediffuse pas sa position locale, et boxResolver la traite comme un mur (voir isRemoteOwned).
const REMOTE_OWNERSHIP_MS = 250;

// Ce que la résolution des caisses lit dans la scène à chaque step physique (voir resolveBoxesForStep).
interface BoxStepSource {
    player:          Player;
    boxes:           Box[];
    enemies:         { sprite: Phaser.Physics.Arcade.Sprite }[];
    getRemoteBodies: () => Rect[];
}

export class Box {
    readonly sprite: Phaser.Physics.Arcade.Sprite;

    // Assigné par la scène juste après la construction (voir Woodman.id).
    id = "";

    // scene.time.now auquel expire la possession réseau en cours (0 = libre)
    // voir setPositionFromServer/isRemoteOwned/REMOTE_OWNERSHIP_MS ci-dessus.
    private remoteOwnedUntil = 0;

    constructor(
        scene:    Phaser.Scene,
        x:        number,
        y:        number,
        displayW: number,
        displayH: number,
    ) {
        this.sprite = scene.physics.add.sprite(x, y, "box-sprite");
        this.sprite.setDisplaySize(displayW, displayH).setDepth(2);

        const body = this.sprite.body as Phaser.Physics.Arcade.Body;

        // center=false : évite l'auto-centrage de Phaser (il utilise les px de frame, pas d'affichage).
        // setSize avec les dims source + setOffset(0,0) + body.reset resynchronisent la position.
        body.setSize(
            this.sprite.frame.realWidth,
            this.sprite.frame.realHeight,
            false,
        );
        body.setOffset(0, 0);
        body.reset(x, y);
        body.setAllowGravity(false);

        // moves = false : plus aucun code d'Arcade Physics ne peut déplacer la caisse, seul le sprite fait foi. Seuls
        // boxResolver.ts et setPositionByNetwork la déplacent : laisser Phaser gérer les caisses a échoué 3 fois (voir boxResolver.ts).
        body.moves    = false;
        body.pushable = false;
    }

    /** Un autre client pousse cette caisse (voir GameSync.handleBoxUpdate) : on suit sa position, seul moyen de la déplacer ici. */
    setPositionFromServer(x: number, y: number): void {
        setPositionByNetwork(this.sprite, x, y);
        this.remoteOwnedUntil = this.sprite.scene.time.now + REMOTE_OWNERSHIP_MS;
    }

    /**
     * Rattrapage à l'entrée dans la salle (voir GameSync 'object_states') : comme setPositionFromServer, mais sans marquer la
     * caisse comme poussée par un autre, pour ne pas empêcher ce joueur de la pousser pendant 250 ms.
     */
    setCatchUpPosition(x: number, y: number): void {
        setPositionByNetwork(this.sprite, x, y);
    }

    /**
     * Vrai tant qu'un AUTRE client pousse cette caisse : GameSync ne rediffuse pas sa position et boxResolver la traite comme
     * un mur. Simple indice local : c'est le serveur qui arbitre (ownerId).
     */
    isRemoteOwned(now: number): boolean {
        if (now >= this.remoteOwnedUntil) {
            this.remoteOwnedUntil = 0;
            return false;
        }
        return true;
    }

    // Scans all object layers for push_box objects and creates Box instances.
    static addBoxes(scene: Phaser.Scene, boxes: Box[], layers: TiledLayer[]): void {
        const tileW = MAP_W / COLS;
        const tileH = MAP_H / ROWS;

        layers
            .filter(l => l.type === "objectgroup" && l.objects)
            .flatMap(l => l.objects!)
            .filter(o => o.type === "push_box")
            .forEach((obj, i) => {
                const c = objCenter(obj);
                const s = objScreenSize(obj);
                // Snap to nearest tile-boundary intersection so body edges align with walls.
                const snapX = Math.round(c.x / tileW) * tileW;
                const snapY = Math.round(c.y / tileH) * tileH;
                const box = new Box(scene, snapX, snapY, s.w, s.h);
                // Index de spawn = même ordre chez tous les clients (même JSON Tiled) ⇒ même id sans coordination réseau.
                box.id = `${scene.scene.key}-box-${i}`;
                boxes.push(box);
            });
    }

    // Vitesse de poussée côté client (px/s), distincte du budget serveur BOX_REFILL_PX_S (300) qui ne fait que la plafonner.
    private static readonly BOX_PUSH_SPEED = 55;

    /** Résolution joueur <-> caisses, une fois par step physique (voir addBoxColliders et boxResolver.ts). */
    private static resolveBoxesForStep(
        scene:        Phaser.Scene,
        source:       BoxStepSource,
        walls:        Phaser.Physics.Arcade.StaticGroup,
        doorGroups:   Phaser.Physics.Arcade.StaticGroup[],
        deltaSeconds: number,
    ): void {
        if (source.boxes.length === 0) 
            return;

        const pBody = source.player.sprite.body as Phaser.Physics.Arcade.Body;
        // `player` mutable : la 2e caisse doit partir de la position DÉJÀ corrigée par la 1re
        // (mise à jour en fin de boucle), sinon elle annulerait cette correction.
        const player: Rect = { x: pBody.x, y: pBody.y, w: pBody.width, h: pBody.height };
        const playerPrev: Rect = { x: pBody.prev.x, y: pBody.prev.y, w: pBody.width, h: pBody.height };

        // Obstacles COMMUNS à toutes les caisses : murs, portes fermées (Door.group vidé à l'ouverture), ennemis vivants.
        // Rebâtis à chaque step car les positions d'ennemis changent (coût négligeable).
        const staticBlockers: Rect[] = [];
        const pushBodyRect = (c: Phaser.GameObjects.GameObject) => {
            const b = (c as Phaser.Physics.Arcade.Sprite).body as Phaser.Physics.Arcade.StaticBody | null;
            if (b)
                staticBlockers.push({ x: b.x, y: b.y, w: b.width, h: b.height });
        };
        walls.getChildren().forEach(pushBodyRect);
        doorGroups.forEach(g => g.getChildren().forEach(pushBodyRect));
        // Bords du monde : 4 bandes juste à l'extérieur des limites (voir setupCamera),
        // pour qu'une sortie en bord de carte (sans mur) ne laisse pas pousser la caisse hors écran.
        const wb = scene.physics.world.bounds;
        const EDGE = 64;
        staticBlockers.push(
            { x: wb.x - EDGE,   y: wb.y - EDGE,   w: wb.width + EDGE * 2, h: EDGE }, // haut
            { x: wb.x - EDGE,   y: wb.bottom,     w: wb.width + EDGE * 2, h: EDGE }, // bas
            { x: wb.x - EDGE,   y: wb.y - EDGE,   w: EDGE, h: wb.height + EDGE * 2 }, // gauche
            { x: wb.right,      y: wb.y - EDGE,   w: EDGE, h: wb.height + EDGE * 2 }, // droite
        );
        source.enemies.forEach(e => {
            if (!e.sprite.active)
                return;
            const b = e.sprite.body as Phaser.Physics.Arcade.Body | null;
            if (b)
                staticBlockers.push({ x: b.x, y: b.y, w: b.width, h: b.height });
        });
        // Coéquipiers : ils bloquent aussi la caisse. Marge de 2 px, car leur position affichée est en retard sur leur vrai
        // corps : sans elle, la caisse arrivait déjà dans le coéquipier sur son écran.
        const REMOTE_PLAYER_PAD = 2;
        // Corps réel de chaque coéquipier (voir RemotePlayer.getBodyRect), pas un rect centré sur sprite.x/y
        // (décalé vers le bas pour les skins ancrés aux pieds).
        source.getRemoteBodies().forEach(({ x, y, w, h }) => {
            staticBlockers.push({
                x: x - REMOTE_PLAYER_PAD,
                y: y - REMOTE_PLAYER_PAD,
                w: w + REMOTE_PLAYER_PAD * 2,
                h: h + REMOTE_PLAYER_PAD * 2,
            });
        });

        const now = scene.time.now;

        // Rect d'une caisse lu sur son corps : Phaser le recale sur le sprite à chaque frame, avant WORLD_STEP.
        const boxRectOf = (b: Box): Rect => {
            const bb = b.sprite.body as Phaser.Physics.Arcade.Body;
            return { x: bb.x, y: bb.y, w: bb.width, h: bb.height };
        };

        source.boxes.forEach(box => {
            const boxRect     = boxRectOf(box);
            const otherBoxes  = source.boxes.filter(b => b !== box).map(boxRectOf);

            const res = resolvePlayerVsBox(
                player, playerPrev, boxRect,
                !box.isRemoteOwned(now),
                Box.BOX_PUSH_SPEED * deltaSeconds,
                [...staticBlockers, ...otherBoxes],
            );
            if (!res)
                return;

            if (res.boxMoved) {
                const bb = box.sprite.body as Phaser.Physics.Arcade.Body;
                box.sprite.setPosition(res.box.x + bb.width / 2, res.box.y + bb.height / 2);
                bb.updateFromGameObject();
            }

            pBody.x = res.player.x;
            pBody.y = res.player.y;
            player.x = res.player.x;
            player.y = res.player.y;
            if (res.zeroVelocityAxis === "x")
                pBody.velocity.x = 0;
            else if (res.zeroVelocityAxis === "y")
                pBody.velocity.y = 0;
        });
    }

    /**
     * Branche la résolution des caisses de cette scène sur chaque step physique (aucun collider Arcade pour elles).
     * doorGroups : portes fermées qu'une caisse ne doit jamais traverser.
     */
    static addBoxColliders(
        scene:      Phaser.Scene,
        getSource:  () => BoxStepSource,
        walls:      Phaser.Physics.Arcade.StaticGroup,
        doorGroups: Phaser.Physics.Arcade.StaticGroup[] = [],
    ): void {
        const listener = (deltaSeconds: number) => Box.resolveBoxesForStep(scene, getSource(), walls, doorGroups, deltaSeconds);
        scene.physics.world.on(Phaser.Physics.Arcade.Events.WORLD_STEP, listener);
        // `?.` : au changement de scène, Phaser a déjà détruit physics.world (et retiré ce listener) quand on arrive ici.
        scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.physics.world?.off(Phaser.Physics.Arcade.Events.WORLD_STEP, listener));
    }
}
