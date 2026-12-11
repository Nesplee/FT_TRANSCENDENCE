import { FEED_MAX } from '../constants'
import { globalFeed } from '../state'
import { ChatEntry, Party } from '../types'
import { Server } from 'socket.io'

let feedSeq = 0
export function feedId(): string {
	return `${Date.now().toString(36)}-${(feedSeq++).toString(36)}`
}

// Ajoute une entrée au fil de la party et la diffuse à tout le monde.
// io.to l'auteur d'un message doit voir son propre message,
// et c'est le serveur qui fixe l'ordre définitif du fil.
export function pushFeed(io: Server, party: Party, entry: ChatEntry): void {
	if (entry.channel === 'global') {
		globalFeed.push(entry)
		if (globalFeed.length > FEED_MAX)
			globalFeed.splice(0, globalFeed.length - FEED_MAX)
		io.to('global').emit('feed_entry', entry)
		return
	}
	party.feed.push(entry)
	if (party.feed.length > FEED_MAX)
		party.feed.splice(0, party.feed.length - FEED_MAX)
	io.to(party.code).emit('feed_entry', entry)
}

export function combinedFeed(party: Party): ChatEntry[] {
	return [...party.feed, ...globalFeed].sort((a, b) => a.ts - b.ts)
}
