import jwt from 'jsonwebtoken'
import { Prisma, type User } from '@prisma/client'
import prisma from '../../lib/prisma'
import { escapeLike } from '../../lib/validate'
import { findUserByEmail } from './userLookup'

const GITHUB_SCOPE = 'read:user user:email'
const OAUTH_STATE_PURPOSE = 'github_oauth_state'
const CALLBACK_PATH = '/api/auth/github/callback'

// Dérivée de l'origine du joueur : un "localhost" figé renverrait un joueur du LAN vers son propre poste.
export function buildRedirectUri(frontendOrigin: string): string {
	return `${frontendOrigin}${CALLBACK_PATH}`
}

export type GithubOauthIntent = 'login' | 'signup'

export function isGithubOauthIntent(value: unknown): value is GithubOauthIntent {
	return value === 'login' || value === 'signup'
}

// `state` anti-CSRF : JWT signé. `binding` (tiré par le serveur, aussi rangé dans un cookie
// httpOnly) lie le retour au navigateur ; `clientNonce` lie le message de la popup à la page.
// `purpose` empêche qu'un jeton de session soit accepté ici ; `frontendOrigin` et `intent` y sont scellés.
export function buildGithubAuthorizeUrl(clientNonce: string, binding: string, frontendOrigin: string, intent: GithubOauthIntent): string {
	const state = jwt.sign(
		{ purpose: OAUTH_STATE_PURPOSE, clientNonce, binding, frontendOrigin, intent },
		process.env.JWT_SECRET!,
		{ expiresIn: '5m', algorithm: 'HS256' }
	)

	const params = new URLSearchParams({
		client_id: process.env.GITHUB_CLIENT_ID!,
		redirect_uri: buildRedirectUri(frontendOrigin),
		scope: GITHUB_SCOPE,
		state,
	})

	return `https://github.com/login/oauth/authorize?${params.toString()}`
}

export function verifyOauthState(state: string): { clientNonce: string; binding: string; frontendOrigin: string; intent: GithubOauthIntent } | null {
	try {
		const payload = jwt.verify(state, process.env.JWT_SECRET!, { algorithms: ['HS256'] }) as jwt.JwtPayload
		if (
			payload.purpose !== OAUTH_STATE_PURPOSE ||
			typeof payload.clientNonce !== 'string' ||
			typeof payload.binding !== 'string' ||
			typeof payload.frontendOrigin !== 'string' ||
			!isGithubOauthIntent(payload.intent)
		)
			return null
		return { clientNonce: payload.clientNonce, binding: payload.binding, frontendOrigin: payload.frontendOrigin, intent: payload.intent }
	} catch {
		return null
	}
}

type GithubProfile = {
	githubId: string
	login: string
	primaryVerifiedEmail: string | null
}

type GithubEmail = {
	email: string
	primary: boolean
	verified: boolean
}

// `redirectUri` doit être identique à celui de l'autorisation : GitHub compare à l'octet près.
export async function exchangeCodeForGithubProfile(code: string, redirectUri: string): Promise<GithubProfile> {
	const tokenRes = await fetch('https://github.com/login/oauth/access_token', {
		method: 'POST',
		headers: {
			'Content-Type': 'application/json',
			// Sinon GitHub répond en x-www-form-urlencoded.
			Accept: 'application/json',
		},
		body: JSON.stringify({
			client_id: process.env.GITHUB_CLIENT_ID,
			client_secret: process.env.GITHUB_CLIENT_SECRET,
			code,
			redirect_uri: redirectUri,
		}),
	})
	const tokenData = await tokenRes.json() as { access_token?: string }

	if (!tokenData.access_token)
		throw new Error('GitHub token exchange failed')

	const headers = {
		Authorization: `Bearer ${tokenData.access_token}`,
		Accept: 'application/json',
		// L'API GitHub rejette les requêtes sans User-Agent.
		'User-Agent': 'ft_transcendence',
	}

	const [userRes, emailsRes] = await Promise.all([
		fetch('https://api.github.com/user', { headers }),
		fetch('https://api.github.com/user/emails', { headers }),
	])

	// Sinon une panne GitHub donne githubId "undefined", partagé par tous.
	if (!userRes.ok || !emailsRes.ok)
		throw new Error('GitHub API unavailable')
	const user = await userRes.json() as { id?: unknown; login?: unknown }
	if (typeof user.id !== 'number' || typeof user.login !== 'string')
		throw new Error('Unexpected GitHub profile')
	const emails = await emailsRes.json() as GithubEmail[]

	const primary = Array.isArray(emails)
		? emails.find(e => e.primary && e.verified)
		: undefined

	return {
		githubId: String(user.id),
		login: user.login,
		primaryVerifiedEmail: primary ? primary.email : null,
	}
}

