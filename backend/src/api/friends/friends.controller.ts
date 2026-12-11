import { Request, Response } from 'express'
import {
	FriendError,
	getFriendLists,
	sendRequest,
	acceptRequest,
	removeFriend,
	blockUser,
	unblockUser,
} from './friends.service'
import { isId } from '../../lib/validate'

// Toutes les règles métier vivent dans friends.service.ts et remontent des
// FriendError avec leur code HTTP, ce wrapper évite de répéter le même
// try/catch dans chacun des six handlers.
function handle(action: (req: Request, res: Response) => Promise<unknown>) {
	return async (req: Request, res: Response) => {
		try {
			return await action(req, res)
		} catch (err) {
			// Refus prévus (pseudo inconnu, déjà amis, demande en attente, blocage...)
			if (err instanceof FriendError)
				return res.json({ error: err.message })
			console.error('friends route failed:', err)
			return res.status(500).json({ error: 'Something went wrong :(' })
		}
	}
}

// L'id de relation arrive dans l'URL : sans cette validation, un ':id' non
// numérique partirait tel quel dans Prisma et sortirait en erreur 500 alors
// que c'est une requête malformée.
function relationId(req: Request): number {
	const id = Number(req.params.id)
	if (!isId(id)) throw new FriendError(400, 'Invalid relation id.')
	return id
}

export const list = handle(async (req, res) => {
	return res.json(await getFriendLists(req.userId!))
})

export const request = handle(async (req, res) => {
	const { username } = req.body ?? {}
	if (typeof username !== 'string') throw new FriendError(400, 'Username required.')
	const row = await sendRequest(req.userId!, username)
	return res.status(201).json(row)
})

export const accept = handle(async (req, res) => {
	return res.json(await acceptRequest(req.userId!, relationId(req)))
})

export const remove = handle(async (req, res) => {
	await removeFriend(req.userId!, relationId(req))
	return res.status(204).send()
})

export const block = handle(async (req, res) => {
	return res.json(await blockUser(req.userId!, relationId(req)))
})

export const unblock = handle(async (req, res) => {
	await unblockUser(req.userId!, relationId(req))
	return res.status(204).send()
})
