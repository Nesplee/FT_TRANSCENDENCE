/**
 * Role: chargement des skins (spritesheets) et création de leurs anims idle/walk/attack. Partagé par Player (joueur
 * local) et RemotePlayer (coéquipiers). Ajouter un personnage dans characters/data.ts suffit, rien à changer ici.
 */

import Phaser from "phaser";
import { DIR_TO_FACE, characterOrDefault, type Direction, type Face } from "../../characters/characters";
import { CHARACTERS } from "../../characters/data";
import { CHARACTER_SPRITE_URLS } from "../../assets/players/characterSprites";

/**
 * Charge les feuilles du skin choisi et de ceux des coéquipiers. Toute scène qui crée un Player doit l'appeler (via
 * Player.preload), sinon un skin non chargé est invisible.
 */
export function preloadPlayerSkins(scene: Phaser.Scene): void {
    // Skins à charger : le joueur local ET tous les coéquipiers. Clé inconnue → DEFAULT_CHARACTER.
    const keys = new Set<string>();
    keys.add(characterOrDefault(scene.game.registry.get("sprite") as string | undefined));
    // roster = toute la party, même les déconnectés (couvre un coéquipier qui arrive en retard).
    // players = connectés seulement, en repli.
    const mp = scene.game.registry.get("multiplayer") as
        { players?: { sprite?: string | null }[]; roster?: { sprite?: string | null }[] } | undefined;
    (mp?.roster ?? mp?.players)?.forEach(p => keys.add(characterOrDefault(p.sprite)));

    keys.forEach(key => loadCharacterSpritesheets(scene, key));
}

/**
 * Charge les feuilles idle/walk/attack d'un personnage, pour chaque face déclarée dans frameSize (Mordecai :
 * left/right seulement). key vient de characterOrDefault : il existe dans CHARACTERS.
 */
function loadCharacterSpritesheets(scene: Phaser.Scene, key: string): void {
    const config = CHARACTERS[key];

    (["idle", "walk", "attack"] as const).forEach(action => {
        (Object.keys(config.frameSize) as Face[]).forEach(face => {
            const spriteKey = `${key}-${action}-${face}`;
            const url = CHARACTER_SPRITE_URLS[spriteKey];
            const size = config.frameSize[face];
            if (!url || !size)
                return;
            scene.load.spritesheet(spriteKey, url, { frameWidth: size.w, frameHeight: size.h });
        });
    });
}

/**
 * Crée (une seule fois par scène) les anims idle/walk/attack d'un personnage de CHARACTERS : pour le joueur local et
 * pour le skin de chaque coéquipier. Le nombre d'images est lu sur chaque spritesheet.
 */
export function ensurePlayerAnimations(scene: Phaser.Scene, character: string): void {
    const config = CHARACTERS[character];
    const DIRS: Direction[] = ["down", "up", "left", "right"];
    const ACTIONS = [
        { action: "idle" as const,   repeat: -1 },
        { action: "walk" as const,   repeat: -1 },
        { action: "attack" as const, repeat: 0  },
    ];

    DIRS.forEach(dir => {
        const face = DIR_TO_FACE[dir];
        // Pas de dessin pour cette face (front/back de Mordecai) : renderDir() ne la demandera jamais.
        if (!config.frameSize[face])
            return;
        ACTIONS.forEach(({ action, repeat }) => {
            const key = `${action}-${character}-${dir}`;
            const textureKey = `${character}-${action}-${face}`;
            if (config.smooth) {
                const texture = scene.textures.get(textureKey);
                texture.smoothPixelArt = true;
                texture.setFilter(Phaser.Textures.FilterMode.LINEAR);
            }
            if (scene.anims.exists(key))
                return;
            // frameTotal inclut "__BASE" en plus des vraies frames
            const frameCount = scene.textures.get(textureKey).frameTotal - 1;
            scene.anims.create({
                key,
                frames: scene.anims.generateFrameNumbers(textureKey, { start: 0, end: frameCount - 1 }),
                frameRate: config.frameRate[action],
                repeat,
            });
        });
    });
}