// Mêmes règles que registerUser (3-15 caractères, insensible à la casse), suffixe numérique si pris.
async function generateAvailableUsername(githubLogin: string): Promise<string> {
	let base = githubLogin.replace(/[^a-zA-Z0-9_]/g, '').slice(0, 15)
	if (base.length < 3)
		base = (base + 'user').slice(0, 15)

	let candidate = base
	let suffix = 0
	while (await prisma.user.findFirst({ where: { username: { equals: escapeLike(candidate), mode: 'insensitive' } } })) {
		suffix++
		const suffixStr = String(suffix)
		candidate = base.slice(0, 15 - suffixStr.length) + suffixStr
	}
	return candidate
}

// Résolution du compte local selon le bouton cliqué (`intent`) :
//
// | situation                                  | login              | signup          |
// |--------------------------------------------|--------------------|-----------------|
// | githubId déjà lié (compte vérifié)         | connecte           | account_exists  |
// | email vérifié = compte existant vérifié    | lie puis connecte  | account_exists  |
// | compte existant non vérifié                | no_matching_account| account_exists  |
// | aucun compte, email vérifié                | no_account         | crée le compte  |
// | pas d'email vérifié côté GitHub            | no_matching_account| no_matching_account |
//
// GitHub ne contourne pas la vérification email d'un compte existant non vérifié.
// Choix assumé : no_account/account_exists révèle si un GitHub est inscrit, comme l'inscription email.
export type GithubAccountResolution =
	| { user: User }
	| { error: 'no_account' | 'account_exists' | 'no_matching_account' }

export async function resolveLocalAccountForGithubProfile(
	profile: GithubProfile,
	intent: GithubOauthIntent,
): Promise<GithubAccountResolution> {
	const byGithubId = await prisma.user.findUnique({ where: { githubId: profile.githubId } })
	const byEmail = !byGithubId && profile.primaryVerifiedEmail
		? await findUserByEmail(profile.primaryVerifiedEmail)
		: null
	const existing = byGithubId ?? byEmail

	if (intent === 'signup') {
		if (existing)
			return { error: 'account_exists' }
		if (!profile.primaryVerifiedEmail)
			return { error: 'no_matching_account' }
		let user: User
		try {
			user = await createGithubOnlyAccount(profile, profile.primaryVerifiedEmail)
		} catch (e) {
			// Deux signups simultanés : le second bute sur la contrainte unique.
			if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002')
				return { error: 'account_exists' }
			throw e
		}
		return { user }
	}

	if (!existing)
		return { error: profile.primaryVerifiedEmail ? 'no_account' : 'no_matching_account' }
	if (!existing.isVerified)
		return { error: 'no_matching_account' }
	if (byGithubId)
		return { user: byGithubId }
	return {
		user: await prisma.user.update({
			where: { id: existing.id },
			data: { githubId: profile.githubId },
		}),
	}
}

async function createGithubOnlyAccount(profile: GithubProfile, email: string): Promise<User> {
	const username = await generateAvailableUsername(profile.login)
	return prisma.user.create({
		data: {
			username,
			email:    email.toLowerCase(),
			password: null,
			githubId: profile.githubId,
			isVerified: true,
			avatar: '/avatars/avatar1.png',
		},
	})
}

type OauthResultPayload =
	| { status: 'ok'; user: { id: number; username: string; avatar: string | null }; nonce: string }
	| { status: 'error'; error: string; nonce?: string }

// Popup : transmet le résultat à la fenêtre principale (origine exacte requise) puis se ferme.
export function renderOauthResultPage(payload: OauthResultPayload, frontendOrigin: string): string {
	const message = JSON.stringify({ type: 'github-oauth-result', ...payload })
		// Neutralise un éventuel "</script>" dans les données.
		.replace(/</g, '\\u003c')
	const targetOrigin = JSON.stringify(frontendOrigin)

	return `<!DOCTYPE html>
<html>
<body>
<script>
	if (window.opener) {
		window.opener.postMessage(${message}, ${targetOrigin});
	}
	window.close();
</script>
</body>
</html>`
}
