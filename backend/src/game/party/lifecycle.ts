// ────────────────────────────────────────────────────────────────────────────
// game/party/lifecycle.ts
// Rôle : cycle de vie d'une party, dans l'ordre du fichier : fin de match
// (WIPED / CLEARED), départs (joueur ou hôte), écriture en base.
// ────────────────────────────────────────────────────────────────────────────
import { recordMatch, summarizeLiveStats } from '../../api/stats/match.service';
import { timeBonus } from '../../api/stats/score';
import { getPartyBySocket, lobbySnapshot, parties } from '../state';
import { StatsByZone, hasAnyStat, resetRunLoot, runStatsForDisplay, runTotals, statsOf } from './stats';
import { stopSim } from '../sim/session';
import { LobbyPlayer, MatchOutcome, Party } from '../types';
import { Server, Socket } from 'socket.io';

// ── Fin de match ─────────────────────────────────────────────────────────────

/**
 * Fin de partie pour TOUTE la party :
 *   WIPED : tout le monde est mort. La run CONTINUE (Restart), rien n'est enregistré.
 *   CLEARED : princesse sauvée. La run est enregistrée en entier puis remise à zéro.
 * Idempotent (party.matchEnding) : deux joueurs qui finissent en même temps
 * n'enregistrent pas la run deux fois.
 */
export function finishMatch(io: Server, party: Party, result: MatchOutcome) {
	if (party.matchEnding)
		return;
	party.matchEnding = true;

	resetRoomState(party, result);
	if (result === 'CLEARED')
		reviveDownedPlayers(io, party);
	party.players.forEach(p => {
		p.ready = false;
		p.alive = true;
	});
	party.respawnTimeByUser.clear();

	const recap = buildRecap(party, result);

	if (result === 'WIPED') {
		// Écran GAME OVER + récap tout de suite. On retient le wipe : un abandon ensuite = défaite.
		io.to(party.code).emit('game_over_all');
		party.wipedThisRun = true;
		party.matchEnding = false;
		if (hasAnyStat(party.stats))
			io.to(party.code).emit('match_stats', recap);
		return;
	}

	// CLEARED : récap mis de côté, HouseScene le réclamera après la cinématique ('request_run_recap').
	party.pendingRecap = recap;
	party.pendingUnlocks = undefined;
	recordRun(party, 'CLEARED')
		.then(r => {
			if (r)
				party.pendingUnlocks = r.unlocked;
		})
		.finally(() => {
			party.matchEnding = false;
		});
	party.stats = new Map();
	party.leftStats = new Map();
	party.wipedThisRun = false;
	party.runStartedAt = 0;
	// currentZone reste 'HouseScene' (posée par scene_change) : un F5 dans la maison y reste.
}

/**
 * Remet la salle à zéro. Ennemis et butins ne sont oubliés que sur CLEARED :
 * sur WIPED, un ennemi déjà tué ne doit pas repayer au Restart (anti-farm).
 */
function resetRoomState(party: Party, result: MatchOutcome): void {
	clearRespawnTimers(party);
	if (result === 'WIPED')
		party.started = false;
	if (result === 'CLEARED') {
		party.enemies.clear();
		resetRunLoot(party);
	}
	party.objectStates.clear();
	party.boxPositions.clear();
	party.boxOwners.clear();
	party.positions.clear();
	party.playerHp.clear();
	party.hasKey = false;
	party.flags.clear();
}

/**
 * Annule les respawns programmés : sinon Node.js les exécuterait quand même plus tard.
 */
function clearRespawnTimers(party: Party): void {
	party.respawnFunctionBySocket.forEach(t => clearTimeout(t));
	party.respawnFunctionBySocket.clear();
}

/**
 * Run gagnée : le timer de respawn d'un joueur à terre vient d'être annulé, on le relève
 * donc à la main, côté clients ET dans la simulation (sinon il resterait à 0 PV).
 */
function reviveDownedPlayers(io: Server, party: Party): void {
	party.players.forEach(p => {
		if (p.alive)
			return;
		io.to(party.code).emit('player_respawn', { socketId: p.socketId });
		const simPlayer = party.sim?.world.players.get(p.userId);
		if (simPlayer)
			party.sim!.world.respawnPlayer(p.userId, simPlayer.body.x, simPlayer.body.y);
	});
}

/**
 * Récap de fin = total de toute la run, le même chiffre que la ligne "My history".
 * Pseudos pris dans le roster : un joueur en reconnexion n'apparaît pas en "unknown".
 */
function buildRecap(party: Party, result: MatchOutcome) {
	const usernames = new Map<number, string>(party.roster.map(r => [r.userId, r.username]));
	party.players.forEach(p => usernames.set(p.userId, p.username));

	const clearMs = result === 'CLEARED' ? (party.clearTimeMs ?? 0) : 0;
	const recap = summarizeLiveStats(
		runStatsForDisplay(party), usernames, result, timeBonus(clearMs), leftEarlyIds(party),
	);
	if (result === 'CLEARED')
		recap.clearTimeMs = party.clearTimeMs ?? null;
	return recap;
}

/**
 * Joueurs partis en cours de run et pas revenus : déjà enregistrés sans bonus de
 * temps (recordLeaver), le récap ne doit pas leur en afficher un.
 */
