// ─────────────────────────────────────────────────────────────────────────────
// sim/world/constants.ts
// Rôle : toutes les constantes de la simulation d'une salle, en un seul endroit :
// cadence et tuiles, combat du joueur, tolérances de validation, caisses, butin,
// attaques spéciales des boss.
//
// Aucune horloge murale : le temps simulé n'avance que par pas de DT_MS (voir
// World.step), donc deux exécutions avec la même graine et les mêmes commandes
// donnent exactement le même résultat.
// ─────────────────────────────────────────────────────────────────────────────

// ── Cadence et tuiles ────────────────────────────────────────────────────────

// Nombre de pas de simulation par seconde.
export const TICK_HZ = 50;
// Durée d'un pas, en millisecondes (20 ms) puis en secondes (0,02 s).
export const DT_MS      = 1000 / TICK_HZ;
export const DT_SECONDS = 1 / TICK_HZ;

// ↔ client MAP_W, MAP_H, COLS, ROWS, SRC_TILE (maps/mapUtils.ts) : écran 800×600 pour 30×20 tuiles de 16 px source.
export const MAP_W    = 800;
export const MAP_H    = 600;
export const COLS     = 30;
export const ROWS     = 20;
export const SRC_TILE = 16;
// Taille d'une tuile en pixels MONDE, la même pour toutes les cartes (non carrée).
export const TILE_WIDTH  = MAP_W / COLS;
export const TILE_HEIGHT = MAP_H / ROWS;

// ↔ client CHAR_SCALE (constants.ts) : échelle d'affichage des PNJ.
export const CHAR_SCALE = 1.8;

// Marge ajoutée quand un corps est calé contre un mur, pour qu'il ne reste pas
// "collé" dans la tuile à cause des arrondis flottants.
export const EPSILON = 0.001;

// ── Combat du joueur ─────────────────────────────────────────────────────────

// Coup du joueur : côté de la zone (px), distance devant le joueur (px), durée d'un coup (ms).
// ↔ client STORY_COMBAT, ZONE_SLACK, ZONE_WIDTH_RATIO, ZONE_REACH_CUT (debug.ts, dessin du mode debug).
export const STORY_COMBAT = { zoneSize: 25, zoneOffset: 29, attackMs: 400 };
// Zone d'attaque serveur : un peu plus large que celle du client (latence) ; rectangle 80 % de large, bord éloigné reculé de 3 px.
export const ZONE_SLACK       = 1.25;
export const ZONE_WIDTH_RATIO = 0.8;
export const ZONE_REACH_CUT   = 3;
// Direction regardée par un joueur → vecteur unitaire correspondant (y augmente vers le bas).
export const FACING_VECTORS: Record<string, { x: number; y: number }> = {
	left:  { x: -1, y: 0 },
	right: { x: 1, y: 0 },
	up:    { x: 0, y: -1 },
	down:  { x: 0, y: 1 },
};

// ── Joueur : budget + invincibilité ─────────────────────────────────────────────
// Budget de déplacement : un « porte-monnaie » de pixels (voir refillPlayerBudgets).
export const MOVE_REFILL_PX_S = 200;   // remplit 200px/s (4px/20ms)
export const MOVE_MAX_PX      = 75;    // plafond du budget: 75px
// ↔ client (FLASH_REPEAT 7 + 1) × FLASH_MS 80 × 2 (entities/players/Player.ts, flashInvincible).
export const INVINCIBLE_MS    = 1280;

// ── Caisses : le client pousse, le serveur borne (budget qui se remplit à 2x la marche) ──

export const BOX_REFILL_PX_S  = 300;   // remplit 300px/s (6px/20ms), 2x la marche
export const BOX_MAX_PX       = 130;   // plafond du budget: 130px
export const BOX_PUSH_REACH   = 110;   // le joueur doit être à moins de 110px de la caisse

// ── Butin ────────────────────────────────────────────────────────────────────

// Côté (px) de la zone de ramassage d'un butin.
export const DROP_SIZE = 16;
// Rayon de l'anneau de butin que lâche un boss, px.
export const BOSS_LOOT_RING_RADIUS = 40;

// ── Attaques spéciales des boss ──────────────────────────────────────────────

// Corps (px source × échelle) et durées de vie.
// ↔ client FIRE_SCALE, FIRE_LIFE_MS (bosses/Dragon.ts) ; TORNADO_SCALE, TORNADO_LIFE_MS (bosses/Angel.ts).
export const SPECIAL_ATTACK_SPEC = {
	fire:    { width: 12 * 2.5, height: 12 * 2.5, lifeMs: 20_000 },
	tornado: { width: 16 * 2.2, height: 20 * 2.2, lifeMs: 18_000 },
};
