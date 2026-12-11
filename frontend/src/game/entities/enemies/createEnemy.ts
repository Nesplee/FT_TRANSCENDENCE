/**
 * File: createEnemy.ts
 *
 * Role: fabrique l'affichage d'un ennemi à partir de son type ("bat", "arbok"...), tel que le serveur l'annonce
 * (voir BaseScene.createServerEnemy). Ajouter un ennemi = ajouter sa classe au type DungeonEnemy et une ligne ici.
 */

import type Phaser from "phaser";
import { Woodman }   from "./Woodman";
import { Bat }       from "./Bat";
import { Arbok }     from "./Arbok";
import { Electrode } from "./Electrode";
import { Machamp }   from "./Machamp";
import { Gengar }    from "./Gengar";
import { Gyarados }  from "./Gyarados";
import { Steelix }   from "./Steelix";
import type { ItemType } from "../../interactive/DropItem";

export type DungeonEnemy = Woodman | Bat | Arbok | Electrode | Machamp | Gengar | Gyarados | Steelix;

/** Crée l'ennemi demandé ; un type inconnu donne un Woodman. */
export function createEnemy(
    kind:    string,
    scene:   Phaser.Scene,
    x:       number,
    y:       number,
    onDeath: (x: number, y: number, dropType?: ItemType | null) => void,
    hp:      number,
): DungeonEnemy {
    switch (kind) {
        case "bat":       return new Bat(scene, x, y, onDeath, hp);
        case "arbok":     return new Arbok(scene, x, y, onDeath, hp);
        case "machamp":   return new Machamp(scene, x, y, onDeath, hp);
        case "gengar":    return new Gengar(scene, x, y, onDeath, hp);
        case "gyarados":  return new Gyarados(scene, x, y, onDeath, hp);
        case "steelix":   return new Steelix(scene, x, y, onDeath, hp);
        case "electrode": return new Electrode(scene, x, y, onDeath, hp);
        default:          return new Woodman(scene, x, y, onDeath, hp);
    }
}
