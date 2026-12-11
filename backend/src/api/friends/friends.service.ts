import prisma from '../../lib/prisma'
import { isOnline } from '../../lib/presence'
import { emitToUser } from '../../lib/socketBus'
import { isPlaying } from '../../game'
import { escapeLike } from '../../lib/validate'
import { Prisma } from '@prisma/client'

export type PresenceStatus = 'offline' | 'online' | 'playing'

// Une relation vue DEPUIS un utilisateur donné, c'est ce que consomme
// FriendsPanel côté client (voir frontend/src/types.ts, FriendEntry).
export interface FriendRow {
	// Id de la LIGNE Friendship, pas celui de l'utilisateur : c'est lui qu'on
	// renvoie aux routes accept/remove/block, une relation étant l'objet sur
	// lequel on agit.
	id:                number
	userId:            number   // l'AUTRE personne
	username:          string
	friendStatus:      'PENDING' | 'ACCEPTED' | 'BLOCKED'
	presenceStatus:    PresenceStatus
	// true si c'est MOI qui ai envoyé la demande, le panneau ne propose
	// "Accepter" que sur les demandes reçues.
	isRequester:       boolean
}

// Erreur métier avec son code HTTP, pour que le contrôleur reste bête et se
// contente de la relayer (voir friends.controller.ts).
export class FriendError extends Error {
	constructor(public status: number, message: string) {
		super(message)
	}
}

const RELATION_SELECT = {
	id:         true,
	senderId:   true,
	receiverId: true,
	status:     true,
	sender:     { select: { id: true, username: true } },
	receiver:   { select: { id: true, username: true } },
} as const

type RelationRow = {
	id:         number
	senderId:   number
	receiverId: number
	status:     string
	sender:     { id: number; username: string }
	receiver:   { id: number; username: string }
}

function prismaCode(err: unknown): string | undefined {
	return err instanceof Prisma.PrismaClientKnownRequestError ? err.code : undefined
}

function relationGone(err: unknown): never {
	if (prismaCode(err) === 'P2025') throw new FriendError(404, 'Relation not found.')
	throw err
}

function toRow(relation: RelationRow, meId: number): FriendRow {
	const isRequester = relation.senderId === meId
	const other       = isRequester ? relation.receiver : relation.sender
	return {
		id:       relation.id,
		userId:   other.id,
		username: other.username,
		friendStatus:   relation.status as FriendRow['friendStatus'],
		presenceStatus: getPresenceStatus(other.id),
		isRequester,
	}
}

// Toutes les relations d'un utilisateur, rangées par statut. `blocked` ne contient
// que ceux que J'AI bloqués : être bloqué ne doit pas devenir une notification.
export async function getFriendLists(meId: number): Promise<{
	friends: FriendRow[]
	pending: FriendRow[]
	blocked: FriendRow[]
}> {
	const relations = await prisma.friendship.findMany({
		where:   { OR: [{ senderId: meId }, { receiverId: meId }] },
		select:  RELATION_SELECT,
		orderBy: { createdAt: 'asc' },
	}) as RelationRow[]

	const rows = relations.map(r => ({ row: toRow(r, meId), relation: r }))

	return {
		friends: rows.filter(({ row }) => row.friendStatus === 'ACCEPTED').map(({ row }) => row),
		pending: rows.filter(({ row }) => row.friendStatus === 'PENDING').map(({ row }) => row),
		blocked: rows
			.filter(({ row, relation }) => row.friendStatus === 'BLOCKED' && relation.senderId === meId)
			.map(({ row }) => row),
	}
}

function getPresenceStatus(userId: number): PresenceStatus {
	if (isPlaying(userId)) return 'playing'
	if (isOnline(userId))  return 'online'
	return 'offline'
}

// Relation existante entre deux personnes, quel que soit le sens.
async function findBetween(aId: number, bId: number) {
	return prisma.friendship.findFirst({
		where: {
			OR: [
				{ senderId: aId, receiverId: bId },
				{ senderId: bId, receiverId: aId },
			],
		},
		select: RELATION_SELECT,
	}) as Promise<RelationRow | null>
}

// Charge une relation en vérifiant qu'elle me concerne, toutes les actions
// ci-dessous passent par ici. Sans cette garde, n'importe qui pourrait
// accepter ou supprimer la relation de quelqu'un d'autre en devinant un id.
async function loadMine(meId: number, relationId: number): Promise<RelationRow> {
	const relation = await prisma.friendship.findUnique({
		where:  { id: relationId },
		select: RELATION_SELECT,
	}) as RelationRow | null

	// 404 et pas 403 quand la relation ne me concerne pas : répondre
	// "interdit" confirmerait qu'elle existe.
	if (!relation || (relation.senderId !== meId && relation.receiverId !== meId))
		throw new FriendError(404, 'Relation not found.')

	return relation
}

