// ─────────────────────────────────────────────────────────────────────────────
// sim/story/level.ts
// Rôle : StoryLevel, les règles d'une salle du mode histoire, côté serveur.
// Elle tient l'état des objets de la salle (portes, interrupteurs, leviers,
// coffres, vases, montures, princesse) et répond à World et à game/.
// Le détail de chaque objet est dans interactive/, enemies/ et npcs/ ;
// la configuration des salles (LEVELS) est dans constants.ts.
// Le niveau est construit depuis les objets Tiled (calques Interactive, EnemySpawn, PlayerSpawn),
// avec les mêmes règles que les scènes client. Le client suit les états par 'object_state'.
// ─────────────────────────────────────────────────────────────────────────────
import type { MapObject } from '../world/types';
import type { World } from '../world/World';
import type { SimPlayer } from '../entities/players/player';
import { isBoss } from '../entities/enemies/enemy';
import type { Enemy } from '../entities/enemies/types';
import { rectsOverlap, type Rect } from '../physics/shapes';
import { TRANSITION_PADDING } from './constants';
import type { ChestState, CutsceneState, DoorState, LevelConfig, LeverState, MountState, MountZone, SwitchState, VaseState } from './types';
import { centeredRect } from './utils/utilsMap';
import { openBossDoors, reopenKeyDoors, setDoorOpenOrClose, setupDoors, tryOpenKeyDoor } from './interactive/doors';
import { isSwitchPressed, setupSwitches } from './interactive/switches';
import { pullLever, setupLevers } from './interactive/levers';
import { openChest, revealChest, setupChests } from './interactive/chests';
import { breakVases, setupVases } from './interactive/vases';
import { setupBoxes } from './interactive/boxSpawns';
import { dismountPlayer, mountPlayer, onMountPlayerDead, setupMounts } from './interactive/mounts';
import { sortEnemySpawns, spawnEnemyFromTiled } from './enemies/enemySpawns';
import { spawnPrincess, spawnVillagers, startCutscene } from './npcs/npcSpawns';

export class StoryLevel {
	readonly playerSpawn: { x: number; y: number };
	// État des objets de la salle : lu et modifié seulement ici (le client le suit par 'object_state').
	private readonly switches: SwitchState[];
	private readonly doors: Map<string, DoorState>;
	private readonly levers: LeverState[];
	private readonly chests: ChestState[];
	private readonly vases:  VaseState[];
	// Donjon 10 : nombre de steelix encore en vie (le coffre de la clé apparaît quand il tombe à 0).
	private remainingSteelix = 0;
	private bossDefeated = false;
	// Ennemis qui attendent qu'un interrupteur les fasse apparaître, par nom d'objet.
	private pendingEnemies: Map<string, MapObject>;
	// Donjons 5 / 12 : le dialogue de la princesse a été lancé (une seule fois par visite).
	private startedCutscene: CutsceneState | null = null;
	// Donjon 7 : les Lapras, et les zones (rectangle ou polygone) où l'on peut monter / descendre.
	readonly mounts: Map<string, MountState>;
	private readonly mountZones: MountZone[];

	constructor(
		private world: World,
		private readonly config: LevelConfig,
		// Drapeaux de progression de la party (ex. 'dungeon10Cleared').
		private flags: ReadonlySet<string>,
		// La party a-t-elle une clé ? (la porte à clé du donjon 9 en consomme une)
		private partyHasKey: () => boolean,
	) {
		const map = world.map;
		const spawnPoint = (map.objects.PlayerSpawn ?? [])[0];
		this.playerSpawn = spawnPoint
			? { x: spawnPoint.x, y: spawnPoint.y }
			: { x: world.grid.worldWidth / 2, y: world.grid.worldHeight / 2 };

		const interactiveObjects = map.objects.Interactive ?? [];
		const enemySpawnObjects  = map.objects.EnemySpawn ?? [];
		// Salle du coffre doré déjà nettoyée lors d'une visite précédente (clé déjà ramassée).
		const alreadyCleared = config.goldChest ? this.flags.has(config.goldChest.clearedFlag) : false;

		// L'ordre de ces étapes compte (les interrupteurs ont besoin des portes, les coffres des interrupteurs).
		this.doors = setupDoors(world, config, interactiveObjects);
		reopenKeyDoors(world, config, this.doors, this.flags);
		const { switches, hiddenChestNames } = setupSwitches(config, interactiveObjects, enemySpawnObjects, this.doors);
		this.switches = switches;
		this.levers = setupLevers(config, interactiveObjects);
		this.chests = setupChests(world, config, interactiveObjects, hiddenChestNames, alreadyCleared);
		this.vases  = setupVases(world, config, interactiveObjects);
		setupBoxes(world, config.scene);

		// Spawn PNJ : princesse (donjons 5, 12) et villageois (village).
		if (config.princess)
			spawnPrincess(world);
		if (config.villagers)
			spawnVillagers(world);

		// Spawn Mounts
		const mountSetup = config.mounts ? setupMounts(world, config.scene, interactiveObjects) : { mounts: new Map(), zones: [] };
		this.mounts = mountSetup.mounts;
		this.mountZones = mountSetup.zones;

		// Spawn Enemies
		const { spawnNow, pending } = sortEnemySpawns(enemySpawnObjects, alreadyCleared);
		this.pendingEnemies = pending;
		for (const mapObject of spawnNow)
			this.spawnAndCountEnemy(mapObject);
	}

