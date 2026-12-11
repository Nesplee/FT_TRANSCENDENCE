import crypto from 'crypto'
import bcrypt from 'bcrypt'
import prisma from '../../lib/prisma'
import { sendMail, verificationEmail } from './mail.service'
import { findUserByEmail } from './userLookup'
import { User } from '@prisma/client'

const CODE_TTL_MS  = 15 * 60_000
const MAX_ATTEMPTS = 5
const RESEND_MIN_MS = 60_000   // un renvoi par minute au plus

// randomInt et pas Math.random : un code de sécurité ne doit pas sortir d'un
// générateur prévisible.
export function generateCode(): string {
	return crypto.randomInt(0, 1_000_000).toString().padStart(6, '0')
}

// Génère un code, le stocke HASHÉ et l'envoie. Remet le compteur de
// tentatives à zéro, un nouveau code.
export async function issueCode(userId: number, email: string, username: string): Promise<void> {
	const code = generateCode()
	await prisma.user.update({
		where: { id: userId },
		data: {
			verification:          await bcrypt.hash(code, 10),
			verificationExpiresAt: new Date(Date.now() + CODE_TTL_MS),
			verificationAttempts:  0,
		},
	})
	try {
		await sendMail(email, 'Verify your account', verificationEmail(username, code))
	} catch (err) {
		// Mail pas parti : on efface ce code
		await prisma.user.update({
			where: { id: userId },
			data:  { verification: null, verificationExpiresAt: null },
		}).catch(dbErr => console.error(`issueCode: rollback failed for user ${userId}:`, dbErr))
		throw err
	}
}

type VerifyResult =
    | { result: 'ok'; user: User }
    | { result: 'invalid' | 'expired' | 'too_many' }

export async function checkCode(email: string, code: string): Promise<VerifyResult> {
	const user = await findUserByEmail(email)

	if (!user || user.isVerified || !user.verification || !user.verificationExpiresAt)
		return {result: 'invalid'}
	if (user.verificationExpiresAt < new Date())
		return {result: 'expired'}
	if (user.verificationAttempts >= MAX_ATTEMPTS)
		return {result: 'too_many'}

	const { count } = await prisma.user.updateMany({
		where: { id: user.id, verificationAttempts: { lt: MAX_ATTEMPTS } },
		data:  { verificationAttempts: { increment: 1 } },
	})
	if (count === 0)
		return {result: 'too_many'}

	if (!(await bcrypt.compare(code, user.verification)))
		return {result: 'invalid'}

		// Code consommer : on efface tout, il ne doit pas resservir.
		const { count: consumed } = await prisma.user.updateMany({
		where: { id: user.id, verification: user.verification },
		data: {
			isVerified: true,
			verification: null,
			verificationExpiresAt: null,
			verificationAttempts: 0,
		},
	})
	if (consumed === 0)
		return {result: 'invalid'}
	return {result: 'ok', user}
}

// Renvoie le nombre de secondes à attendre, ou 0 si le code est parti.
// Silencieux sur un email inconnu ou déjà vérifié.
export async function resendCode(email: string): Promise<number> {
	const user = await findUserByEmail(email)
	if (!user || user.isVerified) return 0

	if (user.verificationExpiresAt) {
		const issuedAt = user.verificationExpiresAt.getTime() - CODE_TTL_MS
		const elapsed  = Date.now() - issuedAt
		if (elapsed < RESEND_MIN_MS)
			return Math.ceil((RESEND_MIN_MS - elapsed) / 1000)
	}
	await issueCode(user.id, user.email, user.username)
	return 0
}
