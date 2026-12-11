import { CHAR_SCALE } from "../constants";
import type { CharacterConfig } from "./characters";


// Taille commune à l'écran : chaque `scale` vaut CHAR_SCALE * (22 / hauteur réelle du dessin), pour que tous les
// personnages aient 22 px de contenu × CHAR_SCALE, la hauteur de référence du jeu.
export const CHARACTERS: Record<string, CharacterConfig> = {
    finn: {
        // Échelle : ramène Finn (≈ 78px de haut) à la taille de référence (≈ 22px), mesurée sur le contenu réel.
        scale: CHAR_SCALE * (22 / 78),
        bodySize: { w: 35, h: 70 },
        bodyOffset: {
            down: { x: 36, y: 77 },
            up: { x: 40, y: 43 },
            left: { x: 32, y: 74 },
            right: { x: 42, y: 74 },
        },
        frameSize: {
            front: { w: 107, h: 150 },
            back: { w: 115, h: 116 },
            left: { w: 99, h: 147 },
            right: { w: 119, h: 147 },
        },
        frameRate: { idle: 6, walk: 12, attack: 14 },
    },
    // Jake : bandes irrégulières, bakées en canevas fixe par direction ; hitbox mesurée comme Finn, à affiner avec l'overlay DEBUG.
    jake: {
        // Contenu réel mesuré ≈ 64px de haut (idle front) contre 22px de
        // référence, même méthode de calibrage que Finn.
        scale: CHAR_SCALE * (22 / 64),
        bodySize: { w: 36, h: 58 },
        bodyOffset: {
            down: { x: 25, y: 89 },
            up: { x: 23, y: 75 },
            left: { x: 50, y: 22 },
            right: { x: 49, y: 22 },
        },
        frameSize: {
            front: { w: 87, h: 150 },
            back: { w: 83, h: 140 },
            left: { w: 135, h: 82 },
            right: { w: 135, h: 82 },
        },
        frameRate: { idle: 6, walk: 12, attack: 17 },
    },
    marceline: {
        scale: CHAR_SCALE * (22 / 75),
        // bodySize/bodyOffset : mesurés sur la bbox non transparente de idle_<face> (méthode de Jake).
        bodySize: { w: 34, h: 80 },
        bodyOffset: {
            down: { x: 30, y: 93 },
            up: { x: 32, y: 79 },
            left: { x: 54, y: 69 },
            right: { x: 54, y: 69 },
        },
        frameSize: {
            front: { w: 95, h: 177 },
            back: { w: 99, h: 164 },
            left: { w: 141, h: 151 },
            right: { w: 141, h: 151 },
        },
        frameRate: { idle: 6, walk: 12, attack: 20 },
    },
    // Mordecai : pas de dos/face dessiné, seulement left/right (1/6/2 frames idle/walk/attack) ; bakée par bake_spritesheets.py.
    mordecai: {
        // Contenu réel de idle_left ≈ 47px de haut contre 22px de
        // référence, même méthode de calibrage que Finn/Jake.
        scale: CHAR_SCALE * (22 / 39),
        // bodySize/bodyOffset : mesurés sur la bbox non transparente de idle_<face> (méthode de Jake).
        bodySize: { w: 17, h: 43 },
        bodyOffset: {
            left: { x: 17, y: 15 },
            right: { x: 17, y: 15 },
            // down/up : jamais lus (voir Player.renderDir()), copie de
            // left/right uniquement pour satisfaire le type Record complet.
            down: { x: 17, y: 15 },
            up: { x: 17, y: 15 },
        },
        frameSize: {
            left: { w: 49, h: 63 },
            right: { w: 49, h: 63 },
        },
        frameRate: { idle: 6, walk: 12, attack: 7 },
    },
    // Danny : pas de dos/face dessiné, seulement left/right (5/8/5 frames idle/walk/attack) ; bakée par bake_spritesheets.py.
    danny: {
        // Contenu réel de idle_left ≈ 51px de haut contre 22px de
        // référence, même méthode de calibrage que Finn/Jake/Mordecai.
        scale: CHAR_SCALE * (22 / 46),
        // bodySize/bodyOffset : mesurés sur la bbox non transparente de idle_<face> (méthode de Jake).
        bodySize: { w: 21, h: 47 },
        bodyOffset: {
            left: { x: 12, y: 36 },
            right: { x: 18, y: 36 },
            // down/up : jamais lus (voir Player.renderDir()), copie de
            // left/right uniquement pour satisfaire le type Record complet.
            down: { x: 12, y: 36 },
            up: { x: 12, y: 36 },
        },
        frameSize: {
            left: { w: 54, h: 86 },
            right: { w: 54, h: 86 },
        },
        frameRate: { idle: 6, walk: 12, attack: 13 },
    },
    // Luffy : pas de dos/face dessiné, seulement left/right (4/7/5 frames idle/walk/attack) ; bakée par bake_spritesheets.py.
    luffy: {
        // Contenu réel de idle_left ≈ 44px de haut contre 22px de
        // référence, même méthode de calibrage que Finn/Jake/Danny.
        scale: CHAR_SCALE * (22 / 38),
        // bodySize/bodyOffset : mesurés sur la bbox non transparente de idle_<face> (méthode de Jake).
        bodySize: { w: 18, h: 40 },
        bodyOffset: {
            left: { x: 38, y: 31 },
            right: { x: 38, y: 31 },
            // down/up : jamais lus (voir Player.renderDir()), copie de
            // left/right uniquement pour satisfaire le type Record complet.
            down: { x: 38, y: 31 },
            up: { x: 38, y: 31 },
        },
        frameSize: {
            left: { w: 97, h: 71 },
            right: { w: 97, h: 71 },
        },
        frameRate: { idle: 6, walk: 12, attack: 13 },
    },
    // Jenny : pas de dos/face dessiné, seulement left/right (5/8/6 frames idle/walk/attack) ; bakée par bake_spritesheets.py.
    jenny: {
        // Contenu réel de idle_left ≈ 56px de haut contre 22px de
        // référence, même méthode de calibrage que Finn/Jake.
        scale: CHAR_SCALE * (22 / 45),
        // bodySize/bodyOffset : mesurés sur la bbox non transparente de idle_<face> (méthode de Jake).
        bodySize: { w: 21, h: 43 },
        bodyOffset: {
            left: { x: 24, y: 10 },
            right: { x: 26, y: 10 },
            // down/up : jamais lus (voir Player.renderDir()), copie de
            // left/right uniquement pour satisfaire le type Record complet.
            down: { x: 24, y: 10 },
            up: { x: 24, y: 10 },
        },
        frameSize: {
            left: { w: 73, h: 65 },
            right: { w: 73, h: 65 },
        },
        frameRate: { idle: 6, walk: 12, attack: 13 },
    },
    "chun-li": {
        scale: CHAR_SCALE * (22 / 46),
        // bodySize/bodyOffset : mesurés sur la bbox non transparente de idle_<face> (méthode de Jake).
        bodySize: { w: 22, h: 51 },
        bodyOffset: {
            left: { x: 36, y: 12 },
            right: { x: 36, y: 12 },
            // down/up : jamais lus (voir Player.renderDir()), copie de
            // left/right uniquement pour satisfaire le type Record complet.
            down: { x: 36, y: 12 },
            up: { x: 36, y: 12 },
        },
        frameSize: {
            left: { w: 94, h: 65 },
            right: { w: 94, h: 65 },
        },
        frameRate: { idle: 6, walk: 12, attack: 17 },
    },
    // Blossom : pas de dos/face dessiné, seulement left/right (4/5/11 frames idle/walk/attack) ; bakée par bake_spritesheets.py.
    blossom: {
        // Contenu réel de idle_left ≈ 43px de haut contre 22px de
        // référence, même méthode de calibrage que Finn/Jake.
        scale: CHAR_SCALE * (22 / 40),
        // bodySize/bodyOffset : mesurés sur la bbox non transparente de idle_<face> (méthode de Jake).
        bodySize: { w: 15, h: 29 },
        bodyOffset: {
            left: { x: 60, y: 13 },
            right: { x: 60, y: 13 },
            // down/up : jamais lus (voir Player.renderDir()), copie de
            // left/right uniquement pour satisfaire le type Record complet.
            down: { x: 60, y: 4 },
            up: { x: 60, y: 4 },
        },
        frameSize: {
            left: { w: 134, h: 44 },
            right: { w: 134, h: 44 },
        },
        frameRate: { idle: 6, walk: 12, attack: 26 },
    },
    // Bubble : pas de dos/face dessiné, seulement left/right (4/4/12 frames idle/walk/attack) ; bakée par bake_spritesheets.py.
    bubble: {
        scale: CHAR_SCALE * (22 / 40),
        // bodySize/bodyOffset : mesurés sur la bbox non transparente de idle_<face> (méthode de Jake).
        bodySize: { w: 15, h: 25 },
        bodyOffset: {
            left: { x: 69, y: 25 },
            right: { x: 71, y: 25 },
            // down/up : jamais lus (voir Player.renderDir()), copie de
            // left/right uniquement pour satisfaire le type Record complet.
            down: { x: 66, y: 23 },
            up: { x: 66, y: 23 },
        },
        frameSize: {
            left: { w: 154, h: 72 },
            right: { w: 154, h: 72 },
        },
        frameRate: { idle: 6, walk: 12, attack: 26 },
        feetInset: 20,
    },
    // Buttercup : pas de dos/face dessiné, seulement left/right (5/6/7 frames idle/walk/attack) ; bakée par bake_spritesheets.py.
    buttercup: {
        // Contenu réel de idle_left ≈ 30px de haut contre 22px de
        // référence, même méthode de calibrage que Blossom/Bubble.
        scale: CHAR_SCALE * (22 / 40),
        // bodySize/bodyOffset : mesurés sur la bbox non transparente de idle_<face> (méthode de Jake).
        bodySize: { w: 16, h: 26 },
        bodyOffset: {
            left: { x: 36, y: 1 },
            right: { x: 36, y: 1 },
            // down/up : jamais lus (voir Player.renderDir()), copie de
            // left/right uniquement pour satisfaire le type Record complet.
            down: { x: 36, y: 1 },
            up: { x: 36, y: 1 },
        },
        frameSize: {
            left: { w: 90, h: 30 },
            right: { w: 90, h: 30 },
        },
        frameRate: { idle: 6, walk: 12, attack: 20 },
    },
    // Gumball : pas de dos/face dessiné, seulement left/right (4/5/4 frames idle/walk/attack) ; bakée par bake_spritesheets.py.
    gumball: {
        // Contenu réel de idle_left ≈ 117px de haut contre 22px de
        // référence, même méthode de calibrage que les autres personnages.
        scale: CHAR_SCALE * (22 / 110),
        // bodySize/bodyOffset : mesurés sur la bbox non transparente de idle_<face> (méthode de Jake).
        bodySize: { w: 50, h: 90 },
        bodyOffset: {
            left: { x: 35, y: 20 },
            right: { x: 35, y: 20 },
            // down/up : jamais lus (voir Player.renderDir()), copie de
            // left/right uniquement pour satisfaire le type Record complet.
            down: { x: 22, y: 14 },
            up: { x: 22, y: 14 },
        },
        frameSize: {
            left: { w: 111, h: 130 },
            right: { w: 111, h: 130 },
        },
        frameRate: { idle: 6, walk: 12, attack: 14 },
        smooth: true,
    },
    // Tidus : pas de dos/face dessiné, seulement left/right (4/1/9 frames idle/walk/attack) ; bakée par bake_spritesheets.py.
    tidus: {
        // Contenu réel de idle_left ≈ 64px de haut contre 22px de
        // référence, même méthode de calibrage que les autres personnages.
        scale: CHAR_SCALE * (22 / 50),
        // bodySize/bodyOffset : mesurés sur la bbox non transparente de idle_<face> (méthode de Jake).
        bodySize: { w: 22, h: 52 },
        bodyOffset: {
            left: { x: 65, y: 28 },
            right: { x: 65, y: 28 },
            // down/up : jamais lus (voir Player.renderDir()), copie de
            // left/right uniquement pour satisfaire le type Record complet.
            down: { x: 48, y: 33 },
            up: { x: 48, y: 33 },
        },
        frameSize: {
            left: { w: 149, h: 88 },
            right: { w: 151, h: 88 },
        },
        frameRate: { idle: 6, walk: 12, attack: 28 },
    },
    // Yuna : pas de dos/face dessiné, seulement left/right (4/1/9 frames idle/walk/attack) ; bakée par bake_spritesheets.py.
    yuna: {
        // Contenu réel de idle_left ≈ 56px de haut contre 22px de
        // référence, même méthode de calibrage que les autres personnages.
        scale: CHAR_SCALE * (22 / 45),
        // bodySize/bodyOffset : mesurés sur la bbox non transparente de idle_<face> (méthode de Jake).
        bodySize: { w: 15, h: 45 },
        bodyOffset: {
            left: { x: 112, y: 113 },
            right: { x: 112, y: 113 },
            // down/up : jamais lus (voir Player.renderDir()), copie de
            // left/right uniquement pour satisfaire le type Record complet.
            down: { x: 102, y: 113 },
            up: { x: 102, y: 113 },
        },
        frameSize: {
            left: { w: 238, h: 166 },
            right: { w: 235, h: 166 },
        },
        frameRate: { idle: 6, walk: 12, attack: 20 },
    },
    // Robin : pas de dos/face dessiné, seulement left/right (8/14/10 frames idle/walk/attack) ; bakée par bake_spritesheets.py.
    robin: {
        // Contenu réel de idle_left ≈ 58px de haut contre 22px de
        // référence, même méthode de calibrage que les autres personnages.
        scale: CHAR_SCALE * (22 / 48),
        // bodySize/bodyOffset : mesurés sur la bbox non transparente de idle_<face> (méthode de Jake).
        bodySize: { w: 23, h: 53 },
        bodyOffset: {
            left: { x: 16, y: 19 },
            right: { x: 16, y: 19 },
            // down/up : jamais lus (voir Player.renderDir()), copie de
            // left/right uniquement pour satisfaire le type Record complet.
            down: { x: 16, y: 19 },
            up: { x: 16, y: 19 },
        },
        frameSize: {
            left: { w: 54, h: 73 },
            right: { w: 54, h: 73 },
        },
        frameRate: { idle: 6, walk: 14, attack: 22 },
    },
    // Beast Boy : pas de dos/face dessiné, seulement left/right (14/14/13 frames idle/walk/attack) ; bakée par bake_spritesheets.py.
    beastboy: {
        // Contenu réel de idle_left ≈ 51px de haut contre 22px de
        // référence, même méthode de calibrage que les autres personnages.
        scale: CHAR_SCALE * (22 / 45),
        // bodySize/bodyOffset : mesurés sur la bbox non transparente de idle_<face> (méthode de Jake).
        bodySize: { w: 20, h: 43 },
        bodyOffset: {
            left: { x: 25, y: 11 },
            right: { x: 25, y: 11 },
            // down/up : jamais lus (voir Player.renderDir()), copie de
            // left/right uniquement pour satisfaire le type Record complet.
            down: { x: 25, y: 11 },
            up: { x: 25, y: 11 },
        },
        frameSize: {
            left: { w: 75, h: 62 },
            right: { w: 75, h: 62 },
        },
        frameRate: { idle: 6, walk: 14, attack: 26 },
    },
    // Raven : pas de dos/face dessiné, seulement left/right (8/8/7 frames idle/walk/attack) ; bakée par bake_spritesheets.py.
    raven: {
        // Contenu réel de idle_left ≈ 58px de haut contre 22px de
        // référence, même méthode de calibrage que les autres personnages.
        scale: CHAR_SCALE * (22 / 49),
        // bodySize/bodyOffset : mesurés sur la bbox non transparente de idle_<face> (méthode de Jake).
        bodySize: { w: 20, h: 53 },
        bodyOffset: {
            left: { x: 38, y: 11 },
            right: { x: 25, y: 11 },
            // down/up : jamais lus (voir Player.renderDir()), copie de
            // right uniquement pour satisfaire le type Record complet.
            down: { x: 16, y: 11 },
            up: { x: 16, y: 11 },
        },
        frameSize: {
            left: { w: 82, h: 67 },
            right: { w: 82, h: 67 },
        },
        frameRate: { idle: 6, walk: 14, attack: 20 },
    },
    // Starfire : pas de dos/face dessiné, seulement left/right (12/12/7 frames idle/walk/attack) ; bakée par bake_spritesheets.py.
    starfire: {
        // Contenu réel de idle_left ≈ 61px de haut contre 22px de
        // référence, même méthode de calibrage que les autres personnages.
        scale: CHAR_SCALE * (22 / 50),
        // bodySize/bodyOffset : mesurés sur la bbox non transparente de idle_<face> (méthode de Jake).
        bodySize: { w: 18, h: 56 },
        bodyOffset: {
            left: { x: 47, y: 14 },
            right: { x: 47, y: 14 },
            // down/up : jamais lus (voir Player.renderDir()), copie de
            // right uniquement pour satisfaire le type Record complet.
            down: { x: 47, y: 14 },
            up: { x: 47, y: 14 },
        },
        frameSize: {
            left: { w: 112, h: 72 },
            right: { w: 112, h: 72 },
        },
        frameRate: { idle: 6, walk: 12, attack: 22 },
    },
    // Cyborg : pas de dos/face dessiné, seulement left/right (10/14/10 frames idle/walk/attack) ; bakée par bake_spritesheets.py.
    cyborg: {
        // Contenu réel de idle_left ≈ 67px de haut contre 22px de
        // référence, même méthode de calibrage que les autres personnages.
        scale: CHAR_SCALE * (22 / 49),
        // bodySize/bodyOffset : mesurés sur la bbox non transparente de idle_<face> (méthode de Jake).
        bodySize: { w: 25, h: 58 },
        bodyOffset: {
            left: { x: 30, y: 14 },
            right: { x: 35, y: 14 },
            // down/up : jamais lus (voir Player.renderDir()), copie de
            // left/right uniquement pour satisfaire le type Record complet.
            down: { x: 28, y: 9 },
            up: { x: 28, y: 9 },
        },
        frameSize: {
            left: { w: 89, h: 76 },
            right: { w: 91, h: 76 },
        },
        frameRate: { idle: 6, walk: 14, attack: 22 },
    },
    // Frieren : pas de dos/face dessiné, seulement left/right (6/1/17 frames idle/walk/attack) ; bakée par bake_spritesheets.py.
    frieren: {
        scale: CHAR_SCALE * (22 / 53),
        // bodySize/bodyOffset : mesurés sur la bbox non transparente de idle_<face> (méthode de Jake).
        bodySize: { w: 20, h: 58 },
        bodyOffset: {
            left: { x: 144, y: 39 },
            right: { x: 130, y: 39 },
            // down/up : jamais lus (voir Player.renderDir()), copie de
            // left/right uniquement pour satisfaire le type Record complet.
            down: { x: 125, y: 39 },
            up: { x: 125, y: 39 },
        },
        frameSize: {
            left: { w: 295, h: 102 },
            right: { w: 297, h: 102 },
        },
        frameRate: { idle: 6, walk: 12, attack: 47 },
    },
    // Jinx : pas de dos/face dessiné, seulement left/right (16/10/12 frames idle/walk/attack) ; bakée par bake_spritesheets.py.
    jinx: {
        // Contenu réel de idle_left ≈ 60px de haut contre 22px de
        // référence, même méthode de calibrage que les autres personnages.
        scale: CHAR_SCALE * (22 / 44),
        // bodySize/bodyOffset : mesurés sur la bbox non transparente de idle_<face> (méthode de Jake).
        bodySize: { w: 18, h: 50 },
        bodyOffset: {
            left: { x: 37, y: 6 },
            right: { x: 21, y: 9 },
            // down/up : jamais lus (voir Player.renderDir()), copie de
            // right uniquement pour satisfaire le type Record complet.
            down: { x: 21, y: 6 },
            up: { x: 21, y: 6 },
        },
        // 76×63 : +16 px du côté où sort la boule.
        frameSize: {
            left: { w: 76, h: 63 },
            right: { w: 76, h: 63 },
        },
        frameRate: { idle: 6, walk: 14, attack: 54 },
    },
    // Cloud : pas de dos/face dessiné, seulement left/right ; bakée par bake_spritesheets.py.
    cloud: {
        scale: CHAR_SCALE * (22 / 53),
        bodySize: { w: 20, h: 53 },
        bodyOffset: {
            left: { x: 150, y: 72 },
            right: { x: 163, y: 72 },
            down: { x: 155, y: 72 },
            up: { x: 155, y: 72 },
        },
        frameSize: {
            left: { w: 333, h: 177 },
            right: { w: 335, h: 177 },
        },
        frameRate: { idle: 6, walk: 10, attack: 20 },
        feetInset: 43,
    },
    // Tifa : pas de dos/face dessiné, seulement left/right (4/1/12 frames idle/walk/attack) ; bakée par bake_spritesheets.py.
    tifa: {
        scale: CHAR_SCALE * (22 / 49),
        bodySize: { w: 18, h: 50 },
        bodyOffset: {
            left: { x: 53, y: 43 },
            right: { x: 53, y: 43 },
            down: { x: 40, y: 39 },
            up: { x: 40, y: 39 },
        },
        frameSize: {
            left: { w: 124, h: 126 },
            right: { w: 122, h: 126 },
        },
        frameRate: { idle: 6, walk: 10, attack: 32 },
        feetInset: 26,
    },
    // Rigby : pas de dos/face dessiné, seulement left/right (1/4/2 frames idle/walk/attack) ; bakée par bake_spritesheets.py.
    rigby: {
        scale: CHAR_SCALE * (22 / 31),
        // bodySize/bodyOffset : mesurés sur la bbox non transparente de idle_<face> (méthode de Jake).
        bodySize: { w: 15, h: 28 },
        bodyOffset: {
            left: { x: 18, y: 11 },
            right: { x: 25, y: 11 },
            // down/up : jamais lus (voir Player.renderDir()), copie de
            // left/right uniquement pour satisfaire le type Record complet.
            down: { x: 18, y: 11 },
            up: { x: 18, y: 11 },
        },
        frameSize: {
            left: { w: 59, h: 40 },
            right: { w: 59, h: 40 },
        },
        frameRate: { idle: 6, walk: 12, attack: 5 },
    },
    // Darwin : pas de dos/face dessiné, seulement left/right (4/7/4 frames idle/walk/attack) ; bakée par bake_spritesheets.py.
    darwin: {
        scale: CHAR_SCALE * (22 / 101),
        // bodySize/bodyOffset : mesurés sur la bbox non transparente de idle_<face> (méthode de Jake).
        bodySize: { w: 44, h: 84 },
        bodyOffset: {
            left: { x: 57, y: 40 },
            right: { x: 50, y: 40 },
            down: { x: 34, y: 40 },
            up: { x: 34, y: 40 },
        },
        frameSize: {
            left: { w: 151, h: 130 },
            right: { w: 151, h: 130 },
        },
        frameRate: { idle: 6, walk: 18, attack: 12 },
        feetInset: 6,
        smooth: true,
    },
    // Anais : pas de dos/face dessiné, seulement left/right (4/5/7 frames idle/walk/attack) ; bakée par bake_spritesheets.py.
    anais: {
        scale: CHAR_SCALE * (22 / 110),
        // bodySize/bodyOffset : mesurés sur la bbox non transparente de idle_<face> (méthode de Jake).
        bodySize: { w: 44, h: 100 },
        bodyOffset: {
            left: { x: 130, y: 67 },
            right: { x: 154, y: 67 },
            down: { x: 132, y: 49 },
            up: { x: 132, y: 49 },
        },
        frameSize: {
            left: { w: 329, h: 166 },
            right: { w: 329, h: 166 },
        },
        frameRate: { idle: 6, walk: 12, attack: 18 },
        smooth: true,
    },
    // Bob (SpongeBob) : pas de dos/face dessiné, seulement left/right (4/8/6 frames idle/walk/attack) ; bakée par bake_spritesheets.py.
    bob: {
        scale: CHAR_SCALE * (22 / 40),
        // bodySize/bodyOffset : mesurés sur la bbox non transparente de idle_<face> (méthode de Jake).
        bodySize: { w: 20, h: 39 },
        bodyOffset: {
            left: { x: 139, y: 11 },
            right: { x: 145, y: 11 },
            down: { x: 139, y: 11 },
            up: { x: 139, y: 11 },
        },
        frameSize: {
            left: { w: 304, h: 53 },
            right: { w: 304, h: 53 },
        },
        frameRate: { idle: 6, walk: 12, attack: 22 },
    },
    // Gon (Hunter x Hunter) : pas de dos/face dessiné, seulement left/right (4/8/8 frames idle/walk/attack) ; bakée par bake_spritesheets.py.
    gon: {
        scale: CHAR_SCALE * (22 / 35),
        // bodySize/bodyOffset : mesurés sur la bbox non transparente de idle_<face> (méthode de Jake).
        bodySize: { w: 17, h: 38 },
        bodyOffset: {
            left: { x: 22, y: 10 },
            right: { x: 19, y: 10 },
            down: { x: 19, y: 8 },
            up: { x: 19, y: 8 },
        },
        frameSize: {
            left: { w: 60, h: 49 },
            right: { w: 60, h: 49 },
        },
        // attack : 8 frames, cadence assez rapide (20) pour un coup de
        // poing chargé façon shonen -- doit claquer, pas traîner.
        frameRate: { idle: 6, walk: 12, attack: 20 },
    },
    // Goku (Dragon Ball) : pas de dos/face dessiné, seulement left/right ; bakée par bake_spritesheets.py.
    goku: {
        scale: CHAR_SCALE * (22 / 39),
        // bodySize/bodyOffset : mesurés sur la bbox non transparente de idle_<face> (méthode de Jake).
        bodySize: { w: 18, h: 41 },
        bodyOffset: {
            left: { x: 55, y: 15 },
            right: { x: 55, y: 15 },
            down: { x: 48, y: 12 },
            up: { x: 48, y: 12 },
        },
        frameSize: {
            left: { w: 126, h: 57 },
            right: { w: 126, h: 57 },
        },
        frameRate: { idle: 6, walk: 12, attack: 22 },
    },
    // Naruto : pas de dos/face dessiné, seulement left/right ; bakée par bake_spritesheets.py.
    naruto: {
        scale: CHAR_SCALE * (22 / 42),
        // bodySize/bodyOffset : mesurés sur la bbox non transparente de idle_<face> (méthode de Jake).
        bodySize: { w: 18, h: 44 },
        bodyOffset: {
            left: { x: 34, y: 9 },
            right: { x: 42, y: 9 },
            down: { x: 34, y: 6 },
            up: { x: 34, y: 6 },
        },
        frameSize: {
            left: { w: 93, h: 57 },
            right: { w: 93, h: 57 },
        },
        // attack : 13 frames, cadence rapide pour un dash-attaque.
        frameRate: { idle: 6, walk: 12, attack: 27 },
        feetInset: 3,
    },
    // Yugi (Yu-Gi-Oh) : pas de dos/face dessiné, seulement left/right (4/8/9 frames idle/walk/attack) ; bakée par bake_spritesheets.py.
    yugi: {
        scale: CHAR_SCALE * (22 / 37),
        // bodySize/bodyOffset : mesurés sur la bbox non transparente de idle_<face> (méthode de Jake).
        bodySize: { w: 17, h: 45 },
        bodyOffset: {
            left: { x: 36, y: 26 },
            right: { x: 34, y: 26 },
            down: { x: 36, y: 21 },
            up: { x: 36, y: 21 },
        },
        frameSize: {
            left: { w: 92, h: 73 },
            right: { w: 92, h: 73 },
        },
        // attack : 9 frames, cadence assez rapide (18) pour une invocation
        // qui reste vive.
        frameRate: { idle: 6, walk: 12, attack: 20 },
    },
    // Natsu (Fairy Tail) : pas de dos/face dessiné, seulement left/right ; bakée par bake_spritesheets.py.
    natsu: {
        scale: CHAR_SCALE * (22 / 43),
        // bodySize/bodyOffset : mesurés sur la bbox non transparente de idle_<face> (méthode de Jake).
        bodySize: { w: 18, h: 44 },
        bodyOffset: {
            left: { x: 77, y: 9 },
            right: { x: 72, y: 9 },
            down: { x: 72, y: 6 },
            up: { x: 72, y: 6 },
        },
        frameSize: {
            left: { w: 168, h: 57 },
            right: { w: 168, h: 57 },
        },
        // attack : 11 frames, cadence rapide pour un coup de poing enflammé.
        frameRate: { idle: 6, walk: 12, attack: 26 },
        feetInset: 2,
    },
    // Happy (Fairy Tail, chat volant) : pas de dos/face dessiné, seulement left/right ; bakée par bake_spritesheets.py.
    happy: {
        scale: CHAR_SCALE * (22 / 37),
        // bodySize/bodyOffset : mesurés sur la bbox non transparente de idle_<face> (méthode de Jake).
        bodySize: { w: 14, h: 38 },
        bodyOffset: {
            left: { x: 23, y: 18 },
            right: { x: 37, y: 18 },
            down: { x: 22, y: 18 },
            up: { x: 22, y: 18 },
        },
        frameSize: {
            left: { w: 76, h: 55 },
            right: { w: 77, h: 55 },
        },
        frameRate: { idle: 6, walk: 12, attack: 16 },
    },
    // Juvia (Fairy Tail) : pas de dos/face dessiné, seulement left/right ; bakée par bake_spritesheets.py.
    juvia: {
        scale: CHAR_SCALE * (22 / 42),
        // bodySize/bodyOffset : mesurés sur la bbox non transparente de idle_<face> (méthode de Jake).
        bodySize: { w: 18, h: 49 },
        bodyOffset: {
            left: { x: 42, y: 9 },
            right: { x: 42, y: 9 },
            down: { x: 42, y: 9 },
            up: { x: 42, y: 9 },
        },
        frameSize: {
            left: { w: 103, h: 58 },
            right: { w: 104, h: 58 },
        },
        frameRate: { idle: 6, walk: 12, attack: 34 },
        feetInset: 1,
    },
    // Gray (Fairy Tail) : pas de dos/face dessiné, seulement left/right ; bakée par bake_spritesheets.py.
    gray: {
        scale: CHAR_SCALE * (22 / 43),
        // bodySize/bodyOffset : mesurés sur la bbox non transparente de idle_<face> (méthode de Jake).
        bodySize: { w: 19, h: 46 },
        bodyOffset: {
            left: { x: 69, y: 28 },
            right: { x: 64, y: 28 },
            down: { x: 64, y: 28 },
            up: { x: 64, y: 28 },
        },
        frameSize: {
            left: { w: 152, h: 77 },
            right: { w: 152, h: 77 },
        },
        frameRate: { idle: 6, walk: 12, attack: 8 },
        // idle ne touche pas tout à fait le bas du canevas partagé (1px de
        // marge) -- même mécanisme que Juvia/Lucy.
        feetInset: 1,
    },
    // Mirajane (Fairy Tail, forme démoniaque) : pas de dos/face dessiné, seulement left/right ; bakée par bake_spritesheets.py.
    mirajane: {
        scale: CHAR_SCALE * (22 / 42),
        // bodySize/bodyOffset : mesurés sur la bbox non transparente de idle_<face> (méthode de Jake).
        bodySize: { w: 19, h: 50 },
        bodyOffset: {
            left: { x: 59, y: 15 },
            right: { x: 63, y: 15 },
            down: { x: 60, y: 8 },
            up: { x: 60, y: 8 },
        },
        frameSize: {
            left: { w: 140, h: 65 },
            right: { w: 140, h: 65 },
        },
        // attack : 5 frames (le projectile est dessiné SUR la frame 4).
        frameRate: { idle: 2, walk: 12, attack: 12 },
        // idle ne touche pas tout à fait le bas du canevas partagé (1px de
        // marge, suggéré par le bake) -- même mécanisme que Juvia.
        feetInset: 1,
    },
    lucy: {
        scale: CHAR_SCALE * (22 / 42),
        // bodySize/bodyOffset : mesurés sur la bbox non transparente de idle_<face> (méthode de Jake).
        bodySize: { w: 19, h: 46 },
        bodyOffset: {
            left: { x: 106, y: 19 },
            right: { x: 107, y: 19 },
            down: { x: 106, y: 16 },
            up: { x: 106, y: 16 },
        },
        frameSize: {
            left: { w: 231, h: 69 },
            right: { w: 231, h: 70 },
        },
        // attack : 4 frames (base + éclaboussure sur chaque frame).
        frameRate: { idle: 6, walk: 12, attack: 9 },
        feetInset: 2,
    },
    // Gajeel (Fairy Tail, Dragon Slayer de fer) : pas de dos/face dessiné, seulement left/right ; bakée par bake_spritesheets.py.
    gajeel: {
        scale: CHAR_SCALE * (22 / 42),
        // bodySize/bodyOffset : mesurés sur la bbox non transparente de idle_<face> (méthode de Jake).
        bodySize: { w: 20, h: 48 },
        bodyOffset: {
            left: { x: 82, y: 8 },
            right: { x: 78, y: 8 },
            down: { x: 78, y: 8 },
            up: { x: 78, y: 8 },
        },
        frameSize: {
            left: { w: 182, h: 57 },
            right: { w: 182, h: 57 },
        },
        frameRate: { idle: 6, walk: 12, attack: 17 },
        feetInset: 2,
    },
    // Erza (Fairy Tail) : pas de dos/face dessiné, seulement left/right ; bakée par bake_spritesheets.py.
    erza: {
        scale: CHAR_SCALE * (22 / 43),
        bodySize: { w: 20, h: 46 },
        bodyOffset: {
            left: { x: 52, y: 16 },
            right: { x: 52, y: 16 },
            down: { x: 52, y: 16 },
            up: { x: 52, y: 16 },
        },
        frameSize: {
            left: { w: 123, h: 63 },
            right: { w: 122, h: 63 },
        },
        // idle ralenti (6 -> 3) suite au retour utilisateur, jugé trop
        // rapide pour seulement 4 frames.
        frameRate: { idle: 3, walk: 12, attack: 18 },
    },
    // Wendy (Fairy Tail, Dragon Slayer du ciel) : pas de dos/face dessiné, seulement left/right ; bakée par bake_spritesheets.py.
    wendy: {
        scale: CHAR_SCALE * (22 / 40),
        // bodySize/bodyOffset : mesurés sur la bbox non transparente de idle_<face> (méthode de Jake).
        bodySize: { w: 13, h: 43 },
        bodyOffset: {
            left: { x: 72, y: 8 },
            right: { x: 72, y: 8 },
            down: { x: 72, y: 8 },
            up: { x: 72, y: 8 },
        },
        frameSize: {
            left: { w: 158, h: 50 },
            right: { w: 157, h: 50 },
        },
        frameRate: { idle: 3, walk: 12, attack: 18 },
    },
    // Zoro (One Piece, Santoryu) : pas de dos/face dessiné, seulement left/right ; bakée par bake_spritesheets.py.
    zoro: {
        scale: CHAR_SCALE * (22 / 44),
        // bodySize/bodyOffset : mesurés sur la bbox non transparente de idle_<face> (méthode de Jake).
        bodySize: { w: 16, h: 46 },
        bodyOffset: {
            left: { x: 42, y: 58 },
            right: { x: 30, y: 58 },
            down: { x: 29, y: 58 },
            up: { x: 29, y: 58 },
        },
        frameSize: {
            left: { w: 88, h: 107 },
            right: { w: 88, h: 107 },
        },
        frameRate: { idle: 6, walk: 12, attack: 24 },
        // idle ne touche pas tout à fait le bas du canevas partagé (1px de
        // marge, suggéré par le bake --shadow-anchor).
        feetInset: 1,
    },
    // Killua (Hunter x Hunter, Nen électrique) : pas de dos/face dessiné, seulement left/right ; bakée par bake_spritesheets.py.
    killua: {
        scale: CHAR_SCALE * (22 / 36),
        // bodySize/bodyOffset : mesurés sur la bbox non transparente de idle_<face> (méthode de Jake).
        bodySize: { w: 14, h: 41 },
        bodyOffset: {
            left: { x: 18, y: 22 },
            right: { x: 18, y: 22 },
            down: { x: 18, y: 22 },
            up: { x: 18, y: 22 },
        },
        frameSize: {
            left: { w: 51, h: 66 },
            right: { w: 51, h: 66 },
        },
        frameRate: { idle: 5, walk: 12, attack: 30 },
        // idle ne touche pas tout à fait le bas du canevas partagé (1px de
        // marge, suggéré par le bake) -- même mécanisme que Juvia/Lucy/Gray.
        feetInset: 1,
    },
    // Yusuke (YuYu Hakusho, "Rei Gun") : pas de dos/face dessiné, seulement left/right ; bakée par bake_spritesheets.py.
    yusuke: {
        scale: CHAR_SCALE * (22 / 40),
        // bodySize/bodyOffset : mesurés sur la bbox non transparente de idle_<face> (méthode de Jake).
        bodySize: { w: 19, h: 41 },
        bodyOffset: {
            left: { x: 106, y: 20 },
            right: { x: 106, y: 20 },
            down: { x: 106, y: 20 },
            up: { x: 106, y: 20 },
        },
        frameSize: {
            left: { w: 231, h: 64 },
            right: { w: 231, h: 64 },
        },
        frameRate: { idle: 6, walk: 12, attack: 16 },
    },
    // Sasuke (Naruto, Chidori) : pas de dos/face dessiné, seulement left/right ; bakée par bake_spritesheets.py.
    sasuke: {
        scale: CHAR_SCALE * (22 / 40),
        // bodySize/bodyOffset : mesurés sur la bbox non transparente de idle_<face> (méthode de Jake).
        bodySize: { w: 15, h: 48 },
        bodyOffset: {
            left: { x: 67, y: 41 },
            right: { x: 66, y: 41 },
            down: { x: 67, y: 41 },
            up: { x: 67, y: 41 },
        },
        frameSize: {
            left: { w: 148, h: 92 },
            right: { w: 147, h: 92 },
        },
        frameRate: { idle: 6, walk: 12, attack: 14 },
    },
    // Vegeta (Dragon Ball, Super Saiyan, "Big Bang Attack") : pas de dos/face dessiné, seulement left/right ; bakée par bake_spritesheets.py.
    vegeta: {
        scale: CHAR_SCALE * (22 / 36),
        // bodySize/bodyOffset : mesurés sur la bbox non transparente de idle_<face> (méthode de Jake).
        bodySize: { w: 18, h: 42 },
        bodyOffset: {
            left: { x: 69, y: 32 },
            right: { x: 64, y: 32 },
            down: { x: 63, y: 32 },
            up: { x: 63, y: 32 },
        },
        frameSize: {
            left: { w: 151, h: 77 },
            right: { w: 151, h: 77 },
        },
        frameRate: { idle: 6, walk: 12, attack: 20 },
    },
};
