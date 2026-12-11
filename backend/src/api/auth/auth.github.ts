import { Router, Request, Response, CookieOptions } from 'express'
import { randomBytes, timingSafeEqual } from 'node:crypto'
import {
	buildGithubAuthorizeUrl,
	buildRedirectUri,
	verifyOauthState,
	exchangeCodeForGithubProfile,
	resolveLocalAccountForGithubProfile,
	isGithubOauthIntent,
	renderOauthResultPage,
} from './auth.github.service'
import { issueTokenForUser } from './auth.service'
import { setAuthCookie } from '../../lib/authCookie'

// Limite de tentatives par adresse IP : faite par nginx (nginx/https.conf).
const router = Router()

// Valeur aléatoire tirée par le serveur au départ du flux GitHub, gardée par le navigateur
// jusqu'au retour (aussi scellée dans le state). Le retour de GitHub est une navigation
// (redirection) : un cookie Lax y est envoyé.
const BINDING_COOKIE = 'oauth_binding'
const BINDING_COOKIE_OPTS: CookieOptions = { httpOnly: true, secure: true, sameSite: 'lax', path: '/api/auth/github' }

// Comparaison à durée constante : la durée ne trahit pas combien de caractères correspondent.
function sameSecret(a: unknown, b: string): boolean {
	if (typeof a !== 'string' || a.length !== b.length)
		return false
	return timingSafeEqual(Buffer.from(a), Buffer.from(b))
}

// localhost, loopback ou IPv4 privée : le jeu n'est servi qu'en local ou sur un LAN.
function isPrivateOrLocalHost(hostname: string): boolean {
	if (hostname === 'localhost')
		return true
	const m = hostname.match(/^(\d{1,3})\.(\d{1,3})\.\d{1,3}\.\d{1,3}$/)
	if (!m) return false
	const a = Number(m[1])
	const b = Number(m[2])
	return a === 10 || a === 127 || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168)
}

// Toujours HTTPS : nginx est le seul point d'entrée, un Referer http:// ne vient pas de nous.
function isTrustedFrontendOrigin(url: URL): boolean {
	return url.protocol === 'https:' && isPrivateOrLocalHost(url.hostname)
}

// Origine où renvoyer le token. Le Referer vient du client : sans ce filtre, un site
// hostile recevrait le token de la victime par postMessage. Risque accepté : un
// attaquant déjà sur le même LAN peut forger une origine privée.
function detectFrontendOrigin(req: Request): string {
	const referer = req.headers.referer
	if (typeof referer === 'string') {
		try {
			const url = new URL(referer)
			if (isTrustedFrontendOrigin(url))
				return url.origin
		} catch {
			// Referer illisible : repli ci-dessous
		}
	}
	console.warn('[github-oauth] origine non reconnue (Referer:', referer, ') → repli sur FRONTEND_URL')
	return process.env.FRONTEND_URL!
}

router.get('/github', (req: Request, res: Response) => {
	// Lie ce login au navigateur qui l'a lancé (vérifié au retour dans Login.tsx).
	const clientNonce = req.query.nonce
	if (typeof clientNonce !== 'string' || !clientNonce)
		return res.status(400).send('Missing nonce')

	const intent = req.query.intent
	if (!isGithubOauthIntent(intent))
		return res.status(400).send('Invalid intent')

	const frontendOrigin = detectFrontendOrigin(req)

	// Sans ça (ou avec les `your_*` de .env.example), GitHub affiche une 404 dans la popup.
	const { GITHUB_CLIENT_ID: id, GITHUB_CLIENT_SECRET: secret } = process.env
	if (!id || !secret || id.startsWith('your_') || secret.startsWith('your_')) {
		console.error('[github-oauth] GITHUB_CLIENT_ID / GITHUB_CLIENT_SECRET manquants ou non remplis dans .env')
		return res.send(renderOauthResultPage({ status: 'error', error: 'github_not_configured', nonce: clientNonce }, frontendOrigin))
	}

	// Le retour exigera ce cookie : le serveur vérifie lui-même que c'est CE navigateur qui a
	// lancé le flux. Tiré ici, jamais repris de la requête : un attaquant ne peut pas l'imposer.
	const binding = randomBytes(32).toString('base64url')
	res.cookie(BINDING_COOKIE, binding, { ...BINDING_COOKIE_OPTS, maxAge: 5 * 60_000 })
	res.redirect(buildGithubAuthorizeUrl(clientNonce, binding, frontendOrigin, intent))
})

router.get('/github/callback', async (req: Request, res: Response) => {
	const { code, state, error } = req.query

	// State invalide : on ne connaît pas encore l'origine réelle.
	const fallbackOrigin = process.env.FRONTEND_URL!

	if (typeof state !== 'string')
		return res.send(renderOauthResultPage({ status: 'error', error: 'invalid_state' }, fallbackOrigin))

	const statePayload = verifyOauthState(state)
	if (!statePayload)
		return res.send(renderOauthResultPage({ status: 'error', error: 'invalid_state' }, fallbackOrigin))

	const { clientNonce, binding, frontendOrigin, intent } = statePayload

	// State authentique, mais lancé par ce navigateur ? Sinon un lien de retour forgé
	// connecterait la victime au compte de l'attaquant (login CSRF).
	const browserBinding = req.cookies?.[BINDING_COOKIE]
	res.clearCookie(BINDING_COOKIE, BINDING_COOKIE_OPTS)
	if (!sameSecret(browserBinding, binding))
		return res.send(renderOauthResultPage({ status: 'error', error: 'invalid_state', nonce: clientNonce }, frontendOrigin))

	// Autorisation refusée sur GitHub.
	if (error)
		return res.send(renderOauthResultPage({ status: 'error', error: 'access_denied', nonce: clientNonce }, frontendOrigin))

	if (typeof code !== 'string')
		return res.send(renderOauthResultPage({ status: 'error', error: 'invalid_state', nonce: clientNonce }, frontendOrigin))

	try {
		const profile = await exchangeCodeForGithubProfile(code, buildRedirectUri(frontendOrigin))
		const resolution = await resolveLocalAccountForGithubProfile(profile, intent)
		if ('error' in resolution)
			return res.send(renderOauthResultPage({ status: 'error', error: resolution.error, nonce: clientNonce }, frontendOrigin))
		const { user } = resolution

		// Même refus de seconde session que le login classique (issueTokenForUser).
		let token: string
		try {
			token = issueTokenForUser(user)
		} catch {
			return res.send(renderOauthResultPage({ status: 'error', error: 'already_connected', nonce: clientNonce }, frontendOrigin))
		}

		// La popup est servie par NOTRE site (/api/auth/github/callback) : le cookie
		// qu'elle reçoit est rangé pour localhost, donc partagé avec la fenêtre du jeu.
		setAuthCookie(res, token)

		return res.send(renderOauthResultPage({
			status: 'ok',
			user: { id: user.id, username: user.username, avatar: user.avatar },
			nonce: clientNonce,
		}, frontendOrigin))
	} catch (e) {
		console.error('[github-oauth] EXCEPTION during callback:', e instanceof Error ? e.message : 'unexpected error')
		return res.send(renderOauthResultPage({ status: 'error', error: 'github_unavailable', nonce: clientNonce }, frontendOrigin))
	}
})

export default router
