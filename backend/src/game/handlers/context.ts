import type { Server, Socket } from 'socket.io'

export interface Ctx {
	io:       Server
	socket:   Socket
	userId:   number
	username: string
	// Enregistre un handler en journalisant les exceptions au lieu de faire
	// tomber le serveur (voir index.ts).
	on: <A extends unknown[]>(event: string, handler: (...args: A) => unknown) => void
}
