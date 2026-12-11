// ─────────────────────────────────────────────────────────────────────────────
// game/sim/session.ts
// Rôle : relier la simulation (sim/) aux parties : crée le World d'une salle,
// fait tourner l'horloge à 50 pas/s et diffuse les SimEvent aux joueurs.
// ─────────────────────────────────────────────────────────────────────────────
import { createStoryWorld } from '../../sim/story';
import { DMG_POOL, KILL_BONUS } from '../../api/stats/score';
import { DT_MS } from '../../sim/world/constants';
import { enemyStats } from '../../sim/entities/enemies/enemy';
import { PLAYER_MAX_HP } from '../../sim/entities/players/player';
import type { SimEvent } from '../../sim/world/types';
import type { World } from '../../sim/world/World';
import { DROP_RATES, SCORE_CAP_MULT } from '../constants';
import { markPlayerDead } from '../party/death';
import { creditLoot, getOrInitStats, markLootWorthless, runTotals } from '../party/stats';
import { parties } from '../state';
import type { Party } from '../types';
import type { Server } from 'socket.io';

/**
 * La simulation en cours d'une party : le monde de la salle et le nom de la scène.
 */
export interface SimSession {
	world: World;
	scene: string;
}

/**
 * construire la salle, placer les joueurs, tout ranger dans party.sim et lance le temps.
 */
export function createStorySession(party: Party, scene: string): SimSession {
	// 1. Construire la salle (murs, ennemis), encore sans joueurs.
	const world = createStoryWorld(scene, DROP_RATES, party.flags, () => party.hasKey);

	// 2. Placer les joueurs de la party.
	for (const member of party.roster) {
		// Connecté, ou en train de revenir (F5 : leaveTimer de 15 s en cours) → on le garde.
		const isConnected = Array.from(party.players.values()).some(player => player.userId === member.userId);
		const isReconnecting = party.leaveTimers.has(member.userId);
		if (!isConnected && !isReconnecting)
			continue;

		// PV de départ : ses PV gardés, PV max si 0 ou inconnus, 0 s'il attend son respawn.
		let hp = party.playerHp.get(member.userId) ?? PLAYER_MAX_HP;
		if (hp <= 0)
			hp = PLAYER_MAX_HP;
		if (party.respawnTimeByUser.has(member.userId))
			hp = 0;
		world.addPlayer(member.userId, hp, PLAYER_MAX_HP);
	}

	// 3. Tout ranger dans party.sim, 4. lancer l'horloge.
	const session: SimSession = { world, scene };
	party.sim = session;
	ensureTicker();
	return session;
}

/**
 * en simple si la simulation tourne on la termine
 */
export function stopSim(party: Party): void {
	if (party.sim) {
		for (const p of party.sim.world.players.values())
			party.playerHp.set(p.id, p.hp > 0 ? p.hp : p.maxHp);
	}
	party.sim = undefined;
}

// ── Horloge ───────────────────────────────────────────────────────────────────
// Règle unique : depuis l'allumage, le serveur doit avoir joué (temps écoulé / 20 ms) pas.
// Toutes les 10 ms on regarde combien de pas il manque et on les joue.

// Rattrapage max par réveil (60 ms).
const MAX_STEPS_PER_WAKEUP = 3;

let timer: ReturnType<typeof setInterval> | null = null;
// Heure de l'allumage (performance.now).
let startedAt = 0;
// Pas joués depuis l'allumage.
let stepsPlayed = 0;
// Serveur socket.io, fourni au démarrage.
let ioRef: Server | null = null;

/**
 * Garde le serveur socket.io (appelée une fois au démarrage, dans game/index.ts)
 * pour que l'horloge puisse émettre les snapshots et les événements.
 */
export function bindIO(io: Server): void {
	ioRef = io;
}

/**
 * Allume l'horloge si elle est éteinte (appelée à chaque createStorySession).
 */
function ensureTicker(): void {
	if (timer)
		return;
	startedAt = performance.now();
	stepsPlayed = 0;
	timer = setInterval(wakeUp, DT_MS / 2);
	timer.unref?.();
}

/**
 * Appelée toutes les 10 ms : joue les pas en retard sur l'heure réelle
 * (3 max par réveil), ou éteint l'horloge si plus aucune party ne joue.
 */