function leftEarlyIds(party: Party): Set<number> {
	const ids = new Set<number>();
	party.leftStats.forEach(byUser => byUser.forEach((_s, uid) => ids.add(uid)));
	party.stats.forEach(byUser => byUser.forEach((_s, uid) => ids.delete(uid)));
	return ids;
}

/**
 * Enregistre la run ENTIÈRE (party.stats, toutes zones et tous wipes) : UNE ligne d'historique.
 *   CLEARED → 1 victoire.
 *   WIPED → run abandonnée APRÈS au moins un wipe → 1 défaite. Sans wipe : rien.
 */
export function recordRun(party: Party, result: MatchOutcome) {
	if (!hasAnyStat(party.stats))
		return Promise.resolve();
	if (result === 'WIPED' && !party.wipedThisRun)
		return Promise.resolve();
	// leftStats : coéquipiers déjà partis, ajoutés pour l'affichage seulement.
	return saveMatch(party, party.stats, result, party.leftStats);
}

// ── Départs ──────────────────────────────────────────────────────────────────

/**
 * Fait quitter sa party actuelle à un socket (avant create/join). Party vide →
 * supprimée ; sinon, si c'était l'hôte, le joueur suivant devient hôte.
 */
export function leaveCurrentParty(io: Server, socket: Socket) {
	const party = getPartyBySocket(socket.id);
	if (!party)
		return;

	const leaving = party.players.get(socket.id);
	party.players.delete(socket.id);
	socket.leave(party.code);
	if (leaving)
		party.memberUserIds.delete(leaving.userId);

	if (party.players.size === 0) {
		party.invitedUserIds.clear();
		stopSim(party);
		parties.delete(party.code);
		return;
	}
	if (party.ownerSocketId === socket.id) {
		const newOwner = party.players.values().next().value as LobbyPlayer;
		party.ownerSocketId = newOwner.socketId;
		party.ownerUserId = newOwner.userId;
	}
	io.to(party.code).emit('lobby_update', lobbySnapshot(party));
}

/**
 * Un NON-hôte quitte une run en cours : mort au moins une fois → 1 défaite, sinon rien.
 * Ses stats passent dans party.leftStats : ni victoire ni bonus de temps ensuite.
 * Ne fait rien hors donjon (party.stats est vide au village et dans la maison).
 */
export function recordLeaver(party: Party, userId: number): void {
	// Calculés AVANT de déplacer ses stats : instantané de l'équipe à son départ.
	const died = runTotals(party, userId).deaths > 0;
	const team = runStatsForDisplay(party);

	const mine: StatsByZone = new Map();
	party.stats.forEach((byUser, zone) => {
		const s = byUser.get(userId);
		if (!s)
			return;
		mine.set(zone, new Map([[userId, s]]));
		byUser.delete(userId);
		if (!party.leftStats.has(zone))
			party.leftStats.set(zone, new Map());
		party.leftStats.get(zone)!.set(userId, s);
	});
	if (died)
		saveMatch(party, mine, 'WIPED', team);
}

/**
 * Dissout la party (l'hôte est parti) et renvoie tout le monde au lobby.
 * Tous les timers sont annulés : sinon ils s'exécuteraient plus tard sur une
 * party supprimée et la garderaient en mémoire pour rien.
 */
export function closeParty(io: Server, party: Party, reason: 'host_left'): void {
	recordHostLeft(party);
	clearRespawnTimers(party);
	party.leaveTimers.forEach(t => clearTimeout(t));
	party.leaveTimers.clear();
	party.invitedUserIds.clear();
	if (party.emptyTimer)
		clearTimeout(party.emptyTimer);

	console.log(`closeParty: ${party.code} dissoute (${reason}), ${party.players.size} client(s) prévenu(s)`);
	// reçu par game-main.tsx
	io.to(party.code).emit('party_closed', { reason });
	stopSim(party);
	parties.delete(party.code);
}

/**
 * L'HÔTE est parti : la run s'arrête pour tout le monde. Même règle que recordLeaver
 * pour chaque joueur (mort au moins une fois → défaite, sinon rien), en une seule ligne.
 */
function recordHostLeft(party: Party): void {
	const counted = statsOf(party.stats, uid => runTotals(party, uid).deaths > 0);
	if (hasAnyStat(counted))
		saveMatch(party, counted, 'WIPED', runStatsForDisplay(party));
}

// ── Écriture en base ─────────────────────────────────────────────────────────

/** Ce que renvoie recordMatch : { match, unlocked } (la ligne créée + les succès débloqués). */
type SavedMatch = Awaited<ReturnType<typeof recordMatch>>;

/**
 * Écriture unique vers la DB (recordRun, recordLeaver, recordHostLeft). `team` = toute
 * l'équipe, pour l'affichage. Ne rejette jamais : renvoie { match, unlocked } si l'écriture
 * réussit, undefined si elle échoue (l'erreur est seulement journalisée).
 */
async function saveMatch(party: Party, stats: StatsByZone, result: MatchOutcome, team: StatsByZone): Promise<SavedMatch | undefined> {
	const mode = party.roster.length === 1 ? 'SOLO' : 'MULTI';
	const clearTimeMs = result === 'CLEARED' ? party.clearTimeMs : undefined;
	const startedAt = party.runStartedAt ? new Date(party.runStartedAt) : undefined;

	try {
		return await recordMatch(stats, result, mode, clearTimeMs, startedAt, team);
	} catch (err) {
		console.error(`recordMatch failed for party ${party.code} (${result}):`, err);
		return undefined;
	}
}
