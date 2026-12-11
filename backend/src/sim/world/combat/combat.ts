// ─────────────────────────────────────────────────────────────────────────────
// sim/world/combat/combat.ts
// Rôle : le combat. Le joueur lance un coup (commandAttack), le monde teste à
// chaque pas si la zone du coup touche un ennemi (resolveAttacks, hitEnemy),
// et si un ennemi touche un joueur (resolveContacts).
// ─────────────────────────────────────────────────────────────────────────────
import type { World } from '../World';
import type { SimPlayer } from '../../entities/players/player';
import { enemyStats, isInvulnerable, isVanished, knockBack } from '../../entities/enemies/enemy';
import type { Enemy } from '../../entities/enemies/types';
import { boundingRect, rectsTouch, rotatedRectOverlaps, type RotatedRect } from '../../physics/shapes';
import { STORY_COMBAT, ZONE_REACH_CUT, ZONE_SLACK, ZONE_WIDTH_RATIO } from '../constants';
import { enemyHitbox, killEnemy } from '../enemies/enemyLifecycle';
import { hurtPlayer } from '../players/playerLifecycle';

/** Le joueur lance un coup. Ignoré si le précédent n'est pas fini. */
export function commandAttack(world: World, id: number, dirX: number, dirY: number): void {
	const player = world.players.get(id);
	if (!player || !player.alive || world.now < player.attackUntil)
		return;
	// La direction est ramenée à une longueur de 1 ; une direction invalide ou nulle devient « vers le bas ».
	const length = Math.hypot(dirX, dirY);
	if (!Number.isFinite(length) || length === 0) {
		dirX = 0;
		dirY = 1;
	} else {
		dirX /= length;
		dirY /= length;
	}
	player.attackDirX = dirX;
	player.attackDirY = dirY;
	player.attackUntil = world.now + STORY_COMBAT.attackMs;
	player.dontHitTwice.clear();
}

/** Pour chaque joueur en train de frapper : sa zone d'attaque touche-t-elle un ennemi (ou un vase) ? */
export function resolveAttacks(world: World): void {
	for (const player of world.players.values()) {
		if (!player.alive || world.now >= player.attackUntil)
			continue;
		const zoneSide = STORY_COMBAT.zoneSize * ZONE_SLACK;
		const distanceToZoneCenter = STORY_COMBAT.zoneOffset - ZONE_REACH_CUT / 2;    // centre du rectangle, devant le joueur
		const attackZone: RotatedRect = {
			x: player.body.x + player.attackDirX * distanceToZoneCenter,
			y: player.body.y + player.attackDirY * distanceToZoneCenter,
			dirX: player.attackDirX,
			dirY: player.attackDirY,
			halfLength: (zoneSide - ZONE_REACH_CUT) / 2,
			halfWidth: (zoneSide * ZONE_WIDTH_RATIO) / 2,
		};
		world.level.onAttack(boundingRect(attackZone));
		for (const enemy of Array.from(world.enemies.values())) {
			// Un même coup ne touche chaque ennemi qu'une seule fois.
			if (player.dontHitTwice.has(enemy.id) || !rotatedRectOverlaps(attackZone, enemyHitbox(enemy)))
				continue;
			player.dontHitTwice.add(enemy.id);
			hitEnemy(world, enemy, player);
		}
	}
}

// PV retirés par un coup d'épée.
const DAMAGE_PER_HIT = 1;

/** Un coup touche un ennemi : il perd DAMAGE_PER_HIT PV, puis recule (s'il survit) ou meurt. */
function hitEnemy(world: World, enemy: Enemy, attacker: SimPlayer): void {
	// le coup est simplement sans effet (ni PV, ni recul, ni score)
	if (isInvulnerable(enemy, world.now))
		return;
	enemy.lastHitAt = world.now;
	// Dégâts comptés pour le score : jamais plus que les PV qui lui restaient.
	const damageDealt = Math.min(DAMAGE_PER_HIT, enemy.hp);
	enemy.hp -= DAMAGE_PER_HIT;
	const fromX = attacker.body.x;
	const fromY = attacker.body.y;

	const survives = enemy.hp > 0;
	if (survives)
		knockBack(enemy, fromX, fromY, world.now);
	// Annoncé dans les deux cas (game/ y compte le score) ; un ennemi achevé est annoncé à 0 PV.
	world.storeEvent({ type: 'enemy_hit', enemyId: enemy.id, attackerId: attacker.id, kind: enemy.kind, maxHp: enemy.maxHp, fromX, fromY, hp: Math.max(0, enemy.hp), dealt: damageDealt });
	if (!survives)
		killEnemy(world, enemy, attacker);
}

// Marge de contact (px) : le client bloque le joueur 2-5 px avant l'ennemi vu par le serveur, à 1,5 px le contact ne blessait jamais.
const CONTACT_MARGIN = 5;

/** Un ennemi qui touche un joueur lui retire un demi-cœur (sauf l'Electrode, qui blesse par son explosion). */
export function resolveContacts(world: World): void {
	for (const player of world.players.values()) {
		if (!player.alive || world.now < player.invincibleUntil)
			continue;
		for (const enemy of world.enemies.values()) {
			if (!enemyStats(enemy.kind).contactDamage || !rectsTouch(player.body, enemyHitbox(enemy), CONTACT_MARGIN))
				continue;
			// Disparu, caché ou en fondu d'arrivée (Gengar, Ange) : invisible, il ne blesse pas, seule la frappe de fin le fait.
			if (isVanished(enemy))
				continue;
			hurtPlayer(world, player, enemy.body.x, enemy.body.y);
			break;
		}
	}
}
