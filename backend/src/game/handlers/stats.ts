import { summarizeLiveStats } from '../../api/stats/match.service'
import { awaitingRestart, getPartyBySocket } from '../state'
import { runStatsForDisplay } from '../party/stats'
import { Ctx } from './context'

// Stats en cours de partie et récap de fin de run.
export function registerStatsHandlers(ctx: Ctx): void {
	const { socket, on } = ctx

	// Stats en cours : lecture seule.
	on('request_match_stats', () => {
		const party = getPartyBySocket(socket.id)
		if (!party) return
		// Roster plutôt que players : un joueur en reconnexion garde sa ligne.
		const usernames = new Map<number, string>(party.roster.map(r => [r.userId, r.username]))
		party.players.forEach(p => usernames.set(p.userId, p.username))
		// Après un Game over, même récap qu'au wipe.
		const result = awaitingRestart(party) ? 'WIPED' : 'IN_PROGRESS'
		socket.emit('match_stats', summarizeLiveStats(runStatsForDisplay(party), usernames, result))
	})

	// Récap de victoire, réclamé après la cinématique ; pas vidé, chaque joueur le demande.
	on('request_run_recap', () => {
		const party = getPartyBySocket(socket.id)
		if (party?.pendingRecap)
			socket.emit('match_stats', { ...party.pendingRecap, unlocked: party.pendingUnlocks?.get(ctx.userId) ?? [] })
	})
}
