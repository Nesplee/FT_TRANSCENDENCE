/**
 * Rôle : un coffre à butin, on l'ouvre avec E à proximité et ses drops apparaissent.
 * Contient aussi la logique commune aux salles : création depuis la carte et ouverture (touche E).
 */
import Phaser from "phaser";
import type { ItemType } from "./DropItem";
import { switchChestTarget } from "./FloorSwitch";
import { checkNetworkedTrigger, type GameSync } from "../network/GameSync";
import { type TiledLayer, type TiledObject, getObjects, getProp, objCenter, objScreenSize } from "../maps/mapUtils";
import { INTERACT_SCALE } from "../constants";

// Butins d'un coffre : espacés de 14 px, 16 px sous son centre. ↔ serveur mêmes noms (sim/story/constants.ts).
const CHEST_DROP_SPACING  = 14;
const CHEST_DROP_OFFSET_Y = 16;

export class Chest {
    readonly id:      string;
    readonly zone:    Phaser.GameObjects.Zone;
    readonly sprite:  Phaser.Physics.Arcade.Sprite; // invisible collider body
    opened = false;

    private img:           Phaser.GameObjects.Image;
    private dropType:      ItemType;
    private count:         number;
    private cx:            number;
    private cy:            number;
    private openedTexture: string;

    constructor(
        scene:         Phaser.Scene,
        x:             number,
        y:             number,
        w:             number,
        h:             number,
        dropType:      ItemType,
        count:         number,
        id:            string,
        playerSprite:  Phaser.Physics.Arcade.Sprite,
        // Textures par défaut = coffre générique (Dungeon2/3/8/9) ; un autre coffre passe les siennes.
        closedTexture: string = "chest-closed",
        openedTexture: string = "chest-opened",
    ) {
        this.id            = id;
        this.dropType      = dropType;
        this.count         = count;
        this.cx            = x;
        this.cy            = y;
        this.openedTexture = openedTexture;

        this.img = scene.add.image(x, y, closedTexture).setDisplaySize(w, h).setDepth(3);

        const group = scene.physics.add.staticGroup();
        this.sprite = group.create(x, y, "pixel") as Phaser.Physics.Arcade.Sprite;
        this.sprite.setVisible(false).setDisplaySize(w, h);
        (this.sprite.body as Phaser.Physics.Arcade.StaticBody).setSize(w, h);
        this.sprite.refreshBody();
        scene.physics.add.collider(playerSprite, group);

        this.zone = scene.add.zone(x, y, w * INTERACT_SCALE, h * INTERACT_SCALE);
        scene.physics.world.enable(this.zone);
        (this.zone.body as Phaser.Physics.Arcade.Body).setAllowGravity(false);
    }

    // index sert à construire un id de drop stable (`${chest.id}-drop-${index}`) : chest.id est synchronisé
    // (object_state), donc l'id est identique chez tous les clients, même si open() part à des instants différents.
    open(onSpawnDrop: (x: number, y: number, type: ItemType, index: number) => void): void {
        if (this.opened)
            return;
        this.opened = true;
        this.img.setTexture(this.openedTexture);
        for (let i = 0; i < this.count; i++) {
            const offsetX = this.count > 1 ? (i - (this.count - 1) / 2) * CHEST_DROP_SPACING : 0;
            onSpawnDrop(this.cx + offsetX, this.cy + CHEST_DROP_OFFSET_Y, this.dropType, i);
        }
    }

    /**
     * Recrée le coffre directement dans son état "déjà ouvert", pour une
     * scène qui se souvient avoir été nettoyée lors d'une visite précédente
     * (voir Dungeon10Scene.create/playerState.dungeon10Cleared). Ne fait PAS
     * réapparaître le butin (déjà ramassé la première fois).
     */
    markAlreadyOpened(): void {
        this.opened = true;
        this.img.setTexture(this.openedTexture);
    }

    /** Les images du coffre générique. */
    static preload(scene: Phaser.Scene): void {
        scene.load.image("chest-closed", "src/game/assets/objects/chest_closed.png");
        scene.load.image("chest-opened", "src/game/assets/objects/chest_opened.png");
    }

    /** Crée un coffre depuis son objet Tiled. Son id vient de son nom, donc il est le même chez tous les clients. */
    private static fromTiled(scene: Phaser.Scene, obj: TiledObject, playerSprite: Phaser.Physics.Arcade.Sprite): Chest {
        const c        = objCenter(obj);
        const s        = objScreenSize(obj);
        const rawType  = getProp<string>(obj, "dropType") ?? "coin";
        const dropType = rawType === "heart" ? "heart" : "coin";
        const count    = getProp<number>(obj, "numberItem") ?? 1;
        return new Chest(scene, c.x, c.y, s.w, s.h, dropType, count, `${scene.scene.key}-${obj.name}`, playerSprite);
    }

    /** Crée les coffres présents dès le départ : tous ceux de la carte, sauf ceux qu'un interrupteur révèle (même règle que le serveur). */
    static addChests(scene: Phaser.Scene, chests: Chest[], layers: TiledLayer[], playerSprite: Phaser.Physics.Arcade.Sprite): void {
        const objects = getObjects(layers, "Interactive");
        const hidden  = objects.filter(o => o.type === "switch").map(o => switchChestTarget(o, layers));
        objects
            .filter(o => o.type === "chest" && !hidden.includes(o.name))
            .forEach(obj => chests.push(Chest.fromTiled(scene, obj, playerSprite)));
    }

    /** Crée le coffre qu'un interrupteur vient de révéler. */
    static addChestByName(scene: Phaser.Scene, chests: Chest[], layers: TiledLayer[], name: string, playerSprite: Phaser.Physics.Arcade.Sprite): void {
        const obj = getObjects(layers, "Interactive").find(o => o.name === name);
        if (obj)
            chests.push(Chest.fromTiled(scene, obj, playerSprite));
    }

    /** E près d'un coffre envoie une intention au serveur ; un coffre ouvert par un AUTRE joueur s'ouvre aussi ici. */
    static checkChestInteraction(
        scene:         Phaser.Scene,
        chests:        Chest[],
        actionPressed: boolean,
        playerSprite:  Phaser.Physics.Arcade.Sprite,
        sync:          GameSync | undefined,
        spawnDrop:     (x: number, y: number, type: ItemType, dropId: string) => void,
    ): void {
        chests.forEach(chest => {
            if (chest.opened)
                return;

            const pressedHere = actionPressed && scene.physics.overlap(playerSprite, chest.zone);
            if (!checkNetworkedTrigger(pressedHere, chest.id, sync))
                return;

            chest.open((x, y, type, index) => spawnDrop(x, y, type, `${chest.id}-drop-${index}`));
        });
    }
}
