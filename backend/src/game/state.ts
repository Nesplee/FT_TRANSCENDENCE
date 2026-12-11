import { ChatEntry, Party } from './types'

export const parties = new Map<string, Party>()

export const globalFeed: ChatEntry[] = []

export function awaitingRestart(party: Party): boolean {
	if (party.started) return false
	return party.wipedThisRun
}


export function hasLaunched(party: Party): boolean {
	return party.started || party.roster.length > 0
}

export function isPlaying(userId: number): boolean {
	for (const party of parties.values()) {
		if (!party.started) continue
		for (const player of party.players.values())
			if (player.userId === userId) return true
	}
	return false
}

// Génère un code de 4 lettres/chiffres unique ex: "AB3X"
export function generateCode(): string {
	const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
	let code = ''
	for (let i = 0; i < 4; i++)
		code += chars[Math.floor(Math.random() * chars.length)]
	// Si le code existe déjà on en génère un autre (récursif)
	return parties.has(code) ? generateCode() : code
}

// Trouve la party d'un socket (utile pour savoir dans quelle room est le joueur)
export function getPartyBySocket(socketId: string): Party | undefined {
	for (const party of parties.values())
		if (party.players.has(socketId))
			return party
	return undefined
}

// Construit un snapshot du lobby à envoyer à tous les joueurs
export function lobbySnapshot(party: Party) {
	return {
		code:    party.code,
		ownerId: party.ownerSocketId,
		players: Array.from(party.players.values()).map(p => ({
			socketId: p.socketId,
			userId:   p.userId,
			username: p.username,
			ready:    p.ready,
			sprite:   p.sprite,
			avatar:   p.avatar,
		})),
	}
}
