/**
 * validate.ts, petites gardes de type pour tout ce qui arrive du client
 * (events Socket.IO, corps des requêtes HTTP).
 *
 * Le client peut envoyer n'importe quoi : un navigateur modifié, ou une
 * simple ligne tapée dans la console. Chaque handler vérifie donc la forme de
 * ce qu'il lit avant de s'en servir, et ignore le message sinon (voir SECU.md
 * §1.4 et §4.2). Ces fonctions sont volontairement minuscules : un nom qui dit
 * ce qu'on attend, pas une bibliothèque de validation complète.
 */

export function isStr(v: unknown, max = 100): v is string {
	return typeof v === 'string' && v.length > 0 && v.length <= max
}

export function isNum(v: unknown): v is number {
	return typeof v === 'number' && Number.isFinite(v)
}

export function isInt(v: unknown, min: number, max: number): v is number {
	return typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max
}

/** Id de ligne Prisma (Int 32 bits) : un entier plus grand fait lever Prisma, donc un 500. */
export function isId(v: unknown): v is number {
	return isInt(v, 1, 2147483647)
}

/** Objet simple (ni tableau, ni null). */
export function isPlainObject(v: unknown): v is Record<string, unknown> {
	return typeof v === 'object' && v !== null && !Array.isArray(v)
}

/** Taille en caractères de la version JSON, sert à borner ce qu'on relaie aux autres joueurs. */
export function jsonSize(v: unknown): number {
	try {
		return JSON.stringify(v)?.length ?? 0
	} catch {
		return Infinity   // référence circulaire : jamais relayable
	}
}

/**
 * Chemin d'un avatar proposé par le jeu (frontend/public/avatars/avatarN.png
 * ou .jpg). Tout le reste est refusé : l'avatar d'un joueur s'affiche chez les
 * autres dans le lobby, et une URL libre permettait d'y mettre n'importe quelle
 * image externe, un pixel espion qui récupère l'adresse IP de chaque
 * coéquipier,
 */
export function isAvatarPath(v: unknown): v is string {
	return typeof v === 'string' && /^\/avatars\/avatar\d{1,2}\.(png|jpg)$/.test(v)
}

// Échappe \, % et _ avant un filtre Prisma `mode: 'insensitive'` (ILIKE, où % et _ sont
// des jokers) : sinon "b_b" passait pour pris dès qu'un "bob" existait. Sert aux pseudos.
export function escapeLike(s: string): string {
	return s.replace(/[\\%_]/g, '\\$&')
}
