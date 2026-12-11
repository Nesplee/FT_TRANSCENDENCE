// ─────────────────────────────────────────────────────────────────────────────
// sim/world/World.ts
// Rôle : le monde simulé d'UNE salle, côté serveur ; c'est lui qui fait autorité.
// Il valide ce que les clients déclarent (positions, coups, caisses), fait avancer
// ennemis et PNJ à chaque step(), et produit des SimEvent que game/ diffuse.
// Il ne connaît ni le réseau ni la base. Convention : dx / dy = ÉCART sur l'axe X / Y.
//
// La classe garde l'ÉTAT et l'API publique ; la logique de chaque sujet est dans
// les fichiers voisins (players/, combat/, enemies/, loot/, bosses/, boxes/,
// snapshot/), des fonctions qui prennent `world`. Voir World.md.
// ─────────────────────────────────────────────────────────────────────────────
import { DT_MS } from './constants';
import type { Drop, EnemyKind, MapData, SimEvent, SpecialAttack, WorldOptions, WorldSnapshot } from './types';
import { CollisionGrid } from '../physics/grid';
import type { Rect } from '../physics/shapes';
import { stepNpc, newNpc, type NpcOptions, type SimNpc } from '../entities/npcs/npc';
import { newPlayer, type SimPlayer } from '../entities/players/player';
import type { Enemy, SpawnSpec } from '../entities/enemies/types';
import type { StoryLevel } from '../story/level';
import { commandMove, refillPlayerBudgets, removePlayer, respawnPlayer } from './players/playerLifecycle';
import { commandAttack, resolveAttacks, resolveContacts } from './combat/combat';
import { moveEnemies, spawnEnemy } from './enemies/enemyLifecycle';
import { collectDrops } from './loot/loot';
import { resolveBossesSpecial } from './bosses/specialAttacks';
import { boxAt, commandBox, refillBoxBudgets, setBox } from './boxes/boxMovement';
import { snapshot } from './snapshot/snapshot';

export class World {
	readonly map: MapData;
	readonly grid: CollisionGrid;
	// Règles de la salle (portes, interrupteurs...)
	readonly level: StoryLevel;
	// Caisses poussables (histoire) : leur position vient des clients (relais validé), le serveur
	// s'en sert pour les interrupteurs.
	readonly boxes = new Map<string, Rect>();

	// Temps simulé (ms) et nombre de pas déjà joués.
	now  = 0;
	tick = 0;
	readonly players = new Map<number, SimPlayer>();
	readonly enemies = new Map<string, Enemy>();
	readonly drops   = new Map<string, Drop>();
	readonly specialAttacks = new Map<string, SpecialAttack>();
	readonly npcs    = new Map<string, SimNpc>();

	// Budget de déplacement restant de chaque caisse, px (voir boxes/boxMovement.ts).
	readonly boxBudget = new Map<string, number>();
	// Compteur qui rend unique l'id de chaque zone de danger (voir bosses/specialAttacks.ts).
	specialAttackSequence = 0;
	// Index de session du prochain ennemi annoncé (voir enemies/enemyLifecycle.ts).
	nextEnemyIndex = 1;
	// Probabilités de butin par mort d'ennemi (voir loot/loot.ts).
	readonly dropRates: WorldOptions['dropRates'];

	// Événements produits depuis le dernier step(), pas encore remis à game/.
	private pendingEvents: SimEvent[] = [];

	constructor(options: WorldOptions) {
		this.map       = options.map;
		this.grid      = CollisionGrid.fromMap(options.map);
		this.dropRates = options.dropRates;
		// En dernier : le niveau a besoin d'un monde déjà prêt (grille, spawnEnemy...) pour se construire.
		this.level = options.level(this);
	}

	/** Point d'apparition par défaut d'un joueur. */
	get playerSpawn(): { x: number; y: number } {
		return this.level.playerSpawn;
	}

	/** Enregistre un événement : il sera rendu par le prochain step(). */
	storeEvent(event: SimEvent): void {
		this.pendingEvents.push(event);
	}

	// ── Joueurs ───────────────────────────────────────────────────────────────

