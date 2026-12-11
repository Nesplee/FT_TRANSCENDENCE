import { Request, Response } from 'express'
import type { GameMode } from '@prisma/client'
import {
	getPersonalStats, getStatSummary, getAchievements, getLeaderboard, getRanking, getCombinedRanking,
	LEADERBOARD_METRICS, type LeaderboardMetric,
} from './match.service'
import prisma from '../../lib/prisma'
import { isId } from '../../lib/validate'

// Les 2 sections du panneau Statistiques. `?mode=` est obligatoire sur toutes
// les routes de lecture, le front l'envoie toujours (voir LeaderboardModal).
const MODES: GameMode[] = ['SOLO', 'MULTI']

function parseMode(req: Request, res: Response): GameMode | null {
	const mode = String(req.query.mode ?? '').toUpperCase()
	if (!MODES.includes(mode as GameMode)) {
		res.status(400).json({ error: `Invalid mode. Must be one of: ${MODES.join(', ')}` })
		return null
	}
	return mode as GameMode
}

export async function myStats(req: Request, res: Response) {
	const userId = req.userId!
	const mode = parseMode(req, res)
	if (!mode) return
	return res.json(await getPersonalStats(userId, mode))
}

export async function userHistory(req: Request, res: Response) {
	const meId     = req.userId!
	const targetId = Number(req.params.userId)
	if (!isId(targetId))
		return res.status(400).json({ error: 'Invalid user id.' })

	const mode = parseMode(req, res)
	if (!mode) return

	if (targetId !== meId) {
		const friendship = await prisma.friendship.findFirst({
			where: {
				status: 'ACCEPTED',
				OR: [
					{ senderId: meId,     receiverId: targetId },
					{ senderId: targetId, receiverId: meId },
				],
			},
		})
		if (!friendship)
			return res.status(403).json({ error: 'You can only view the history of your friends.' })
	}

	return res.json(await getPersonalStats(targetId, mode))
}

export async function achievements(req: Request, res: Response) {
	return res.json(await getAchievements(req.userId!))
}

export async function statSummary(req: Request, res: Response) {
	const userId = req.userId!
	const mode = parseMode(req, res)
	if (!mode) return
	return res.json(await getStatSummary(userId, mode))
}

export async function leaderboard(req: Request, res: Response) {
	const mode = parseMode(req, res)
	if (!mode) return

	const metric = req.query.metric as string
	if (!metric || !LEADERBOARD_METRICS.includes(metric as LeaderboardMetric))
		return res.status(400).json({ error: `Invalid metric. Must be one of: ${LEADERBOARD_METRICS.join(', ')}` })

	return res.json(await getLeaderboard(metric as LeaderboardMetric, mode))
}

export async function ranking(req: Request, res: Response) {
	const mode = parseMode(req, res)
	if (!mode) return
	return res.json(await getRanking(mode))
}

// Classement public de la home, sans auth : top 10 seulement, pour ne pas exposer
// toute la liste des joueurs. Pas de `?mode=` : un seul classement, solo et multi.
export async function publicRanking(_req: Request, res: Response) {
	return res.json(await getCombinedRanking(MODES, 10))
}
