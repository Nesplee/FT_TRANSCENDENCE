// ─────────────────────────────────────────────────────────────────────────────
// sim/world/snapshot/snapshot.ts
// Rôle : la photo compacte du monde, envoyée aux clients à chaque pas
// (format : WorldSnapshot dans world/types.ts).
// ─────────────────────────────────────────────────────────────────────────────
import type { World } from '../World';
import { TICK_HZ } from '../constants';
import type { WorldSnapshot } from '../types';

/** Photo du monde : ennemis (par index) et PNJ. Positions arrondies au dixième de pixel. */
export function snapshot(world: World): WorldSnapshot {
	// Les positions sont arrondies au dixième de pixel pour raccourcir le message.
	const roundToTenth = (value: number) => Math.round(value * 10) / 10;

	const enemies = Array.from(world.enemies.values()).map(enemy => ({
		i: enemy.index, x: roundToTenth(enemy.body.x), y: roundToTenth(enemy.body.y), a: enemy.anim, f: (enemy.flipX ? 1 : 0) as 0 | 1,
	}));
	const npcs = Array.from(world.npcs.values()).map(npc => ({
		id: npc.id, x: roundToTenth(npc.body.x), y: roundToTenth(npc.body.y), w: (npc.walking ? 1 : 0) as 0 | 1, f: npc.facing,
	}));

	return {
		tick: world.tick,
		hz: TICK_HZ,
		enemies,
		// Le champ npcs est absent (et non vide) quand la salle n'a aucun PNJ.
		...(world.npcs.size > 0 ? { npcs } : {}),
	};
}
