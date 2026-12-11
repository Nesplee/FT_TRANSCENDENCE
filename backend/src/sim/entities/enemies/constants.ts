// ─────────────────────────────────────────────────────────────────────────────
// sim/entities/enemies/constants.ts
// Rôle : tous les réglages des ennemis du mode histoire, côté serveur.
//   - ENEMY_DEFINITIONS : les caractéristiques des 10 espèces ;
//   - les réglages de l'IA, regroupés par espèce (durées en ms, distances en px).
// ─────────────────────────────────────────────────────────────────────────────
import type { EnemyKind } from '../../world/types';
import type { EnemyStats } from './types';

// ── Caractéristiques des espèces ─────────────────────────────────────────────

// Taille du corps = corps source × échelle du sprite (ex. woodman 16×20 × 1.8), ↔ client `body` × `scale`.
// Steelix et Dragon ont un corps volontairement plus petit que leur sprite.
export const ENEMY_DEFINITIONS: Record<EnemyKind, EnemyStats> = {
	woodman:   { width: 16 * 1.8,  height: 20 * 1.8,  knockback: 200, stunMs: 200, category: 1, wakeDistance: 120, contactDamage: true,  hitboxOffsetY: 5.4 },
	bat:       { width: 18 * 1.4,  height: 14 * 1.4,  knockback: 200, stunMs: 200, category: 2, wakeDistance: 120, contactDamage: true,  hitboxOffsetY: 0 },
	arbok:     { width: 18 * 1.8,  height: 19 * 1.8,  knockback: 200, stunMs: 200, category: 2, wakeDistance: 120, contactDamage: true,  hitboxOffsetY: 4.5 },
	machamp:   { width: 20 * 2,    height: 22 * 2,    knockback: 200, stunMs: 200, category: 4, wakeDistance: 130, contactDamage: true,  hitboxOffsetY: 6 },
	steelix:   { width: 22 * 2.9,  height: 30 * 2.9,  knockback: 200, stunMs: 200, category: 5, wakeDistance: 170, contactDamage: true,  hitboxOffsetY: 30.45 },
	gyarados:  { width: 22 * 1.8,  height: 20 * 1.8,  knockback: 200, stunMs: 200, category: 3, wakeDistance: 130, contactDamage: true,  hitboxOffsetY: 5.4 },
	electrode: { width: 18 * 1.8,  height: 20 * 1.8,  knockback: 200, stunMs: 200, category: 3, wakeDistance: 110, contactDamage: false, hitboxOffsetY: 5.4 },
	gengar:    { width: 18 * 1.9,  height: 18 * 1.9,  knockback: 200, stunMs: 200, category: 4, wakeDistance: 100, contactDamage: true,  hitboxOffsetY: 5.7 },
	dragon:    { width: 60,        height: 70,        knockback: 200, stunMs: 200, category: 6, wakeDistance: 380, contactDamage: true,  hitboxOffsetY: 9 },
	angel:     { width: 32 * 1.3,  height: 42 * 1.3,  knockback: 200, stunMs: 200, category: 6, wakeDistance: 600, contactDamage: true,  hitboxOffsetY: 7.15 },
};

// ── Tous les ennemis ─────────────────────────────────────────────────────────

// En patrouille ou en errance, un ennemi va moins vite qu'en poursuite : part de sa vitesse de marche.
export const PATROL_SPEED_RATIO = 0.55;
export const WANDER_SPEED_RATIO = 0.5;

// ── Machamp / Steelix ────────────────────────────────────────────────────────

export const MACHAMP_DASH_INTERVAL = 1500;    // ms entre deux dashs
export const MACHAMP_DASH_MS       = 350;     // durée d'un dash
export const MACHAMP_DASH_SPEED    = 260;     // px/s

