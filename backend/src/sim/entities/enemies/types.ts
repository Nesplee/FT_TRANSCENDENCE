// ─────────────────────────────────────────────────────────────────────────────
// sim/entities/enemies/types.ts
// Rôle : les types des ennemis du mode histoire, côté serveur.
//   - EnemyStats : caractéristiques fixes d'une espèce ;
//   - SpawnSpec : réglages lus sur la carte ; EnemyState, Enemy : état d'un ennemi vivant ;
//   - Target, AiContext : ce que l'IA reçoit du monde à chaque pas.
// ─────────────────────────────────────────────────────────────────────────────
import type { Body } from '../../physics/body';
import type { EnemyKind, SimEvent } from '../../world/types';

// ── Caractéristiques d'une espèce ────────────────────────────────────────────

/** Caractéristiques fixes d'une espèce d'ennemi (voir ENEMY_DEFINITIONS). */
export interface EnemyStats {
	width:         number;                 // largeur du corps, px
	height:        number;                 // hauteur du corps, px
	knockback:     number;                 // vitesse de recul quand il est frappé, px/s
	stunMs:        number;                 // durée d'étourdissement après un coup, ms
	category:      1 | 2 | 3 | 4 | 5 | 6;  // catégorie de score (voir api/stats/score.ts)
	wakeDistance:  number;                 // distance à laquelle il repère un joueur, px
	// false : le corps ne blesse pas au contact (l'Electrode blesse par son explosion).
	contactDamage: boolean;
	// Décalage vertical du centre de la hitbox affichée par le client, px (voir enemyHitbox, world/enemies/enemyLifecycle.ts).
	hitboxOffsetY: number;
}

// ── État d'un ennemi ─────────────────────────────────────────────────────────

/** Les attaques que l'Ange sait jouer (propriétés type_attack* de son point d'apparition). */
export type AngelAttack = 'dash' | 'teleport' | 'tornado';

/** Butin en anneau lâché par un boss à sa mort. */
export interface BossDrop {
	type:  'coin' | 'heart';
	count: number;
}

/** Réglages lus sur le point d'apparition de l'ennemi (propriétés Tiled) : patrouille, attaques, butin. */
export interface SpawnSpec {
	axis:      'horizontal' | 'vertical' | 'wander';
	range:     number;       // demi-course de la patrouille, ou rayon d'errance, px
	attacks?:  AngelAttack[]; // Ange seulement
	// Boss : propriétés dropType / numberItem de son point d'apparition.
	bossDrop?: BossDrop;
}

/**
 * Les états possibles d'un ennemi (un seul à la fois) :
 *   sleeping (woodman), patrol (va-et-vient ou errance), chase (poursuite), dashing (fonce en ligne droite),
 *   alert (Electrode immobile avant d'exploser), vanishing → hidden → appearing (Gengar, Ange), tornado (Ange).
 */
export type EnemyState = 'sleeping' | 'patrol' | 'chase' | 'dashing' | 'alert' | 'vanishing' | 'hidden' | 'appearing' | 'tornado';

/** Un ennemi vivant dans la simulation. Les instants (…At, …Until) sont en temps simulé, ms. */
export interface Enemy {
	id:             string;
	index:          number;         // numéro court de l'ennemi dans la session (utilisé dans les snapshots)
	kind:           EnemyKind;
	body:           Body;
	hp:             number;
	maxHp:          number;
	speed:          number;         // vitesse de marche, px/s
	stunnedUntil:   number;         // étourdi (IA en pause) jusqu'à cet instant
	anim:           string;         // nom de l'animation jouée par le client
	flipX:          boolean;        // sprite retourné horizontalement
	state:          EnemyState;
	// Sur un axe : bornes min / max du va-et-vient, direction 1 = vers max. En errance, max est le RAYON.
	patrol?:        { axis: 'horizontal' | 'vertical' | 'wander'; min: number; max: number; direction: 1 | -1 };
	spawn:          { x: number; y: number };
	// Machamp, Steelix, Dragon : temps restant avant le prochain dash (ms) et fin du dash en cours.
	dashTimer:      number;
	dashEndsAt:     number;
	// Steelix : temps restant avant la prochaine armure (ms) et fin de l'armure en cours (0 = inactive).
	armorTimer:     number;
	armoredUntil:   number;
	// Electrode : prochain changement de cap, et fin de l'alerte avant l'explosion.
	nextMoveAt:     number;
	alertUntil:     number;
	// Gengar / Ange : fin de la phase vanishing / hidden / appearing en cours.
	phaseEndsAt:    number;
	// Point de réapparition : la frappe est centrée DESSUS (pas sur le corps, qui peut être décalé d'un mur).
	strikePoint:    { x: number; y: number };
	chaseGraceMs:   number;         // Gengar : ne peut pas re-disparaître juste après avoir réapparu
	vanishEffectOn: boolean;        // fondu de disparition (object_state `<id>-vanish`)
	flashEffectOn:  boolean;        // Ange invincible pendant ses tornades (object_state `<id>-flash`)
	awake:          boolean;        // boss : immobile tant qu'aucun joueur ne s'est approché
	lastHitAt:      number;         // boss : dernier coup reçu (fenêtre d'invulnérabilité)
	attackTimer:    number;         // Ange : temps restant avant la prochaine attaque, ms
	fireTimer:      number;         // Dragon : temps restant avant les prochaines flammes, ms
	attacks:        AngelAttack[];  // Ange : attaques qu'il peut tirer au sort (vide pour les autres)
	tornadoesLeft:  number;         // Ange : tornades restant à lancer
	nextTornadoAt:  number;
	tornadoEndsAt:  number;
	bossDrop?:      BossDrop;
}

// ── Contexte de l'IA ─────────────────────────────────────────────────────────

/** Une cible à poursuivre : la position d'un joueur vivant. */
export interface Target {
	x: number;
	y: number;
}

/** Ce dont l'IA a besoin du monde, sans dépendre de World (qui dépend de ces fichiers). */
export interface AiContext {
	targets: Target[];       // positions des joueurs vivants
	now:     number;         // temps simulé, ms
	deltaMs: number;         // durée d'un pas(temps écoulé), ms
	emit:    (event: SimEvent) => void;
	// Frappe de zone (réapparition de Gengar / de l'Ange) : blesse les joueurs dans le rayon.
	strikeArea: (x: number, y: number, radius: number) => void;
	// Où réapparaître : le joueur le plus proche, avec la direction dans laquelle il regarde.
	findAmbushTarget: (from: { x: number; y: number }) => { x: number; y: number; facingX: number; facingY: number } | undefined;
	// Pose l'ennemi à une position (la décale hors d'un mur si besoin).
	placeEnemy: (enemy: Enemy, x: number, y: number) => void;
	// Zone de danger au sol, avec durée de vie (flamme, tornade).
	addSpecialAttack: (kind: 'fire' | 'tornado', owner: Enemy, x: number, y: number) => void;
}
