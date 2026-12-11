import prisma from '../../lib/prisma'

// Recherche d'un compte par e-mail, sans tenir compte des majuscules.
export function findUserByEmail(email: string) {
	return prisma.user.findUnique({ where: { email: email.trim().toLowerCase() } })
}
