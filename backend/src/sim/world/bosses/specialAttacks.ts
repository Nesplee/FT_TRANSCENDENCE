// ─────────────────────────────────────────────────────────────────────────────
// sim/world/bosses/specialAttacks.ts
// Rôle : les attaques spéciales des boss, des zones de danger au sol (flammes du
// Dragon, tornades de l'Ange). Le client dessine, le serveur décide des dégâts.
// ─────────────────────────────────────────────────────────────────────────────
import type { World } from '../World';
import type { Enemy } from '../../entities/enemies/types';
import { rectsOverlap } from '../../physics/shapes';
import { SPECIAL_ATTACK_SPEC } from '../constants';
import type { SpecialAttack } from '../types';
import { hurtPlayer } from '../players/playerLifecycle';

/** Un boss pose une zone de danger (demandée par son IA via AiContext) ; elle vit `lifeMs` puis expire. */
export function addSpecialAttack(world: World, kind: SpecialAttack['kind'], owner: Enemy, x: number, y: number): void {
	const spec = SPECIAL_ATTACK_SPEC[kind];
	const id = `${owner.id}-${kind}-${world.specialAttackSequence++}`;
	world.specialAttacks.set(id, { id, ownerId: owner.id, kind, x, y, width: spec.width, height: spec.height, expiresAt: world.now + spec.lifeMs });
	// Les tornades sont annoncées une par une (voir Angel.spawnOneTornado) ; les flammes par rafale de 3 (voir updateDragon).
	if (kind === 'tornado')
		world.storeEvent({ type: 'boss_fire', enemyId: owner.id, patches: [{ x, y, angleDeg: 0 }] });
}

/** Les attaques spéciales des boss blessent un joueur qui les touche (invincibilité comprise), puis expirent. */
export function resolveBossesSpecial(world: World): void {
	for (const specialAttack of Array.from(world.specialAttacks.values())) {
		if (world.now >= specialAttack.expiresAt) {
			world.specialAttacks.delete(specialAttack.id);
			continue;
		}
		for (const player of world.players.values()) {
			if (player.alive && rectsOverlap(player.body, specialAttack))
				hurtPlayer(world, player, specialAttack.x, specialAttack.y);
		}
	}
}

/** Un boss est mort : ses flammes / tornades disparaissent avec lui. */
export function removeSpecialAttacksOf(world: World, ownerId: string): void {
	for (const specialAttack of Array.from(world.specialAttacks.values())) {
		if (specialAttack.ownerId === ownerId)
			world.specialAttacks.delete(specialAttack.id);
	}
}
