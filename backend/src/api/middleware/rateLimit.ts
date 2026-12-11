/**
 * rateLimit.ts, limite le nombre de requêtes par clé (e-mail, compte)
 * sur une fenêtre de temps glissante. Sert aux routes d'authentification :
 * sans limite, on pouvait essayer des mots de passe, ou des codes de
 * vérification.
 *
 * Les limites par adresse IP sont faites par nginx (nginx/https.conf), avant
 * le backend. Restent ici celles que nginx ne peut pas faire : il ne lit ni
 * le corps JSON (e-mail) ni le jeton (compte connecté).
 *
 * En mémoire, volontairement : un seul processus backend, et l'état disparaît
 * au redémarrage, au pire, un attaquant retrouve ses essais à ce moment-là.
 * Pas de dépendance (express-rate-limit) pour si peu : une Map suffit.
 */
import type { Request, Response, NextFunction } from 'express'

type KeyFn = (req: Request) => string | null

export function rateLimit(opts: { windowMs: number; max: number; key: KeyFn; message: string }) {
	const hits = new Map<string, number[]>()

	// Ménage régulier : sans lui, chaque adresse ou e-mail vu une seule fois
	// resterait en mémoire pour toujours. unref() : ce minuteur ne doit pas
	// empêcher le processus de s'arrêter.
	setInterval(() => {
		const now = Date.now()
		for (const [key, times] of hits) {
			const recent = times.filter(t => now - t < opts.windowMs)
			if (recent.length) hits.set(key, recent)
			else hits.delete(key)
		}
	}, opts.windowMs).unref()

	return (req: Request, res: Response, next: NextFunction) => {
		const key = opts.key(req)
		if (!key) return next()

		const now    = Date.now()
		const recent = (hits.get(key) ?? []).filter(t => now - t < opts.windowMs)
		if (recent.length >= opts.max) {
			// `retryIn` : même nom que la réponse de /resend, que l'écran de
			// connexion sait déjà afficher sous forme de compte à rebours.
			const retryIn = Math.ceil((recent[0] + opts.windowMs - now) / 1000)
			res.setHeader('Retry-After', String(retryIn))
			// 200 et non 429 : Chrome affiche en rouge dans la console toute
			// réponse 4xx. Le vrai code voyage dans le corps (`status`).
			return res.json({ error: opts.message, retryIn, status: 429 })
		}
		recent.push(now)
		hits.set(key, recent)
		next()
	}
}

/**
 * E-mail visé, quelle que soit l'adresse d'où viennent les essais : protège un
 * compte précis contre un attaquant qui changerait d'adresse IP.
 */
export const byEmail: KeyFn = req =>
	typeof req.body?.email === 'string' ? `email:${req.body.email.trim().toLowerCase()}` : null

/** Compte connecté (routes derrière authMiddleware). */
export const byUser: KeyFn = req => (req.userId ? `user:${req.userId}` : null)
