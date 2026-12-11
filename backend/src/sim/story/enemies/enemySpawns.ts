// ─────────────────────────────────────────────────────────────────────────────
// sim/story/enemies/enemySpawns.ts
// Rôle : faire apparaître les ennemis d'une salle depuis leurs points Tiled
// (calque EnemySpawn) : type, PV, vitesse, patrouille, attaques, butin de boss.
// Leur comportement, lui, est dans entities/enemies/ (voir ai.ts).
// ─────────────────────────────────────────────────────────────────────────────
import type { EnemyKind, MapObject } from '../../world/types';
import type { World } from '../../world/World';
import { isBoss } from '../../entities/enemies/enemy';
import type { AngelAttack, SpawnSpec } from '../../entities/enemies/types';
import { DEFAULT_ENEMY, ELECTRODE_WANDER_RADIUS, ENEMY_DEFAULTS, SIMULATED_KINDS } from '../constants';
import type { LevelConfig } from '../types';
import { objectId, readProperty } from '../utils/utilsMap';

/**
 * Trie les points d'apparition : ceux marqués spawnable=false attendent un interrupteur (rangés par nom d'objet),
 * les autres apparaissent tout de suite. Une salle déjà nettoyée (clé prise) n'a plus d'ennemis.
 */
export function sortEnemySpawns(enemySpawnObjects: MapObject[], alreadyCleared: boolean): { spawnNow: MapObject[]; pending: Map<string, MapObject> } {
	const spawnNow: MapObject[] = [];
	const pending = new Map<string, MapObject>();
	if (alreadyCleared)
		return { spawnNow, pending };
	for (const mapObject of enemySpawnObjects) {
		if (mapObject.x < 0 || mapObject.y < 0)
			continue;
		// 'spawnable ' avec une espace finale : c'est l'orthographe de TOUS les points d'apparition dans Tiled.
		const spawnable = readProperty<boolean>(mapObject, 'spawnable ') ?? true;
		if (spawnable)
			spawnNow.push(mapObject);
		else
			pending.set(mapObject.name, mapObject);
	}
	return { spawnNow, pending };
}

/** Fait apparaître l'ennemi décrit par un point d'apparition Tiled. Rend son type, ou null s'il n'est pas simulé. */
export function spawnEnemyFromTiled(world: World, config: LevelConfig, mapObject: MapObject): EnemyKind | null {
	const kind = (readProperty<string>(mapObject, 'type_enemy') ?? DEFAULT_ENEMY).trim().toLowerCase() as EnemyKind;
	if (!SIMULATED_KINDS.has(kind)) {
		console.warn(`[story] ${config.scene} : ennemi "${mapObject.name}" de type "${kind}" pas encore simulé, ignoré`);
		return null;
	}
	// PV et vitesse sont renseignés sur chaque point d'apparition de la carte : sans eux, la carte est fausse.
	const hp = readProperty<number>(mapObject, 'hp');
	const speed = readProperty<number>(mapObject, 'speed');
	if (hp === undefined || speed === undefined) {
		console.warn(`[story] ${config.scene} : ennemi "${mapObject.name}" sans "hp" ou "speed" dans Tiled, ignoré`);
		return null;
	}

	world.spawnEnemy(
		config.enemyId?.(mapObject) ?? objectId(config.scene, mapObject.name),
		kind,
		mapObject.x,
		mapObject.y,
		hp,
		speed,
		readSpawnSpec(kind, mapObject),
	);
	return kind;
}

/** Lit la patrouille, les attaques (Ange) et le butin (boss) d'un point d'apparition. */
function readSpawnSpec(kind: EnemyKind, mapObject: MapObject): SpawnSpec {
	const behaviour = String(readProperty<string>(mapObject, 'behaviour') ?? '');
	// Electrode : toujours en errance ; Gyarados / Gengar : `behaviour: wander` ou un axe.
	const axis = kind === 'electrode' || behaviour.includes('wander') ? 'wander'
		: behaviour.includes('horizontal') ? 'horizontal' : 'vertical';
	const range = kind === 'electrode'
		? ELECTRODE_WANDER_RADIUS
		: readProperty<number>(mapObject, 'patrol_range') ?? ENEMY_DEFAULTS.patrolRange;
	// Ange : attaques de la carte (type_attack, type_attack_2, _3), parmi celles que le jeu sait jouer.
	// (dungeon11 porte aussi un type_attack_4 = "light", que le jeu ne joue pas : il était déjà filtré.)
	const attacks = [1, 2, 3]
		.map(attackNumber => readProperty<string>(mapObject, attackNumber === 1 ? 'type_attack' : `type_attack_${attackNumber}`))
		.filter((attack): attack is AngelAttack => attack === 'dash' || attack === 'teleport' || attack === 'tornado');
	const rawDropType = readProperty<string>(mapObject, 'dropType');
	return {
		axis,
		range,
		attacks: attacks.length > 0 ? attacks : undefined,
		bossDrop: isBoss(kind)
			? { type: rawDropType === 'heart' ? 'heart' : 'coin', count: readProperty<number>(mapObject, 'numberItem') ?? ENEMY_DEFAULTS.bossDropCount }
			: undefined,
	};
}
