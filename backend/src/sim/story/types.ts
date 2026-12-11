// ─────────────────────────────────────────────────────────────────────────────
// sim/story/types.ts
// Rôle : les types du mode histoire.
//   1. la configuration d'une salle (LevelConfig, Transition), remplie dans constants.ts (LEVELS) ;
//   2. l'état de chaque objet de la salle (interrupteur, porte, levier, coffre, vase, monture),
//      tenu par StoryLevel (level.ts) et modifié par les fichiers de interactive/.
// ─────────────────────────────────────────────────────────────────────────────
import type { MapObject } from '../world/types';
import type { Rect } from '../physics/shapes';

// ── Configuration d'une salle ────────────────────────────────────────────────

/** Une sortie de la salle : vers quelle scène elle mène, et à quelles conditions on peut la franchir. */
interface Transition {
	to: string;
	requiresDoor?: string;
	requiresBoss?: boolean;
	// Donjons 5 et 12 : la sortie n'est franchissable qu'une fois le dialogue de la princesse lancé.
	requiresCutscene?: boolean;
	// Calque de l'objet (défaut : Interactive) et marge autour de lui (défaut TRANSITION_PADDING).
	layer?: string;
	padding?: number;
}

export interface LevelConfig {
	scene: string;
	// Donjon 1 : ses interrupteurs portent le nom Tiled ; ailleurs, l'id est « <scène>-switch-<numéro> » (voir indexedId).
	switchId?: (mapObject: MapObject) => string;
	// Id réseau d'un ennemi (le donjon 10 le tire de `name_enemy`, les autres du nom de l'objet).
	enemyId?: (mapObject: MapObject) => string;
	// Coffre de la clé : n'existe qu'une fois tous les ennemis morts. `clearedFlag` : drapeau de la party posé
	// quand on a ramassé la clé, une salle déjà nettoyée n'a plus d'ennemis, son coffre est déjà là (ouvert).
	goldChest?: { name: string; clearedFlag: string };
	// Portes (objets Interactive) qui sont des murs en permanence, et celles qui le restent jusqu'à la mort du boss.
	solidDoors?: string[];
	bossDoors?: string[];
	// Donjons 5 et 12 : une princesse (calque NpcSpawn, type_npc = princess) et l'id de sa cinématique.
	princess?: { cutscene: string };
	// Village : les PNJ du calque NpcSpawn errent côté serveur.
	villagers?: boolean;
	// Donjon 7 : des Lapras (calque MountSpawn) que les joueurs chevauchent pour naviguer sur l'eau.
	mounts?: boolean;
	// objet de transition (door, door_switch) → scène atteinte
	transitions: Record<string, Transition>;
}

// ── État des objets d'une salle ──────────────────────────────────────────────

export interface SwitchState {
	id: string;
	rect: Rect;
	pressed: boolean;          // un joueur ou une caisse est dessus EN CE MOMENT
	triggered: boolean;        // il a déjà été enfoncé au moins une fois (ses effets uniques sont partis)
	doorTarget?: string;       // porte qu'il tient ouverte tant qu'il est enfoncé
	enemiesToSpawn: string[];  // ennemis qu'il fait apparaître la première fois
	chestsToReveal: string[];  // coffres qu'il fait apparaître la première fois
}

export interface DoorState {
	name: string;
	rect: Rect;
	kind: 'door_switch' | 'barred_door' | 'door_key';
	open: boolean;
}

export interface LeverState {
	id: string;
	mapObject: MapObject;
	target: string;            // nom (ou début du nom) des portes à barreaux qu'il ouvre
	activated: boolean;
}

export interface ChestState {
	id: string;
	name: string;
	mapObject: MapObject;
	rect: Rect;
	dropType: 'coin' | 'heart' | 'key';
	count: number;             // nombre de butins qu'il lâche
	opened: boolean;
	present: boolean;          // false : il n'est pas encore apparu dans la salle
}

export interface VaseState {
	id: string;
	mapObject: MapObject;
	rect: Rect;
	dropType: 'coin' | 'heart';
	count: number;
	broken: boolean;
}

/** Un Lapras. `rider` : userId du joueur qui le chevauche, ou null. Ce format est lu par game/handlers/world.ts. */
export interface MountState {
	id: string;
	spawn: { x: number; y: number };
	x: number;
	y: number;
	rider: number | null;
}

/** Zone où l'on peut monter sur un Lapras ou en descendre : un rectangle, ou un polygone. */
export interface MountZone {
	rect?: Rect;
	polygon?: [number, number][];
}

/** Dialogue de la princesse lancé : son id, et la position du joueur qui l'a lancé. */
export interface CutsceneState {
	id: string;
	fromX: number;
	fromY: number;
}
