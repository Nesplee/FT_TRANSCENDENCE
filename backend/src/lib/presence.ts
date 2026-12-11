import { getIO } from './socketBus'

// Qui est en ligne, en mémoire.
const socketsByUser = new Map<number, Set<string>>()

export function markOnline(userId: number, socketId: string): void {
	const sockets = socketsByUser.get(userId) ?? new Set<string>()
	sockets.add(socketId)
	socketsByUser.set(userId, sockets)
}

export function markOffline(userId: number, socketId: string): void {
	const sockets = socketsByUser.get(userId)
	if (!sockets) return
	sockets.delete(socketId)
	if (sockets.size === 0) socketsByUser.delete(userId)
}

export function isOnline(userId: number): boolean {
	return socketsByUser.has(userId)
}

export function getSocketIds(userId: number): string[] {
	return Array.from(socketsByUser.get(userId) ?? [])
}

export function closeSessions(userId: number): void {
	const io = getIO()
	if (!io) return
	for (const socketId of getSocketIds(userId)) {
		const socket = io.sockets.sockets.get(socketId)
		if (!socket) continue
		socket.emit('session_revoked')
		socket.disconnect(true)
	}
}