function wakeUp(): void {
	if (!hasAnySim()) {
		stopTicker();
		return;
	}
	// combien de pas j'aurais dû avoir joués depuis le début ? (temps écoulé / 20ms = nbStep)
	const stepsDue = Math.floor((performance.now() - startedAt) / DT_MS);
	// Gros retard (serveur bloqué) : on oublie le surplus plutôt que de tout rattraper d'un coup.
	if (stepsDue - stepsPlayed > MAX_STEPS_PER_WAKEUP)
		stepsPlayed = stepsDue - MAX_STEPS_PER_WAKEUP;
	while (stepsPlayed < stepsDue) {
		stepsPlayed++;
		tickAll();
	}
}

/**
 * Éteint l'horloge (plus aucune simulation en cours).
 */
function stopTicker(): void {
	if (timer)
		clearInterval(timer);
	timer = null;
}

/**
 * Vrai si au moins une party a une simulation en cours.
 */
function hasAnySim(): boolean {
	for (const party of parties.values()) {
		if (party.sim)
			return true;
	}
	return false;
}

/**
 * Un pas pour toutes les parties en jeu.
 */
function tickAll(): void {
	if (!ioRef)
		return;
	for (const party of parties.values()) {
		const session = party.sim;
		if (!session || !party.started)
			continue;
		try {
			// 1. Le monde avance d'un pas, 2. on prévient les joueurs de ce qui s'est passé.
			const events = session.world.step();
			dispatch(ioRef, party, events);
			// 3. Photo du monde. volatile : un joueur en retard saute celle-ci, la suivante arrive dans 20 ms.
			const snapshot = { ...session.world.snapshot(), scene: session.scene };
			ioRef.to(party.code).volatile.emit('world', snapshot);
		} catch (err) {
			// Un bug dans une party ne doit pas bloquer les autres.
			const details = err instanceof Error ? err.stack : err;
			console.error(`[sim] ${party.code} : tick ignoré :`, details);
		}
	}
}

/**
 * Retrouve le socketId d'un joueur à partir de son userId (undefined s'il est déconnecté).
 */
const socketOfPlayer = (party: Party, userId: number) =>
	Array.from(party.players.values()).find(p => p.userId === userId)?.socketId;

/**
 * Envoie un événement à un seul joueur (à toutes ses connexions).
 */
function emitToUser(io: Server, party: Party, userId: number, event: string, payload: unknown): void {
	for (const p of party.players.values()) {
		if (p.userId === userId)
			io.to(p.socketId).emit(event, payload);
	}
}

/**
 * Traduit les SimEvent d'un pas en messages socket.io et met à jour
 * l'état de la party (PV, clé, flags, stats).
 */
