import { isNum, isStr } from '../../lib/validate'
import { getPartyBySocket } from '../state'
import { Ctx } from './context'

export function registerRelayHandlers(ctx: Ctx): void {
	const { socket, userId, on } = ctx

	on('player_move', ({ x, y, bx, by, dir, anim, t }: { x: number; y: number; bx?: number; by?: number; dir: string; anim: string; t?: number }) => {
		const party = getPartyBySocket(socket.id)
		if (!party?.started) return
		if (!isNum(x) || !isNum(y) || !isStr(dir, 8)) return
		if (anim != null && !isStr(anim, 64)) return
		if (t !== undefined && !isNum(t)) return
		if ((bx !== undefined && !isNum(bx)) || (by !== undefined && !isNum(by))) return
		// commandeMove est un anti-cheat qui regarde si il a pas depasser les bordure de la map. speedhack. traverser le mur.
		if (party.sim && !party.sim.world.commandMove(userId, bx ?? x, by ?? y, dir, anim ?? 'idle')) return

		// Si on trouve le joueur dans la liste des players, on met à jour sa position.
		const player = party.players.get(socket.id)
		if (player) {
			player.x = x
			player.y = y
		}
		// Puis on la range aussi dans positions (par userId, survit au F5).
		party.positions.set(userId, { x, y })

		socket.to(party.code).emit('player_moved', { socketId: socket.id, x, y, dir, anim, t })
	})

	on('attack', ({ dx, dy }: { dx: number; dy: number }) => {
		const party = getPartyBySocket(socket.id)
		if (!party?.started || !party.sim || !isNum(dx) || !isNum(dy)) return
		party.sim.world.commandAttack(userId, dx, dy)
	})

	on('player_attack', ({ dir }: { dir: string }) => {
		const party = getPartyBySocket(socket.id)
		if (!party?.started || !isStr(dir, 8)) return
		socket.to(party.code).emit('player_attacked', { socketId: socket.id, dir })
	})

	on('cutscene', () => {
		const party = getPartyBySocket(socket.id)
		if (party?.started) party.sim?.world.level.startCutscene(userId)
	})
}
