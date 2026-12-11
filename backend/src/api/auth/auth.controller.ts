import { Request, Response } from 'express'
import { registerUser, loginUser, passwordError, AuthError, getUserById, issueTokenForUser, usermailError } from './auth.service'
import { checkCode, resendCode } from './verification.service'
import { requestReset, resetPassword } from './password-reset.service'
import { checkLoginCode } from './login-code.service'
import { setAuthCookie, clearAuthCookie } from '../../lib/authCookie'
import { sessionUserId } from '../middleware/auth.middleware'

function sendAuthError(res: Response, e: unknown) {
	if (e instanceof AuthError)
		return res.json({ error: e.message })
	throw e
}

// Seul endroit qui donne le JWT au client.
function sendToken(res: Response, user: { id: number; username: string; tokenVersion: number }) {
	try {
		setAuthCookie(res, issueTokenForUser(user))
		return res.json({ ok: true })
	} catch (e: unknown) {
		return sendAuthError(res, e)
	}
}

export async function session(req: Request, res: Response) {
	try {
		const userId = await sessionUserId(req)
		if (userId === null)
			return res.json({ user: null })
		const user = await getUserById(userId)
		return res.json({ user })
	} catch {
		return res.status(500).json({ error: 'Something went wrong :(' })
	}
}

export async function login(req: Request, res: Response) {
	const { email, password } = req.body ?? {}

	if (typeof email !== 'string' || typeof password !== 'string' || !email || !password)
		return res.status(400).json({ error: 'Missing fields' })

	try {
		// 2FA : vérifie le mot de passe et envoie un code par e-mail.
		const result = await loginUser(email, password)
		return res.json(result)
	} catch (e: unknown) {
		return sendAuthError(res, e)
	}
}

// 2e étape du login : le code reçu par e-mail donne le JWT.
export async function loginVerify(req: Request, res: Response) {
	const { email, code } = req.body ?? {}
	if (typeof email !== 'string' || typeof code !== 'string')
		return res.status(400).json({ error: 'Missing fields' })

	const check = await checkLoginCode(email, code.trim())
	if (check.result !== 'ok')
		return res.json({ error: check.result })
	return sendToken(res, check.user)
}

// Le front ne peut pas effacer un cookie HttpOnly : seul le serveur le peut,
// avec un Set-Cookie expiré. 
export function logout(_req: Request, res: Response) {
	clearAuthCookie(res)
	return res.json({ ok: true })
}

export async function register(req: Request, res: Response) {
	const { username, email, password } = req.body ?? {}

	if (typeof username !== 'string' || typeof email !== 'string' || typeof password !== 'string')
		return res.status(400).json({ error: 'Missing fields' })

	const invalid = usermailError(username, email.trim().toLowerCase(), password)
	if (invalid)
		return res.json({ error: invalid })

	try {
		const user = await registerUser(username, email, password)
		return res.status(201).json(user)
	}
	catch (e: unknown) {
		return sendAuthError(res, e)
	}
}

export async function verifyEmail(req: Request, res: Response) {
	const { email, code } = req.body ?? {}

	if (typeof email !== 'string' || typeof code !== 'string')
		return res.status(400).json({ error: 'Missing fields' })

	const check = await checkCode(email, code.trim())
	if (check.result !== 'ok')
		return res.json({ error: check.result })
	return sendToken(res, check.user)
}

export async function resendVerification(req: Request, res: Response) {
	const { email } = req.body ?? {}
	if (typeof email !== 'string') return res.status(400).json({ error: 'Missing fields' })

	// Pas de .catch qui répondrait "envoyé" : une panne (base, Mailtrap) part
	// au gestionnaire global en 500. Un email inconnu n'est pas une panne,
	// resendCode rend 0 sans lever, la réponse ne dit pas qui est inscrit.
	const retryIn = await resendCode(email)
	return res.json({ sent: retryIn === 0, retryIn })
}

// Même réponse que /resend, que le compte existe ou non (voir requestReset).
export async function forgotPassword(req: Request, res: Response) {
	const { email } = req.body ?? {}
	if (typeof email !== 'string' || !email.trim())
		return res.status(400).json({ error: 'Missing fields' })

	const retryIn = await requestReset(email)
	return res.json({ sent: retryIn === 0, retryIn })
}

export async function resetPasswordWithCode(req: Request, res: Response) {
	const { email, code, password } = req.body ?? {}
	if (typeof email !== 'string' || typeof code !== 'string' || typeof password !== 'string' || !email || !code)
		return res.status(400).json({ error: 'Missing fields' })

	// Mêmes règles qu'à l'inscription, vérifiées avant de consommer un essai.
	// Refus prévus (mot de passe trop faible, code faux ou expiré) : 200 et non
	// 400/429, comme /verify (affichés en rouge dans la console sinon).
	const invalid = passwordError(password)
	if (invalid)
		return res.json({ error: invalid })

	// Recevoir le code prouve déjà l'accès à l'adresse e-mail : connecté
	// directement, sans repasser par la 2FA du login.
	const reset = await resetPassword(email, code.trim(), password)
	if (reset.result !== 'ok')
		return res.json({ error: reset.result })
	return sendToken(res, reset.user)
}
