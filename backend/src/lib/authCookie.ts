// Le coeur du fichier
// Lax VS Strict, differences:
// Le navigateur sait depuis quel site tu viens.
// strict : si tu viens d'un autre site (discord.com, google.com...),
//          le cookie n'est jamais envoyé.
// lax : depuis un autre site, le cookie est envoyé seulement
//       pour un clic sur un lien (navigation GET).
//       Jamais pour un fetch ou un POST.
/*
1. tu as le cookie de notre site
2. tu vas sur virus.com
3. virus.com envoie un POST depuis TON navigateur vers notre site
   → demande d'ami au owner de virus.com
   → ou suppression de ton compte
4. sans lax : ton cookie part avec → le serveur croit que c'est toi
5. avec lax : pas de cookie → le serveur répond 401 → attaque ratée
*/

import type { Response, CookieOptions } from 'express'

export const AUTH_COOKIE = 'token'

// Même durée que le JWT (expiresIn: '7d' dans auth.service.ts).
const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000 // en gros c'est 604,800,000 MS

const options: CookieOptions = {
	httpOnly: true,    // le JS de la page ne peut pas le lire (protège d'une XSS)
	secure: true,      // envoyé seulement en HTTPS
	sameSite: 'lax',   // pas envoyé sur un POST/PUT/DELETE venu d'un autre site (CSRF)
	path: '/',         // envoyé pour tout le site (/api et /socket.io)
}

// set le cookie dans la res pour que le navigateur le recois
export function setAuthCookie(res: Response, token: string): void {
	res.cookie(AUTH_COOKIE, token, { ...options, maxAge: SEVEN_DAYS_MS })
}

// pour effacer un cookie, le navigateur exige les meme options
// que pour les créer.
export function clearAuthCookie(res: Response): void {
	res.clearCookie(AUTH_COOKIE, options)
}
