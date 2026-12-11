import { LEAVE_DELAY_MS, LOBBY_LEAVE_DELAY_MS, REJOIN_GRACE_MS } from '../constants'
import { closeParty, finishMatch, recordLeaver, recordRun } from '../party/lifecycle'
import { stopSim } from '../sim/session'
import { awaitingRestart, getPartyBySocket, lobbySnapshot, parties } from '../state'
import { LobbyPlayer } from '../types'
import { Ctx } from './context'

// Départs : leave_party (volontaire) et disconnect (F5, coupure, fermeture).
export function registerConnectionHandlers(ctx: Ctx): void {
	const { io, socket, userId, username, on } = ctx

	// Le joueur a confirmé "Quitter" : vrai départ, pas une coupure (qui ne doit pas dissoudre la party).
	// L'accusé (ack) laisse le client attendre avant de quitter la page, sinon l'emit peut se perdre.
	on('leave_party', (ack?: () => void) => {
		const party = getPartyBySocket(socket.id)
		if (!party) return ack?.()

		// Lu par 'disconnect' juste après : annonce le départ tout de suite, sans sursis.
		socket.data.leftOnPurpose = true

		console.log(`leave_party: ${username} (user ${userId}) quitte ${party.code}, hôte=${party.ownerUserId === userId}, started=${party.started}`)

		// L'hôte part : la party se dissout (pas de condition sur `started`, ce signal ne vient que de la page de jeu).
		if (party.ownerUserId === userId) {
			closeParty(io, party, 'host_left')
		}
		else {
			// Sa part de la run est enregistrée tout de suite (voir recordLeaver).
			recordLeaver(party, userId)
			party.sim?.world.removePlayer(userId) // sort du monde simulé (ennemis, princesse)
		}
		ack?.()
	})

	on('disconnect', () => {
		const party = getPartyBySocket(socket.id)
		// Pas en party (menu) : rien à faire.
		if (!party) return

		const leaving  = party.players.get(socket.id)
		const wasOwner = leaving?.userId === party.ownerUserId
		party.players.delete(socket.id)

		// Pas un départ volontaire (F5, onglet fermé, wifi) : sursis avant d'annoncer le départ, annulé s'il revient.
		if (leaving && !socket.data.leftOnPurpose) {
			const userIdLeaving = leaving.userId
			// 3 s au lobby, 8 s en jeu : au lobby, un sursis long afficherait "X left" en jeu alors qu'il était parti avant.
			const delay = party.started ? LEAVE_DELAY_MS : LOBBY_LEAVE_DELAY_MS
			// rejoin_game annule ce timer (clearTimeout) : la fonction ne s'exécute pas.
			const timer = setTimeout(() => {
				// Retiré tout de suite : à sa prochaine coupure, on ne doit pas retrouver ce timer déjà sonné.
				party.leaveTimers.delete(userIdLeaving)

				// Sécurité : déjà revenu, pas de départ.
				const backAgain = Array.from(party.players.values()).some((p) => p.userId === userIdLeaving)
				if (backAgain) return

				// Pas revenu : vrai départ.
				party.sim?.world.removePlayer(userIdLeaving) // sort du monde simulé

				// Annoncé seulement maintenant (sinon un F5 afficherait "X left"), aussi sur l'écran GAME OVER.
				// Reçu par GameSync.handlePlayerLeft chez les autres : supprime son fantôme.
				socket.to(party.code).emit('player_left', {
					socketId: socket.id,
					username: leaving.username,
					isHost:   wasOwner,
				})

				// L'hôte n'est pas revenu : party dissoute ('party_closed', reçu par game-main.tsx).
				const inGameNow  = party.started || awaitingRestart(party)
				const stillOwner = party.ownerUserId === userIdLeaving
				if (inGameNow && stillOwner && parties.get(party.code) === party) {
					closeParty(io, party, 'host_left')
					return
				}

				// Pas revenu : même enregistrement qu'un départ volontaire (voir leave_party), sinon il gagnerait avec l'équipe.
				recordLeaver(party, userIdLeaving)

				// Il était le dernier debout : game over. Vérifié seulement après le sursis, sinon un F5 = game over.
				if (party.started && party.players.size > 0 && Array.from(party.players.values()).every(p => !p.alive))
					finishMatch(io, party, 'WIPED')
			}, delay)
			party.leaveTimers.set(userIdLeaving, timer)
		}

		// Mort, il attendait son respawn (voir death.ts) : ce timer vise un socketId mort, on l'annule.
		const respawnFunction = party.respawnFunctionBySocket.get(socket.id)
		if (respawnFunction) {
			clearTimeout(respawnFunction)
			party.respawnFunctionBySocket.delete(socket.id)
		}

		// Party vide. En jeu : gardée REJOIN_GRACE_MS (15 s), le temps que les joueurs reviennent (rejoin_game).
		// Au lobby : supprimée tout de suite, avec tous ses timers.
		const inGame = party.started || awaitingRestart(party)
		if (party.players.size === 0) {
			if (inGame) {
				party.emptyTimer = setTimeout(() => {
					if (party.players.size === 0) {
						if (inGame) recordRun(party, 'WIPED')
						stopSim(party)
						parties.delete(party.code)
					}
				}, REJOIN_GRACE_MS)
			} else {
				party.leaveTimers.forEach(t => clearTimeout(t))
				party.leaveTimers.clear()
				party.invitedUserIds.clear()
				stopSim(party)
				parties.delete(party.code)
			}
			return
		}

		// Au lobby, l'hôte qui part perd son rôle tout de suite : le joueur suivant devient hôte.
		if (!inGame && wasOwner) {
			const next = party.players.values().next().value as LobbyPlayer | undefined
			if (next) {
				party.ownerSocketId = next.socketId
				party.ownerUserId   = next.userId
			}
		}

		// Départ volontaire du dernier debout : les coéquipiers à terre ne seront plus relevés (game over tout de suite).
		if (socket.data.leftOnPurpose && party.started && Array.from(party.players.values()).every(p => !p.alive)) {
			finishMatch(io, party, 'WIPED')
			return
		}

		io.to(party.code).emit('lobby_update', lobbySnapshot(party))
		// Départ volontaire : annoncé tout de suite. Les autres cas (F5, réseau) attendent la fin du sursis plus haut.
		if (socket.data.leftOnPurpose)
			socket.to(party.code).emit('player_left', {
				socketId: socket.id,
				username:  leaving?.username ?? username,
				isHost:    wasOwner,
			})
	})
}
