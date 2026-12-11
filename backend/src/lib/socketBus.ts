import type { Server } from 'socket.io'
import { getSocketIds } from './presence'

let io: Server | null = null

export function setIO(server: Server): void {
	io = server
}

export function emitToUser(userId: number, event: string, payload?: unknown): void {
	if (!io) return
	for (const socketId of getSocketIds(userId))
		io.to(socketId).emit(event, payload)
}

export function getIO(): Server | null {
	return io
}