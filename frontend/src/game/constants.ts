// Shared visual scale for all characters (player, NPCs, enemies).
// Change this one value to resize every sprite at once.
export const CHAR_SCALE = 1.8;   // ↔ serveur CHAR_SCALE (sim/world/constants.ts), corps des villageois

export const DEBUG = false;

// Portée d'interaction d'un levier / coffre : une zone de 2× sa taille. ↔ serveur INTERACT_SCALE (sim/story/constants.ts).
export const INTERACT_SCALE = 2;

// Vitesse par défaut de la princesse (px source Tiled). ↔ serveur PRINCESS_DEFAULTS.speed (sim/story/constants.ts).
export const PRINCESS_DEFAULTS = { speed: 40 };