export async function sendRequest(meId: number, rawUsername: string): Promise<FriendRow> {
	const username = rawUsername.trim()
	if (!username) throw new FriendError(400, 'Username required.')

	// Insensible à la casse, comme l'inscription (register).
	const target = await prisma.user.findFirst({
		where:  { username: { equals: escapeLike(username), mode: 'insensitive' } },
		select: { id: true, username: true },
	})
	if (!target)            throw new FriendError(404, 'No such user.')
	if (target.id === meId) throw new FriendError(400, "You can't add yourself.")

	const created = await prisma.$transaction(async tx => {
		await tx.$executeRaw`SELECT pg_advisory_xact_lock(${Math.min(meId, target.id)}::int, ${Math.max(meId, target.id)}::int)`

		const existing = await tx.friendship.findFirst({
			where: {
				OR: [
					{ senderId: meId, receiverId: target.id },
					{ senderId: target.id, receiverId: meId },
				],
			},
			select: { status: true },
		})
		if (existing) {
			// Message volontairement identique que le blocage vienne de moi ou de
			// lui : si l'autre m'a bloqué, il ne doit pas être possible de le
			// déduire de la réponse.
			if (existing.status === 'BLOCKED')  throw new FriendError(403, "You are blocked by this user.")
			if (existing.status === 'ACCEPTED') throw new FriendError(409, 'Already friends.')
			throw new FriendError(409, 'A request is already pending.')
		}

		return tx.friendship.create({
			data:   { senderId: meId, receiverId: target.id },
			select: RELATION_SELECT,
		})
	}).catch(err => {
		if (prismaCode(err) === 'P2002') throw new FriendError(409, 'A request is already pending.')
		throw err
	}) as RelationRow

	emitToUser(target.id, 'friend_updated')

	return toRow(created, meId)
}

export async function acceptRequest(meId: number, relationId: number): Promise<FriendRow> {
	const relation = await loadMine(meId, relationId)

	if (relation.status !== 'PENDING')  throw new FriendError(409, 'This request is no longer pending.')
	// Seul le DESTINATAIRE accepte : sinon l'émetteur validerait sa propre
	// demande et s'ajouterait aux amis de n'importe qui.
	if (relation.receiverId !== meId)   throw new FriendError(403, "You can't accept your own request.")

	const updated = await prisma.friendship.update({
		where:  { id: relationId },
		data:   { status: 'ACCEPTED' },
		select: RELATION_SELECT,
	}).catch(relationGone) as RelationRow

	emitToUser(relation.senderId, 'friend_updated')

	return toRow(updated, meId)
}

// Retire une relation (amitié ou demande en attente), des deux côtés, une
// amitié n'a pas de sens à sens unique. Utilisé aussi pour refuser ou
// annuler une demande.
export async function removeFriend(meId: number, relationId: number): Promise<void> {
	const relation = await loadMine(meId, relationId)

	// Une relation bloquée ne se "retire" pas : elle se débloque, et
	// seulement par celui qui a bloqué (voir unblockUser). Sinon la personne
	// bloquée n'aurait qu'à appeler cette route pour effacer son blocage.
	if (relation.status === 'BLOCKED')
		throw new FriendError(403, 'This relation is blocked.')

	const otherId = relation.senderId === meId ? relation.receiverId : relation.senderId

	await prisma.friendship.delete({ where: { id: relationId } }).catch(relationGone)

	emitToUser(otherId, 'friend_updated')
}

// Bloque l'autre : la ligne est réécrite avec MOI en `sender`, c'est ce qui dit
// qui a bloqué qui (pas de champ dédié dans Friendship), donc qui peut débloquer.
export async function blockUser(meId: number, relationId: number): Promise<FriendRow> {
	const relation = await loadMine(meId, relationId)
	if (relation.status === 'BLOCKED' && relation.senderId !== meId)
		throw new FriendError(403, 'This relation is already blocked.')

	const otherId  = relation.senderId === meId ? relation.receiverId : relation.senderId

	const updated = await prisma.friendship.update({
		where:  { id: relationId },
		data:   { senderId: meId, receiverId: otherId, status: 'BLOCKED' },
		select: RELATION_SELECT,
	}).catch(relationGone) as RelationRow

	emitToUser(otherId, 'friend_updated')

	return toRow(updated, meId)
}

// Débloquer supprime la relation au lieu de restaurer l'amitié d'avant : on
// repart d'une page blanche, à charge de renvoyer une demande.
export async function unblockUser(meId: number, relationId: number): Promise<void> {
	const relation = await loadMine(meId, relationId)

	if (relation.status !== 'BLOCKED') throw new FriendError(409, 'This relation is not blocked.')
	if (relation.senderId !== meId)    throw new FriendError(403, 'Only the blocker can unblock.')

	await prisma.friendship.delete({ where: { id: relationId } }).catch(relationGone)
}

export async function getFriendIds(meId: number): Promise<number[]> {
	const relations = await prisma.friendship.findMany({
		where:  { status: 'ACCEPTED', OR: [{ senderId: meId }, { receiverId: meId }] },
		select: { senderId: true, receiverId: true },
	})
	return relations.map((r: { senderId: number; receiverId: number }) =>
		r.senderId === meId ? r.receiverId : r.senderId
	)
}

export async function isBlockedBetween(aId: number, bId: number): Promise<boolean> {
	const relation = await findBetween(aId, bId)
	return relation?.status === 'BLOCKED'
}
