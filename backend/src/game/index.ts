import { SOCKET_EVENTS_PER_SEC } from './constants'
import { registerChatHandlers } from './handlers/chat'
import { registerConnectionHandlers } from './handlers/connection'
import { Ctx } from './handlers/context'
import { bindIO } from './sim/session'
import { registerLobbyHandlers } from './handlers/lobby'
import { registerRelayHandlers } from './handlers/relay'
import { registerStatsHandlers } from './handlers/stats'
import { registerWorldHandlers } from './handlers/world'
import { Server, Socket } from 'socket.io'

export { isPlaying } from './state'

// Log d'un handler qui a planté : une ligne, sans la pile (un spammeur ne doit pas noyer les logs).
function logHandlerError(event: string, err: unknown): void {
	console.error(`[socket] '${event}' ignoré :`, err instanceof Error ? err.message : err)
}

// Appelée pour chaque socket connecté : enregistre tous ses events (rangés par domaine dans handlers/).
export function registerGameHandlers(io: Server, socket: Socket) {
	bindIO(io)   // la simulation diffuse via cette instance (voir sim/session.ts)
	const userId:   number = socket.data.userId
	const username: string = socket.data.username ?? `Player${userId}`
	const on = <A extends unknown[]>(event: string, handler: (...args: A) => unknown): void => {
		socket.on(event, (...args: A) => {
			try {
				const result = handler(...args)
				if (result instanceof Promise) result.catch(err => logHandlerError(event, err))
			} catch (err) {
				logHandlerError(event, err)
			}
		})
	}

	// Anti-flood : au-delà de SOCKET_EVENTS_PER_SEC messages dans la même seconde, les suivants sont ignorés.
	let floodWindowStart = 0
	let floodCount       = 0
	socket.use((_packet, next) => {
		const now = Date.now()
		if (now - floodWindowStart >= 1000) {
			floodWindowStart = now
			floodCount = 0
		}
		if (++floodCount > SOCKET_EVENTS_PER_SEC)
			return
		next()
	})

	socket.join('global')

	const ctx: Ctx = { io, socket, userId, username, on }
	registerLobbyHandlers(ctx)
	registerChatHandlers(ctx)
	registerRelayHandlers(ctx)
	registerWorldHandlers(ctx)
	registerStatsHandlers(ctx)
	registerConnectionHandlers(ctx)
}
