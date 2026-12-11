import { Router } from 'express'
import { myStats, userHistory, statSummary, achievements, leaderboard, ranking, publicRanking } from './stats.controller'
import { authMiddleware } from '../middleware/auth.middleware'

const router = Router()

router.get('/public/ranking', publicRanking)
router.get('/me', authMiddleware, myStats)
router.get('/summary', authMiddleware, statSummary)
router.get('/achievements', authMiddleware, achievements)
router.get('/leaderboard', authMiddleware, leaderboard)
router.get('/ranking', authMiddleware, ranking)
router.get('/history/:userId', authMiddleware, userHistory)

export default router