function dispatch(io: Server, party: Party, events: SimEvent[]): void {
	for (const e of events) {
		switch (e.type) {
			case 'spawn': {
				const prev = party.enemies.get(e.id);
				party.enemies.set(e.id, { scored: prev?.scored ?? 0, killedOnce: prev?.killedOnce ?? false });
				io.to(party.code).emit('enemy_spawn', {
					enemyId: e.id, idx: e.idx, kind: e.kind, x: e.x, y: e.y, hp: e.hp, maxHp: e.maxHp, speed: e.speed,
					scene: party.sim?.scene,
				});
				break;
			}

			case 'enemy_hit':
				creditHit(party, e);
				if (e.hp > 0)
					io.to(party.code).emit('enemy_update', {
						enemyId: e.enemyId, hp: e.hp, hitFromX: e.fromX, hitFromY: e.fromY, attackerId: socketOfPlayer(party, e.attackerId),
					});
				break;

			case 'enemy_dead': {
				const state = party.enemies.get(e.enemyId);
				if (state) {
					// Déjà tué plus tôt dans la run : ni ses points (voir creditHit) ni son butin ne comptent.
					if (state.killedOnce)
						markLootWorthless(party, e.enemyId);
					state.killedOnce = true;
				}
				io.to(party.code).emit('enemy_dead', {
					enemyId: e.enemyId, dropType: e.dropType, x: e.dropX, y: e.dropY,
					hitFromX: e.fromX, hitFromY: e.fromY, attackerId: e.attackerId === null ? undefined : socketOfPlayer(party, e.attackerId),
				});
				break;
			}

			case 'drop_collected': {
				const stats = getOrInitStats(party, e.collectorId);
				if (e.dropType === 'key') {
					party.flags.add('dungeon10Cleared');
					if (!party.hasKey) {
						party.hasKey = true;
						io.to(party.code).emit('key_state', { hasKey: true });
					}
				} else {
					if (creditLoot(party, e.dropId)) {
						if (e.dropType === 'heart')
							stats.heartsCollected += 1;
						else
							stats.coinsCollected += 1;
					}
				}
				io.to(party.code).emit('drop_collected', {
					dropId: e.dropId,
					collectorId: socketOfPlayer(party, e.collectorId),
					collectorCoins: runTotals(party, e.collectorId).coinsCollected,
				});
				break;
			}

			case 'player_hurt':
				party.playerHp.set(e.playerId, e.hp);
				io.to(party.code).emit('player_hurt', { socketId: socketOfPlayer(party, e.playerId), hp: e.hp, fromX: e.fromX, fromY: e.fromY });
				break;

			case 'player_healed':
				party.playerHp.set(e.playerId, e.hp);
				emitToUser(io, party, e.playerId, 'player_healed', { hp: e.hp });
				break;

			case 'player_dead': {
				const sid = socketOfPlayer(party, e.playerId);
				if (sid)
					markPlayerDead(io, party, sid);
				break;
			}

			case 'player_correct':
				emitToUser(io, party, e.playerId, 'player_correct', { x: e.x, y: e.y });
				break;

			case 'object_state':
				party.objectStates.set(e.id, e.value);
				io.to(party.code).emit('object_state', { id: e.id, value: e.value });
				break;

			case 'boss_fire':
				io.to(party.code).emit('boss_fire', { bossId: e.enemyId, patches: e.patches });
				break;

			case 'key_used':
				// La porte à clé du donjon 9 a pris la clé de la party.
				// Elle reste ouverte pour le reste de la run, même si la party quitte puis revient dans la salle (voir reopenKeyDoors).
				party.flags.add(e.doorId);
				if (party.hasKey) {
					party.hasKey = false;
					io.to(party.code).emit('key_state', { hasKey: false });
				}
				break;

			case 'enemy_alert':
				io.to(party.code).emit('enemy_alert', { enemyId: e.enemyId });
				break;

			case 'mount':
				emitToUser(io, party, e.playerId, 'mount_state', { id: e.laprasId, mounted: e.mounted, x: e.px, y: e.py, lx: e.lx, ly: e.ly, teleport: e.teleport });
				if (!e.mounted)
					io.to(party.code).emit('mount_dismount', { id: e.laprasId, x: e.lx, y: e.ly });
				break;

			case 'cutscene':
				io.to(party.code).emit('cutscene', { id: e.id, fromX: e.fromX, fromY: e.fromY });
				if (party.clearTimeMs == null && party.runStartedAt !== 0)
					party.clearTimeMs = Date.now() - party.runStartedAt;
				break;
		}
	}
}

/**
 * Donne les points d'un coup à l'attaquant, plafonnés par ennemi (SCORE_CAP_MULT).
 * Un ennemi déjà tué dans la run (killedOnce) ne rapporte plus rien.
 */
function creditHit(party: Party, e: Extract<SimEvent, { type: 'enemy_hit' }>): void {
	const state = party.enemies.get(e.enemyId);
	if (!state)
		return;
	if (state.killedOnce)
		return;
	const category = enemyStats(e.kind).category;
	const stats = getOrInitStats(party, e.attackerId);
	const cap = DMG_POOL[category] * SCORE_CAP_MULT;
	const capRoom = Math.max(0, cap - state.scored);
	// Plafond de points atteint : plus de points ni de dégâts, mais le premier kill de l'ennemi compte quand même
	// (killedOnce, plus haut, empêche d'en tirer plus d'un).
	if (capRoom <= 0) {
		if (e.hp <= 0)
			stats.enemiesKilled += 1;
		return;
	}

	stats.damageDealt += e.dealt;
	const dmgPts = Math.min((e.dealt / e.maxHp) * DMG_POOL[category], capRoom);
	stats.damageScore += dmgPts;
	state.scored += dmgPts;

	if (e.hp <= 0) {
		stats.enemiesKilled += 1;
		const killPts = Math.min(KILL_BONUS[category], Math.max(0, cap - state.scored));
		stats.killScore += killPts;
		state.scored += killPts;
	}
}
