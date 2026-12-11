import bcrypt from 'bcrypt'
import { User } from '@prisma/client'
import prisma from '../../lib/prisma'
import { sendMail, loginCodeEmail } from './mail.service'
import { findUserByEmail } from './userLookup'
import { generateCode } from './verification.service'

// 2FA du login par mot de passe : même principe que (verification.service.ts).
const CODE_TTL_MS   = 10 * 60_000
const MAX_ATTEMPTS  = 5
const RESEND_MIN_MS = 60_000   // un mail par minute.

// Appelé seulement après un mot de passe correct (voir loginUser).
export async function issueLoginCode(user: User): Promise<number> {
	if (user.loginCodeExpiresAt) {
		const elapsed = Date.now() - (user.loginCodeExpiresAt.getTime() - CODE_TTL_MS)
		if (elapsed < RESEND_MIN_MS)
			return Math.ceil((RESEND_MIN_MS - elapsed) / 1000)
	}

	const code = generateCode()
	await prisma.user.update({
		where: { id: user.id },
		data: {
			loginCode:          await bcrypt.hash(code, 10),
			loginCodeExpiresAt: new Date(Date.now() + CODE_TTL_MS),
			loginCodeAttempts:  0,
		},
	})
	try {
		await sendMail(user.email, 'Your login code', loginCodeEmail(user.username, code))
	} catch (err) {
		// Mail pas parti on efface ce code.
		await prisma.user.update({
			where: { id: user.id },
			data:  { loginCode: null, loginCodeExpiresAt: null },
		}).catch(dbErr => console.error(`issueLoginCode: rollback failed for user ${user.id}:`, dbErr))
		throw err
	}
	return 0
}

type LoginCodeResult =
	| { result: 'ok'; user: User }
	| { result: 'invalid' | 'expired' | 'too_many' }

export async function checkLoginCode(email: string, code: string): Promise<LoginCodeResult> {
	const user = await findUserByEmail(email)
	if (!user || !user.loginCode || !user.loginCodeExpiresAt)
		return { result: 'invalid' }
	if (user.loginCodeExpiresAt < new Date())
		return { result: 'expired' }
	if (user.loginCodeAttempts >= MAX_ATTEMPTS)
		return { result: 'too_many' }

	// Essai compté avant la comparaison.
	const { count } = await prisma.user.updateMany({
		where: { id: user.id, loginCodeAttempts: { lt: MAX_ATTEMPTS } },
		data:  { loginCodeAttempts: { increment: 1 } },
	})
	if (count === 0)
		return { result: 'too_many' }

	if (!(await bcrypt.compare(code, user.loginCode)))
		return { result: 'invalid' }

	// Code consommé : il ne doit pas resservir.
	const { count: consumed } = await prisma.user.updateMany({
		where: { id: user.id, loginCode: user.loginCode },
		data:  { loginCode: null, loginCodeExpiresAt: null, loginCodeAttempts: 0 },
	})
	if (consumed === 0)
		return { result: 'invalid' }
	return { result: 'ok', user }
}
