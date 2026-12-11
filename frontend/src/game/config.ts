import Phaser from "phaser";
import MainScene      from "./scenes/village/MainScene";
import DungeonScene   from "./scenes/dungeons/DungeonScene";
import Dungeon2Scene  from "./scenes/dungeons/Dungeon2Scene";
import Dungeon3Scene  from "./scenes/dungeons/Dungeon3Scene";
import Dungeon4Scene  from "./scenes/dungeons/Dungeon4Scene";
import Dungeon5Scene  from "./scenes/dungeons/Dungeon5Scene";
import Dungeon6Scene  from "./scenes/dungeons/Dungeon6Scene";
import Dungeon7Scene  from "./scenes/dungeons/Dungeon7Scene";
import Dungeon8Scene  from "./scenes/dungeons/Dungeon8Scene";
import Dungeon9Scene  from "./scenes/dungeons/Dungeon9Scene";
import Dungeon10Scene from "./scenes/dungeons/Dungeon10Scene";
import Dungeon11Scene from "./scenes/dungeons/Dungeon11Scene";
import Dungeon12Scene from "./scenes/dungeons/Dungeon12Scene";
import HouseScene     from "./scenes/village/HouseScene";
import { DEBUG }      from "./constants";

// Liste ordonnée des scènes. Phaser démarre TOUJOURS sur scene[0] : game-main.tsx réordonne
// ce tableau pour reprendre là où une party en était après un F5 (voir SCENES_BY_KEY).
export const SCENES = [
    MainScene, DungeonScene, Dungeon2Scene, Dungeon3Scene, Dungeon4Scene,
    Dungeon5Scene, Dungeon6Scene, Dungeon7Scene, Dungeon8Scene, Dungeon9Scene,
    Dungeon10Scene, Dungeon11Scene, Dungeon12Scene, HouseScene,
];

// Clé Phaser (celle passée à super(...) dans chaque scène, ex.
// Dungeon9Scene.ts: `super("Dungeon9Scene")`) → classe. 
export const SCENES_BY_KEY: Record<string, (typeof SCENES)[number]> = {
    MainScene, DungeonScene, Dungeon2Scene, Dungeon3Scene, Dungeon4Scene,
    Dungeon5Scene, Dungeon6Scene, Dungeon7Scene, Dungeon8Scene, Dungeon9Scene,
    Dungeon10Scene, Dungeon11Scene, Dungeon12Scene, HouseScene,
};

export const gameConfig: Phaser.Types.Core.GameConfig = {
    type: Phaser.AUTO,                  // WebGL si dispo, sinon Canvas
    banner: false,                      // pas de bannière Phaser dans la console
    parent: 'game-container',           // id de l'élément HTML qui reçoit le canvas
    width: 400,                         // résolution interne du jeu
    height: 300,
    pixelArt: true,                     // pixels nets à l'agrandissement (active aussi roundPixels)
    roundPixels: true,                  // sprites dessinés sur des pixels entiers
    scale: {
        mode: Phaser.Scale.FIT,         // agrandit le canvas en gardant le ratio 4:3
        autoCenter: Phaser.Scale.CENTER_BOTH,
        width: 400,
        height: 300
    },
    physics: {
        default: 'arcade',
        arcade: {
            gravity: { x: 0, y: 0 },    // vue de dessus : pas de gravité
            debug: DEBUG,               // affiche les hitbox
            tileBias: 16,               // sans effet : ne concerne que les tilemaps, nos murs sont un StaticGroup
        }
    },
    scene: SCENES
};