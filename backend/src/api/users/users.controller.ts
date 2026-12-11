import { Request, Response } from 'express'
import { markTutorialDone, markWelcomeDone, updateAvatar, updateBio, getPublicProfile, searchUsersByUsername, saveUploadedAvatar, InvalidImageError, deleteAccount as deleteAccountService } from './users.service'
import { isAvatarPath, isId } from '../../lib/validate'

export async function completeTutorial(req: Request, res: Response) {
	try {
		await markTutorialDone(req.userId!)
		return res.json({ tutorialDone: true })
	} catch (e) {
		console.error('completeTutorial failed:', e)
		return res.status(500).json({ error: 'Failed to save tutorial progress' })
	}
}

export async function completeWelcome(req: Request, res: Response) {
	try {
		await markWelcomeDone(req.userId!)
		return res.json({ welcomeDone: true })
	} catch (e) {
		console.error('completeWelcome failed:', e)
		return res.status(500).json({ error: 'Failed to save welcome progress' })
	}
}

export async function setAvatar(req: Request, res: Response) {
	const userId = req.userId!
	const { avatar } = req.body ?? {}

	if (!isAvatarPath(avatar))
		return res.status(400).json({ error: 'Invalid avatar' })

	try {
		const user = await updateAvatar(userId, avatar)
		return res.json(user)
	} catch (e) {
		console.error('setAvatar failed:', e)
		return res.status(500).json({ error: 'Failed to update avatar' })
	}
}

export async function uploadAvatar(req: Request, res: Response) {
	const userId = req.userId!

	if (!req.file)
		return res.status(400).json({ error: 'No file' })

	try {
		const user = await saveUploadedAvatar(userId, req.file.buffer)
		return res.json(user)
	} catch (e) {
		if (e instanceof InvalidImageError)
			return res.json({ error: 'Invalid image' })
		console.error('uploadAvatar failed:', e)
		return res.status(500).json({ error: 'Failed to upload avatar' })
	}
}

export async function setBio(req: Request, res: Response) {
	const userId = req.userId!
	const { bio } = req.body ?? {}

	if (typeof bio !== 'string')
		return res.status(400).json({ error: 'Missing bio' })

	try {
		const user = await updateBio(userId, bio)
		return res.json(user)
	} catch (e) {
		console.error('setBio failed:', e)
		return res.status(500).json({ error: 'Failed to update bio' })
	}
}

export async function deleteAccount(req: Request, res: Response) {
	const userId = req.userId!
	try {
		await deleteAccountService(userId)
		return res.json({ ok: true })
	} catch (e) {
		console.error('deleteAccount failed:', e)
		return res.status(500).json({ error: 'Failed to delete account' })
	}
}

export async function getUserProfile(req: Request, res: Response) {
	const id = Number(req.params.id)
	if (!isId(id))
		return res.status(400).json({ error: 'Invalid user id' })

	const user = await getPublicProfile(id)
	if (!user)
		return res.status(404).json({ error: 'User not found' })
	return res.json(user)
}

export async function searchUsers(req: Request, res: Response) {
	const userId = req.userId!
	const q = String(req.query.q ?? '')
	return res.json(await searchUsersByUsername(q, userId))
}