// Dash de Steelix : tous les STEELIX_DASH_INTERVAL ms, à ± STEELIX_DASH_VARIANCE / 2 près.
export const STEELIX_DASH_INTERVAL  = 3000;
export const STEELIX_DASH_VARIANCE  = 3000;
export const STEELIX_DASH_MS        = 380;
export const STEELIX_DASH_SPEED     = 320;    // px/s
export const STEELIX_ARMOR_FIRST    = 1000;   // ms avant la première armure, une fois en poursuite
export const STEELIX_ARMOR_INTERVAL = 8000;   // ms entre deux armures
export const STEELIX_ARMOR_MS       = 4000;   // durée de l'armure (invulnérable)

// ── Electrode ────────────────────────────────────────────────────────────────

export const ELECTRODE_EXPLOSION_RADIUS = 80;  // px
export const ELECTRODE_ALERT_MS         = 700; // immobile avant d'exploser
// Errance : nouveau cap toutes les ELECTRODE_WANDER_MIN_MS à (MIN + VARIANCE) ms.
export const ELECTRODE_WANDER_MIN_MS      = 800;
export const ELECTRODE_WANDER_VARIANCE_MS = 1200;

// ── Gengar / Ange : disparition et réapparition ──────────────────────────────

export const FADE_MS         = 400;    // durée du fondu de sortie, puis d'entrée (↔ client FADE_MS, Gengar.ts et Angel.ts)
export const HIDDEN_PAUSE_MS = 250;    // pause totalement invisible entre les deux fondus
// Distance de réapparition derrière le joueur : assez loin pour que le corps en fondu ne le touche pas.
export const TELEPORT_OFFSET  = 44;
// Marge après le fondu d'entrée où le monstre reste inoffensif : couvre la latence de l'annonce.
export const APPEAR_MARGIN_MS = 150;
export const GENGAR_STRIKE_RADIUS = 28;   // px
// Gengar poursuit sans pouvoir re-disparaître, le temps qu'on se retourne pour le frapper.
export const GENGAR_CHASE_GRACE_MS = 1800;
export const ANGEL_STRIKE_RADIUS = 30;    // px

// ── Boss ─────────────────────────────────────────────────────────────────────

// Invulnérabilité d'un boss entre deux coups, ms.
export const BOSS_INVULNERABLE_MS = { dragon: 550, angel: 800 } as const;
export const BOSS_DASH_MS    = 420;
export const BOSS_DASH_SPEED = 340;   // px/s

// Dragon : dash tous les DRAGON_DASH_INTERVAL ms à ± DRAGON_DASH_VARIANCE / 2 près, flammes à intervalle fixe.
export const DRAGON_FIRST_DASH_MS = 5000;
export const DRAGON_FIRST_FIRE_MS = 4000;
export const DRAGON_DASH_INTERVAL = 7000;
export const DRAGON_DASH_VARIANCE = 4000;
export const DRAGON_FIRE_INTERVAL = 7500;
export const DRAGON_FIRE_PATCHES  = 3;     // flammes par salve
export const DRAGON_FIRE_OFFSET   = 28;    // écart entre deux flammes, px

// Ange : une attaque tous les ANGEL_ATTACK_INTERVAL ms à ± ANGEL_ATTACK_VARIANCE / 2 près.
export const ANGEL_FIRST_ATTACK_MS = 2500;
export const ANGEL_ATTACK_INTERVAL = 2500;
export const ANGEL_ATTACK_VARIANCE = 2500;
export const TORNADO_COUNT  = 10;     // tornades par attaque
export const TORNADO_RADIUS = 300;    // rayon autour de l'Ange, px
export const TORNADO_GAP_MS = 250;    // ms entre deux tornades

// ── Drapeaux annoncés aux clients ────────────────────────────────────────────

// Champ de l'ennemi → suffixe de l'id 'object_state' (`<id ennemi>-<suffixe>`) suivi par les clients.
export const ANNOUNCED_FLAGS = { flashEffectOn: 'flash', vanishEffectOn: 'vanish' } as const;