	/** Fait apparaître un ennemi et compte les steelix (voir onEnemyDead). */
	private spawnAndCountEnemy(mapObject: MapObject): void {
		if (spawnEnemyFromTiled(this.world, this.config, mapObject) === 'steelix')
			this.remainingSteelix++;
	}

	// ── Appelé par World (à chaque pas et sur les événements) ──────────────────

	/** Appelée à chaque pas : met à jour les interrupteurs et déclenche leurs effets. */
	resolveSwitches(): void {
		for (const switchState of this.switches) {
			const pressed = isSwitchPressed(this.world, switchState);

			//1) Switch à pression continue
			if (pressed !== switchState.pressed) {
				switchState.pressed = pressed;
				this.world.storeEvent({ type: 'object_state', id: switchState.id, value: pressed });
				if (switchState.doorTarget)
					setDoorOpenOrClose(this.world, this.doors, switchState.doorTarget, pressed);
			}
			//2) Switch à pression unique
			if (pressed && !switchState.triggered) {
				switchState.triggered = true;
				for (const enemyName of switchState.enemiesToSpawn) {
					const spawnObject = this.pendingEnemies.get(enemyName);
					if (spawnObject) {
						this.pendingEnemies.delete(enemyName);
						this.spawnAndCountEnemy(spawnObject);
					}
				}
				for (const chestName of switchState.chestsToReveal)
					revealChest(this.world, this.config, this.chests, chestName);
			}
		}
	}

	/** Une attaque est en cours : si sa zone touche un vase, il se brise. */
	onAttack(attackZone: Rect): void {
		breakVases(this.world, this.vases, attackZone);
	}

	/** Un ennemi vient de mourir : le boss ouvre sa porte ; le dernier steelix fait apparaître le coffre de la clé. */
	onEnemyDead(enemy: Enemy): void {
		if (isBoss(enemy.kind)) {
			this.bossDefeated = true;
			openBossDoors(this.world, this.config);
			return;
		}
		if (enemy.kind !== 'steelix' || !this.config.goldChest)
			return;
		this.remainingSteelix--;
		if (this.remainingSteelix <= 0)
			revealChest(this.world, this.config, this.chests, this.config.goldChest.name);
	}

	/** Un joueur mort en selle : la monture retourne à son point de départ. */
	onMountPlayerDead(player: SimPlayer): void {
		onMountPlayerDead(this.world, this.mounts, player);
	}

	// ── Appelé par game/ (intentions des joueurs et état rejoué) ──────────────

	/**
	 * Un joueur actionne un objet (le client rapporte 'object_state' sur cet id) : monture, levier,
	 * porte à clé ou coffre. Accepté seulement si le joueur est vivant, et selon les règles de l'objet.
	 */
	interact(playerId: number, objectId: string, value: boolean): boolean {
		const player = this.world.players.get(playerId);
		if (!player?.alive)
			return false;

		// Monture : « true » = monter sur ce Lapras, « false » = en descendre.
		if (this.mounts.has(objectId))
			return value
				? mountPlayer(this.world, this.mounts, this.mountZones, player, objectId)
				: dismountPlayer(this.world, this.mounts, this.mountZones, player, objectId);
		if (!value)
			return false;

		const lever = this.levers.find(candidate => candidate.id === objectId);
		if (lever && pullLever(this.world, lever, player, this.doors))
			return true;
		if (tryOpenKeyDoor(this.world, this.config, this.doors, player, objectId, this.partyHasKey))
			return true;
		const chest = this.chests.find(candidate => candidate.id === objectId);
		return chest ? openChest(this.world, chest, player) : false;
	}

	/** Un joueur parle à la princesse (une seule fois par visite) : voir npcs/npcSpawns.ts. */
	startCutscene(playerId: number): boolean {
		if (!this.config.princess || this.startedCutscene)
			return false;
		this.startedCutscene = startCutscene(this.world, this.config.princess.cutscene, playerId);
		return this.startedCutscene !== null;
	}

	/** Un joueur peut-il passer dans la scène `destination` depuis ici ? (il est sur la porte, qui est ouverte) */
	canTransition(playerId: number, destination: string): boolean {
		const player = this.world.players.get(playerId);
		if (!player?.alive)
			return false;
		for (const [objectName, transition] of Object.entries(this.config.transitions)) {
			if (transition.to !== destination)
				continue;
			// Une porte se retrouve par son nom dans Interactive ; un autre calque (ExitSpawn) n'a qu'un point, le premier.
			const layerObjects = this.world.map.objects[transition.layer ?? 'Interactive'] ?? [];
			const mapObject = transition.layer
				? layerObjects[0]
				: layerObjects.find(candidate => candidate.name === objectName);
			if (!mapObject)
				continue;
			if (transition.requiresDoor && !this.doors.get(transition.requiresDoor)?.open)
				continue;
			if (transition.requiresBoss && !this.bossDefeated)
				continue;
			if (transition.requiresCutscene && !this.startedCutscene)
				continue;

			const objectRect = centeredRect(mapObject);
			const padding = transition.padding ?? TRANSITION_PADDING;
			const acceptZone: Rect = {
				x: objectRect.x,
				y: objectRect.y,
				width: objectRect.width + padding * 2,
				height: objectRect.height + padding * 2,
			};
			if (rectsOverlap(player.body, acceptZone))
				return true;
		}
		return false;
	}

	/** Cinématique déjà lancée (rejouée à un client qui arrive ensuite). */
	cutsceneState(): CutsceneState | null {
		return this.startedCutscene;
	}
}
