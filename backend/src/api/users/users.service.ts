import sharp from 'sharp'
import prisma from '../../lib/prisma'
import { randomUUID } from 'crypto'
import { join } from 'path'
import { mkdirSync } from 'fs'
import { unlink } from 'fs/promises'
import { closeSessions } from '../../lib/presence'
import { escapeLike } from '../../lib/validate'

export async function markTutorialDone(userId: number) {
	await prisma.user.updateMany({ where: { id: userId }, data: { tutorialDone: true } })
}

export async function markWelcomeDone(userId: number) {
	await prisma.user.updateMany({ where: { id: userId }, data: { welcomeDone: true } })
}

const avatarLocks = new Map<number, Promise<unknown>>()

function withAvatarLock<T>(userId: number, fn: () => Promise<T>): Promise<T> {
	const previous = avatarLocks.get(userId) ?? Promise.resolve()
	const next = previous.then(fn, fn)
	avatarLocks.set(userId, next.catch(() => {}))
	return next
}

export async function updateAvatar(userId: number, avatar: string) {
	return withAvatarLock(userId, async () => {
		const old = await prisma.user.findUnique({ where: { id: userId }, select: { avatar: true } })

		const user = await prisma.user.update({
			where: { id: userId },
			data:  { avatar },
			select: { id: true, username: true, email: true, avatar: true },
		})

		if (old?.avatar?.startsWith('/uploads/avatars/') && old.avatar !== avatar)
			await unlink(join(UPLOADS_ROOT, old.avatar.replace('/uploads/', ''))).catch(() => {})

		return user
	})
}

export async function getAvatar(userId: number): Promise<string | null> {
	const user = await prisma.user.findUnique({ where: { id: userId }, select: { avatar: true } })
	return user?.avatar ?? null
}

const UPLOADS_ROOT = process.env.UPLOADS_DIR ?? '/app/uploads'
const AVATAR_DIR   = join(UPLOADS_ROOT, 'avatars')
mkdirSync(AVATAR_DIR, { recursive: true })

export class InvalidImageError extends Error {}

export async function saveUploadedAvatar(userId: number, buffer: Buffer) {
	const filename = `${randomUUID()}.webp`
	try {
		await sharp(buffer)
			.resize(256, 256, { fit: 'cover' })
			.webp({ quality: 85 })
			.toFile(join(AVATAR_DIR, filename))
	} catch {
		throw new InvalidImageError()
	}

	try {
		return await updateAvatar(userId, `/uploads/avatars/${filename}`)
	} catch (err) {
		await unlink(join(AVATAR_DIR, filename)).catch(() => {})
		throw err
	}
}

const MAX_BIO_LENGTH = 20

export async function updateBio(userId: number, bio: string) {
	return prisma.user.update({
		where: { id: userId },
		data: { bio: Array.from(bio.replace(/\u0000/g, '')).slice(0, MAX_BIO_LENGTH).join('') },
		select: { id: true, username: true, avatar: true, bio: true },
	})
}

export async function deleteAccount(userId: number): Promise<void> {
	closeSessions(userId)

	const user = await prisma.user.findUnique({ where: { id: userId }, select: { avatar: true } })

	await prisma.$transaction([
		prisma.$executeRaw`SELECT id FROM "User" WHERE id = ${userId} FOR UPDATE`,
		prisma.matchStat.updateMany({ where: { userId }, data: { deletedUserId: userId } }),
		prisma.user.delete({ where: { id: userId } }),
	])

	if (user?.avatar?.startsWith('/uploads/avatars/'))
		await unlink(join(UPLOADS_ROOT, user.avatar.replace('/uploads/', ''))).catch(() => {})
}

export async function getPublicProfile(id: number) {
	return prisma.user.findUnique({
		where: { id },
		select: { id: true, username: true, avatar: true, bio: true, createdAt: true }
	})
}

export async function searchUsersByUsername(query: string, excludeId: number) {
	const q = query.trim()
	if (q.length < 2) return []

	const exact = await prisma.user.findUnique({
		where: { username: q },
		select: { id: true, username: true, avatar: true },
	})
	const others = await prisma.user.findMany({
		where: {
			username: { contains: escapeLike(q), mode: 'insensitive' },
			id: { not: excludeId },
		},
		select: { id: true, username: true, avatar: true },
		take: 10,
	})
	if (!exact || exact.id === excludeId) return others
	return [exact, ...others.filter(u => u.id !== exact.id)].slice(0, 10)
}
