import bcrypt from 'bcrypt'
import jwt from 'jsonwebtoken'
import prisma from '../../lib/prisma'
import { isOnline } from '../../lib/presence'
import { issueCode } from './verification.service'
import { issueLoginCode } from './login-code.service'
import { findUserByEmail } from './userLookup'
import { escapeLike } from '../../lib/validate'
import { Prisma } from '@prisma/client'


// Règles d'inscription, doublées côté frontend : le serveur les vérifie
// quand même, sinon un simple curl sur /register les contournerait.
const USERNAME_RE = /^[A-Za-z0-9_.-]{3,15}$/
const EMAIL_RE    = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

// Erreur prévue, dont le message est fait pour le joueur. Tout le reste
// (Prisma, bcrypt, réseau) reste côté serveur.
export class AuthError extends Error {}

export function usermailError(username: string, email: string, password: string): string | null {
	if (/\s/.test(username))
		return 'Username cannot contain spaces.'
	if (!USERNAME_RE.test(username))
		return 'Username must be 3 to 15 characters: letters, digits, "_", "-" or ".".'
	if (email.length > 254 || !EMAIL_RE.test(email))
		return 'Invalid email address.'
	return passwordError(password)
}

// sert aussi au nouveau mot de passe de "Forgot password"
// (password-reset.service.ts).
// bcrypt ignore > 72 octets.
export function passwordError(password: string): string | null {
	if (password.length < 10)
		return 'Password must be at least 10 characters long.'
	if (Buffer.byteLength(password, 'utf8') > 72)
		return 'Password must be at most 72 characters long.'
	if (!/[A-Z]/.test(password))
		return 'Password must contain at least one uppercase letter.'
	if (!/[0-9]/.test(password))
		return 'Password must contain at least one number.'
	return null
}

export async function getUserById(id: number) {
	return prisma.user.findUnique({
		where: { id },
		select: { id: true, username: true, email: true, avatar: true, bio: true, createdAt: true, tutorialDone: true, welcomeDone: true }
	})
}

export async function loginUser(email: string, password: string) {
	const user = await findUserByEmail(email)
	if (!user)
		throw new AuthError('Invalid credentials')
	if (!user.password)
		throw new AuthError('Invalid credentials')

	const ok = await bcrypt.compare(password, user.password)
	if (!ok)
		throw new AuthError('Invalid credentials')
	if (!user.isVerified)
		throw new AuthError('Not verified yet')
	if (isOnline(user.id))
		throw new AuthError('This account is already connected elsewhere. If it\'s not you, change your password immediately.')

	// 2FA
	const retryIn = await issueLoginCode(user)
	return { twoFactor: true, email: user.email, retryIn }
}

export async function registerUser(username: string, rawEmail: string, password: string) {
	const email = rawEmail.trim().toLowerCase()
	const invalid = usermailError(username, email, password)
	if (invalid)
		throw new AuthError(invalid)

	const existing = await prisma.user.findFirst({
		where: { OR: [
			{ email },
			{ username: { equals: escapeLike(username), mode: 'insensitive' } },
		] },
	})
	if (existing)
		throw new AuthError('Email or username already taken')

	const hashed = await bcrypt.hash(password, 12)

	let user
	try {
		user = await prisma.user.create({
			data: { username, email, password: hashed, avatar: '/avatars/avatar1.png' }
		})
	} catch (e) {
		// Le findFirst ne suffit pas : deux inscriptions simultanées le passent
		// toutes les deux. La contrainte unique tranche (P2002).
		if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002')
			throw new AuthError('Email or username already taken')
		throw e
	}
	try {
		await issueCode(user.id, user.email, user.username)
	} catch (err) {
		await prisma.user.delete({ where: { id: user.id } })
			.catch(dbErr => console.error(`registerUser: rollback failed for user ${user.id}:`, dbErr))
		throw err
	}

	return { needsVerification: true, email: user.email }
}

// `tv` : version des sessions du compte au moment de la connexion.
export function issueTokenForUser(user: { id: number; username: string; tokenVersion: number }) {
	if (isOnline(user.id))
		throw new AuthError('This account is already connected elsewhere')

	return jwt.sign(
		{ userId: user.id, username: user.username, tv: user.tokenVersion },
		process.env.JWT_SECRET!,
		{ expiresIn: '7d', algorithm: 'HS256' }
	)
}