	/** Ajoute un joueur au point d'apparition de la salle (pas encore « arrivé » : voir playerArrived). */
	addPlayer(id: number, hp: number, maxHp: number): SimPlayer {
		const spawn = this.playerSpawn;
		const player = newPlayer(id, spawn.x, spawn.y, hp, maxHp);
		this.players.set(id, player);
		return player;
	}

	/** Départ définitif (départ volontaire, ou fin du sursis de reconnexion) : appelé par game/. */
	removePlayer(id: number): void {
		removePlayer(this, id);
	}

	/** Le client a changé de scène : sa prochaine position (porte d'arrivée) est acceptée telle quelle, une seule fois par monde. */
	playerArrived(id: number): void {
		const player = this.players.get(id);
		if (!player || player.arrived)
			return;
		player.arrived = true;
		player.trustNextMove = true;
	}

	/** Positions des joueurs vivants, et la direction où ils regardent : ce sont les cibles des ennemis. */
	alivePositions(): { x: number; y: number; dir: string }[] {
		return Array.from(this.players.values())
			.filter(player => player.alive)
			.map(player => ({ x: player.body.x, y: player.body.y, dir: player.dir }));
	}

	/** Réapparition (après le délai de 30 s, ou au Restart) : PV pleins. */
	respawnPlayer(id: number, x: number, y: number): void {
		respawnPlayer(this, id, x, y);
	}

	// ── Commandes des clients (validées dans les fichiers de world/) ──────────

	/** Le client déclare sa position : acceptée si elle respecte le budget et ne traverse aucun mur, sinon 'player_correct'. */
	commandMove(id: number, x: number, y: number, dir: string, anim: string): boolean {
		return commandMove(this, id, x, y, dir, anim);
	}

	/** Le joueur lance un coup. Ignoré si le précédent n'est pas fini. */
	commandAttack(id: number, dirX: number, dirY: number): void {
		commandAttack(this, id, dirX, dirY);
	}

	/** Un joueur déplace une caisse (son client la pousse) : refusé si trop loin, trop vite, dans un mur ou inconnue. */
	commandBox(playerId: number, id: string, x: number, y: number): boolean {
		return commandBox(this, playerId, id, x, y);
	}

	// ── Entités ───────────────────────────────────────────────────────────────

	/** Fait apparaître un ennemi et annonce son 'spawn'. */
	spawnEnemy(id: string, kind: EnemyKind, x: number, y: number, hp: number, speed: number, spawnSpec: SpawnSpec): Enemy {
		return spawnEnemy(this, id, kind, x, y, hp, speed, spawnSpec);
	}

	/** Un PNJ qui erre (voir entities/npcs/npc.ts). Il collisionne avec les murs de la carte sauf `collides: false`. */
	addNpc(id: string, kind: SimNpc['kind'], x: number, y: number, options: NpcOptions): SimNpc {
		const npc = newNpc(id, kind, x, y, options);
		this.npcs.set(id, npc);
		return npc;
	}

	/** Pose une caisse à une position, sans contrôle (départ du niveau). */
	setBox(id: string, x: number, y: number, width: number, height: number): void {
		setBox(this, id, x, y, width, height);
	}

	/** Position connue d'une caisse. */
	boxAt(id: string): Rect | undefined {
		return boxAt(this, id);
	}

	// ── Boucle ────────────────────────────────────────────────────────────────

	/**
	 * Avance d'UN pas (DT_MS) et rend les événements produits.
	 * L'ordre des étapes compte : on déplace d'abord, on résout ensuite.
	 */
	step(): SimEvent[] {
		this.now += DT_MS; // avance le temps
		this.tick++; // compte le pas
		refillBoxBudgets(this);
		refillPlayerBudgets(this);

		this.level.resolveSwitches();
		for (const npc of this.npcs.values())
			stepNpc(npc, this.grid, DT_MS);
		moveEnemies(this);          // les ennemis bougent
		resolveAttacks(this);       // les coups d'épée touchent ?
		resolveContacts(this);      // un ennemi te touche ?
		resolveBossesSpecial(this);
		collectDrops(this);         // quelqu'un ramasse une pièce ?

		const producedEvents = this.pendingEvents;
		this.pendingEvents = [];
		return producedEvents;
	}

	/** Photo compacte du monde, envoyée aux clients à chaque pas (format : voir WorldSnapshot dans types.ts). */
	snapshot(): WorldSnapshot {
		return snapshot(this);
	}
}
