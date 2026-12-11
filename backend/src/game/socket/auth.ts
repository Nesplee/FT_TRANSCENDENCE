import { Socket } from 'socket.io'
import jwt from 'jsonwebtoken'
import { parseCookie } from 'cookie'
import prisma from '../../lib/prisma'
import { AUTH_COOKIE } from '../../lib/authCookie'

export async function socketAuth(socket: Socket, next: (err?: Error) => void) {
	const cookies = parseCookie(socket.handshake.headers.cookie ?? '')
	// Seul le cookie httpOnly est accepté (plus de handshake.auth.token).
	const token = cookies[AUTH_COOKIE]

	if (!token)
		return next(new Error('No token'))

	try {
		const payload = jwt.verify(token, process.env.JWT_SECRET!, { algorithms: ['HS256'] }) as { userId: number; username: string; tv?: number }

		const user = await prisma.user.findUnique({
			where:  { id: payload.userId },
			select: { avatar: true, tokenVersion: true },
		})
		// Jeton encore valable d'un compte qui n'existe plus, ou d'une session
		// fermée par un changement de mot de passe (voir isCurrentSession) : refusé.
		if (!user || user.tokenVersion !== (payload.tv ?? 0))
			return next(new Error('Invalid token'))

		socket.data.userId   = payload.userId
		socket.data.username = payload.username
		socket.data.avatar   = user.avatar ?? null
		next()
	} catch {
		return next(new Error('Invalid token'))
	}
}
