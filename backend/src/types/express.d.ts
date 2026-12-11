// Augmente le Request d'Express avec le champ posé par authMiddleware après
// vérification du JWT (voir api/middleware/auth.middleware.ts), sans ce fichier,
// chaque controller devait faire `(req as any).userId` pour lire ce champ,
// perdant au passage tout le typage du reste de `req`.
// Optionnel par honnêteté (un Request qui n'est pas passé par le middleware ne
// l'a pas) : les controllers ci-dessous sont tous montés derrière
// authMiddleware (voir api/*/*.ts) et peuvent donc lire `req.userId!`.
import 'express'

declare global {
	namespace Express {
		interface Request {
			userId?: number
		}
	}
}
