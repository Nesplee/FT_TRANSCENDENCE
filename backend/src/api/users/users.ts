import { Router } from 'express'
import { completeTutorial, completeWelcome, setAvatar, uploadAvatar, setBio, getUserProfile, searchUsers, deleteAccount } from './users.controller'
import { authMiddleware } from '../middleware/auth.middleware'
import { rateLimit, byUser } from '../middleware/rateLimit'
import { avatarUpload } from '../middleware/upload'

const router = Router()

const SIXTY_SEC   = 60_000
const FIFTEEN_MIN = 15 * 60_000
const TOO_MANY    = 'Too many attempts. Please wait a few minutes and try again.'

const searchByUser    = rateLimit({ windowMs: SIXTY_SEC, max: 60, key: byUser, message: TOO_MANY })
const uploadByUser    = rateLimit({ windowMs: FIFTEEN_MIN, max: 10, key: byUser, message: TOO_MANY })
const setAvatarByUser = rateLimit({ windowMs: FIFTEEN_MIN, max: 20, key: byUser, message: TOO_MANY })
const bioByUser       = rateLimit({ windowMs: FIFTEEN_MIN, max: 20, key: byUser, message: TOO_MANY })
const tutorialByUser  = rateLimit({ windowMs: FIFTEEN_MIN, max: 20, key: byUser, message: TOO_MANY })
const welcomeByUser   = rateLimit({ windowMs: FIFTEEN_MIN, max: 20, key: byUser, message: TOO_MANY })

router.post('/tutorial/done', authMiddleware, tutorialByUser, completeTutorial)
router.post('/welcome/done', authMiddleware, welcomeByUser, completeWelcome)
router.put('/avatar', authMiddleware, setAvatarByUser, setAvatar)
router.post('/avatar/upload', authMiddleware, uploadByUser, avatarUpload, uploadAvatar)
router.patch('/bio', authMiddleware, bioByUser, setBio)
router.delete('/account', authMiddleware, deleteAccount)
router.get('/users/:id', authMiddleware, getUserProfile)
router.get('/search', authMiddleware, searchByUser, searchUsers)

export default router
