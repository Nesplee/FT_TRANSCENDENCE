// ─────────────────────────────────────────────────────────────────────────────
// sim/world/types.ts
// Rôle : les types de la simulation d'une salle :
//   - la forme des cartes générées (voir scripts/sim/gen-map-data.js, qui écrit les
//     fichiers de src/data/maps/ à partir des cartes Tiled du client) ;
//   - les événements émis et le format du snapshot : c'est le CONTRAT avec game/
//     (qui les diffuse) ; les noms de champs partent sur le réseau, les changer
//     casserait le client ;
//   - les options du monde, le butin au sol et les attaques spéciales de boss.
// ─────────────────────────────────────────────────────────────────────────────
import type { World } from './World';
import type { StoryLevel } from '../story/level';

// ── Cartes ───────────────────────────────────────────────────────────────────

/** Un objet posé dans Tiled : porte, interrupteur, point d'apparition... */
export interface MapObject {
	name:  string;
	type:  string;
	// Coordonnées MONDE (déjà converties depuis les pixels Tiled). (x, y) est le coin
	// haut-gauche, w / h la largeur / hauteur. Ces noms courts sont ceux des fichiers générés.
	x: number;
	y: number;
	w: number;
	h: number;
	// Propriétés personnalisées saisies dans Tiled (target, dropType, hp...).
	props: Record<string, unknown>;
	// Polygone (zone de monture du donjon 7) : points absolus, coordonnées monde.
	poly?: [number, number][];
}

export interface MapData {
	name: string;
	cols: number;
	rows: number;
	// Une chaîne par ligne, une lettre par tuile : '1' = mur, '0' = libre.
	collision: string[];
	// Donjon 7 : '1' = tuile d'EAU. À pied l'eau est un mur, monté sur un Lapras c'est la TERRE qui en est un.
	water?: string[];
	// Objets de la carte, rangés par nom de calque Tiled ("Interactive", "EnemySpawn"...).
	objects: Record<string, MapObject[]>;
}

// ── Événements et snapshot (contrat avec game/) ──────────────────────────────

export type EnemyKind = 'woodman' | 'bat' | 'arbok' | 'machamp' | 'steelix' | 'gyarados' | 'electrode' | 'gengar' | 'dragon' | 'angel';
export type DropType  = 'coin' | 'heart' | 'key';

export type SimEvent =
	| { type: 'spawn';          id: string; idx: number; kind: EnemyKind; x: number; y: number; hp: number; maxHp: number; speed: number }
	// Un coup a touché un ennemi. `dealt` = PV réellement retirés (0 si déjà à 0).
	| { type: 'enemy_hit';      enemyId: string; attackerId: number; kind: EnemyKind; maxHp: number; fromX: number; fromY: number; hp: number; dealt: number }
	| { type: 'enemy_dead';     enemyId: string; attackerId: number | null; kind: EnemyKind; x: number; y: number; fromX: number; fromY: number; dropType: 'coin' | 'heart' | null; dropId: string; dropX: number; dropY: number }
	| { type: 'drop_collected'; dropId: string; collectorId: number; dropType: DropType }
	| { type: 'player_hurt';    playerId: number; hp: number; fromX: number; fromY: number }
	| { type: 'player_healed';  playerId: number; hp: number }
	| { type: 'player_dead';    playerId: number }
	// Position refusée : le client doit se replacer ici.
	| { type: 'player_correct'; playerId: number; x: number; y: number }
	// Un objet interactif change d'état (interrupteur, levier, coffre).
	// `id` : convention de nommage de story/constants.ts (LEVELS) et story/interactive/.
	| { type: 'object_state';   id: string; value: boolean }
	// Electrode : il vient de repérer un joueur (le "!" rouge s'affiche chez tous avant l'explosion).
	| { type: 'enemy_alert';    enemyId: string }
	// Boss : zones de danger au sol (flammes, tornades). Le client dessine, le serveur décide des dégâts.
	| { type: 'boss_fire';      enemyId: string; patches: { x: number; y: number; angleDeg: number }[] }
	// La porte à clé `doorId` (voir objectIdOf) vient de consommer la clé de la party.
	| { type: 'key_used';       doorId: string }
	// Donjon 7 : un joueur monte sur un Lapras / en descend. (px, py) joueur, (lx, ly) Lapras ; `teleport` faux = mort en selle.
	| { type: 'mount';          playerId: number; laprasId: string; mounted: boolean; px: number; py: number; lx: number; ly: number; teleport: boolean }
	// Dialogue de la princesse (donjons 5 et 12) : accepté par le serveur, joué chez TOUS les clients.
	| { type: 'cutscene';       id: string; fromX: number; fromY: number };

// Snapshot compact diffusé à chaque tick. Les ennemis sont désignés par leur
// index de session (annoncé dans l'événement 'spawn'), pas par leur id texte.
// Les lettres seules sont voulues : ce message part 50 fois par seconde, il doit rester court.
export interface WorldSnapshot {
	tick: number;
	// Fréquence de la simulation (pas par seconde) : le client en déduit l'horloge du serveur (tick x 1000 / hz).
	hz: number;
	// (Pas de joueurs : leurs positions passent par 'player_moved', leurs PV par 'player_hurt' / 'player_healed'.)
	// i = index de l'ennemi, a = son animation, f = 1 si le sprite est retourné horizontalement (flipX).
	enemies: { i: number; x: number; y: number; a: string; f: 0 | 1 }[];
	// PNJ qui errent (villageois, princesse) : w = 1 s'il marche, f = sa direction. Absent s'il n'y en a pas.
	npcs?: { id: string; x: number; y: number; w: 0 | 1; f: 'front' | 'back' | 'left' | 'right' }[];
}

// ── Options du monde, butin, attaques spéciales ──────────────────────────────

export interface WorldOptions {
	map:       MapData;
	// Crée l'état propre au niveau (portes, interrupteurs, ennemis...) une fois le monde prêt.
	level:     (world: World) => StoryLevel;
	// Probabilités de butin par mort d'ennemi (voir game/constants.ts DROP_RATES).
	dropRates: { heart: number; coin: number };
}

/** Un butin posé au sol, en attente d'être ramassé. */
export interface Drop {
	id: string;
	x: number;
	y: number;
	type: DropType;
}

// Attaque spéciale de boss, une zone au sol (flamme du Dragon, tornade de l'Ange) : blesse tout joueur qui la touche, puis disparaît.
export interface SpecialAttack {
	id: string;
	ownerId: string;
	kind: 'fire' | 'tornado';
	x: number;
	y: number;
	width: number;
	height: number;
	expiresAt: number;
}
