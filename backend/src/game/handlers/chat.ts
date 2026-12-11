import { isStr } from '../../lib/validate'
import { CHAT_BURST, CHAT_MAX_LEN, CHAT_WINDOW_MS } from '../constants'
import { feedId, pushFeed } from '../party/feed'
import { getPartyBySocket } from '../state'
import { socketRateLimiter } from '../socket/rateLimit'
import { ChatChannel } from '../types'
import { Ctx } from './context'

// Anti-spam compté PAR COMPTE (userId), pas par socket.
const chatLimiter = socketRateLimiter(CHAT_WINDOW_MS, CHAT_BURST)

// Chat de party et chat global.
export function registerChatHandlers(ctx: Ctx): void {
	const { io, socket, userId, username, on } = ctx

	on('chat_message', ({ text, channel }: { text: string; channel: ChatChannel }) => {
		const party = getPartyBySocket(socket.id)
		if (!party) return
		//si message enorme on tente pas de le parser
		if (!isStr(text, CHAT_MAX_LEN * 10)) return

		const chan: ChatChannel = channel === 'global' ? 'global' : 'party'

		const clean = text.replace(/\s+/g, ' ').trim().slice(0, CHAT_MAX_LEN)
		if (!clean) return

		if (!chatLimiter(userId))
			return socket.emit('chat_rejected', { reason: 'Slow down.' })

		pushFeed(io, party, { id: feedId(), channel: chan, ts: Date.now(), userId, username, text: clean })
	})
}
