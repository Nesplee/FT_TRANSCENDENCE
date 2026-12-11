import { Request, Response, NextFunction } from 'express'
import jwt from 'jsonwebtoken'
import prisma from '../../lib/prisma'
import { AUTH_COOKIE } from '../../lib/authCookie'

// Vrai si le jeton est de la session en cours : un changement de mot de passe
// augmente User.tokenVersion et invalide les anciens jetons (sans "tv" = version 0).
export async function isCurrentSession(userId: number, tv: unknown): Promise<boolean> {
	const user = await prisma.user.findUnique({ where: { id: userId }, select: { tokenVersion: true } })
	return (!!user) && (user.tokenVersion === (typeof tv === 'number' ? tv : 0))
}

export async function authMiddleware(req: Request, res: Response, next: NextFunction) {
	// Dans index.ts le cookieparser divise par espaces la req et ici on les lit.

	// Seul le cookie httpOnly est accepté (plus de header "Bearer").
	const token: string | undefined = req.cookies?.[AUTH_COOKIE]

	if (!token)
		return res.status(401).json({ error: 'No token' })

	let payload: { userId: number; tv?: number }
	try {
		payload = jwt.verify(token, process.env.JWT_SECRET!, { algorithms: ['HS256'] }) as { userId: number; tv?: number }
	} catch {
		return res.status(401).json({ error: 'Invalid token' })
	}

	try {
		if (!(await isCurrentSession(payload.userId, payload.tv)))
			return res.status(401).json({ error: 'Invalid token' })
	} catch {
		return res.status(500).json({ error: 'Something went wrong :(' })
	}
	req.userId = payload.userId
	next()
}

// Comme authMiddleware, mais sans répondre 401 : rend l'id du compte connecté, ou null.
export async function sessionUserId(req: Request): Promise<number | null> {
	const token: string | undefined = req.cookies?.[AUTH_COOKIE]
	if (!token)
		return null
	let payload: { userId: number; tv?: number }
	try {
		payload = jwt.verify(token, process.env.JWT_SECRET!, { algorithms: ['HS256'] }) as { userId: number; tv?: number }
	} catch {
		return null
	}
	return (await isCurrentSession(payload.userId, payload.tv)) ? payload.userId : null
}
