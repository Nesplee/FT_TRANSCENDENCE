import bcrypt from 'bcrypt'
import { Prisma, User } from '@prisma/client'
import prisma from '../../lib/prisma'
import { sendMail, passwordResetEmail } from './mail.service'
import { findUserByEmail } from './userLookup'
import { generateCode } from './verification.service'
import { closeSessions } from '../../lib/presence'

// "Forgot password" : même principe que le code de vérification
// (verification.service.ts), avec ses propres champs en base.
const CODE_TTL_MS   = 15 * 60_000
const MAX_ATTEMPTS  = 5
const RESEND_MIN_MS = 60_000   // un mail par minute au plus

export async function requestReset(email: string): Promise<number> {
	const user = await findUserByEmail(email)
	if (!user) return 0

	if (user.resetExpiresAt) {
		const issuedAt = user.resetExpiresAt.getTime() - CODE_TTL_MS
		const elapsed  = Date.now() - issuedAt
		if (elapsed < RESEND_MIN_MS)
			return Math.ceil((RESEND_MIN_MS - elapsed) / 1000)
	}

	// Stocké hashé, comme le code de vérification : une fuite de la base ne
	// doit pas donner les codes en cours.
	const code = generateCode()
	await prisma.user.update({
		where: { id: user.id },
		data: {
			resetCode:      await bcrypt.hash(code, 10),
			resetExpiresAt: new Date(Date.now() + CODE_TTL_MS),
			resetAttempts:  0,
		},
	})
	try {
		await sendMail(user.email, 'Reset your password', passwordResetEmail(user.username, code))
	} catch (err) {
		// Mail pas parti on efface ce code.
		await prisma.user.update({
			where: { id: user.id },
			data:  { resetCode: null, resetExpiresAt: null },
		}).catch(dbErr => console.error(`requestReset: rollback failed for user ${user.id}:`, dbErr))
		throw err
	}
	return 0
}

export type ResetResult =
	| { result: 'ok'; user: User }
	| { result: 'invalid' | 'expired' | 'too_many' }

export async function resetPassword(email: string, code: string, password: string): Promise<ResetResult> {
	const user = await findUserByEmail(email)
	// Même réponse qu'un mauvais code si le compte n'existe pas.
	if (!user || !user.resetCode || !user.resetExpiresAt)
		return { result: 'invalid' }
	if (user.resetExpiresAt < new Date())
		return { result: 'expired' }
	if (user.resetAttempts >= MAX_ATTEMPTS)
		return { result: 'too_many' }

	const { count } = await prisma.user.updateMany({
		where: { id: user.id, resetAttempts: { lt: MAX_ATTEMPTS } },
		data:  { resetAttempts: { increment: 1 } },
	})
	if (count === 0) return { result: 'too_many' }

	if (!(await bcrypt.compare(code, user.resetCode)))
		return { result: 'invalid' }

	// Code valide. Le compte renvoyé porte le NOUVEAU tokenVersion : le JWT
	// donné ensuite (voir resetPasswordWithCode) est le seul encore valable.
	const updated = await prisma.user.update({
		where: { id: user.id, resetCode: user.resetCode },
		data: {
			password:              await bcrypt.hash(password, 12),
			resetCode:             null,
			resetExpiresAt:        null,
			resetAttempts:         0,
			isVerified:            true,
			verification:          null,
			verificationExpiresAt: null,
			verificationAttempts:  0,
			tokenVersion:          { increment: 1 },
		},
	}).catch(err => {
		if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2025') return null
		throw err
	})
	if (!updated)
		return { result: 'invalid' }
	closeSessions(user.id)
	return { result: 'ok', user: updated }
}
