// ─────────────────────────────────────────────────────────────────────────────
// game/party/death.ts
// Rôle : ce qui arrive quand un joueur meurt en multijoueur.
//   - markPlayerDead : enregistre la mort, puis décide entre « à terre » (un
//                      coéquipier vit encore) et fin de partie (toute l'équipe est morte) ;
//   - armRespawn     : programme la réapparition du joueur à terre sur un survivant.
// ─────────────────────────────────────────────────────────────────────────────
import { RESPAWN_DELAY_MS } from '../constants';
import { finishMatch } from './lifecycle';
import { getOrInitStats } from './stats';
import { Party } from '../types';
import { Server } from 'socket.io';

// Un joueur est mort. Avec au moins un coéquipier vivant, il passe spectateur ('player_down')
// puis respawn sur un survivant après RESPAWN_DELAY_MS ('player_respawn'). Si tout le
// monde meurt avant, c'est un game over (finishMatch).
export function markPlayerDead(io: Server, party: Party, socketId: string): void {
	const player = party.players.get(socketId);
	// déjà comptabilisé (report en double, ex: retour réseau)
	if (!player || !player.alive)
		return;
	const userId = player.userId;

	player.alive = false;
	getOrInitStats(party, userId).deaths += 1;

	const everyoneIsDead = Array.from(party.players.values()).every(teammate => !teammate.alive);
	if (everyoneIsDead) {
		finishMatch(io, party, 'WIPED');
		return;
	}

	// envoie l'event pour que les autres joueurs masquent son sprite (dead)
	io.to(party.code).emit('player_down', { socketId });

	party.respawnTimeByUser.set(userId, Date.now() + RESPAWN_DELAY_MS);
	armRespawn(io, party, socketId, RESPAWN_DELAY_MS);
}

// Programme le respawn dans `delayMs`. Séparé pour être ré-armé après un F5 : l'échéance
// est gardée par compte (Party.respawnTimeByUser), le joueur reste mort jusque-là.
export function armRespawn(io: Server, party: Party, socketId: string, delayMs: number): void {
	const userId = party.players.get(socketId)?.userId;
	if (userId === undefined)
		return;

	// lance le minuteur du respawn et donne un ticket.
	const respawnTimer = setTimeout(() => {
		party.respawnFunctionBySocket.delete(socketId);

		const player = party.players.get(socketId);
		// Reparti (déconnexion) ou déjà remonté autrement entre-temps, rien à faire.
		if (!player || player.alive)
			return;

		const aliveAlly = Array.from(party.players.values()).find(other => other.socketId !== socketId && other.alive);
		// Plus personne d'autre en vie (mort ou déconnecté pendant l'attente) : partie perdue.
		if (!aliveAlly) {
			finishMatch(io, party, 'WIPED');
			return;
		}

		player.alive = true;
		party.respawnTimeByUser.delete(userId);

		// Par défaut : spawn à côté de l'allié.
		let respawnPosition = party.positions.get(aliveAlly.userId);
		const world = party.sim?.world;
		if (world) {
			// Mort en selle (donjon 7) : directement au PlayerSpawn, sur la terre ferme, jamais sur un allié (peut-être à l'eau).
			if (world.players.get(userId)?.respawnOnLand)
				respawnPosition = world.playerSpawn;
			world.respawnPlayer(userId, respawnPosition?.x ?? world.playerSpawn.x, respawnPosition?.y ?? world.playerSpawn.y);
		}
		io.to(party.code).emit('player_respawn', { socketId, x: respawnPosition?.x, y: respawnPosition?.y });
	}, Math.max(0, delayMs));
	// range le ticket dans respawnFunctionBySocket qui est une MAP
	party.respawnFunctionBySocket.set(socketId, respawnTimer);
}
