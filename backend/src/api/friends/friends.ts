import { Router } from 'express'
import { list, request, accept, remove, block, unblock } from './friends.controller'
import { authMiddleware } from '../middleware/auth.middleware'
import { rateLimit, byUser } from '../middleware/rateLimit'

const router = Router()

// Tout est authentifié : une relation n'existe que du point de vue de celui
// qui la consulte (voir getFriendLists).
router.get('/',              authMiddleware, list)
// Limite aussi l'énumération des pseudos (« No such user » vs demande créée).
const requestByUser = rateLimit({ windowMs: 60_000, max: 30, key: byUser, message: 'Too many requests. Please wait a minute.' })
router.post('/request',      authMiddleware, requestByUser, request)
router.post('/:id/accept',   authMiddleware, accept)
router.delete('/:id',        authMiddleware, remove)
router.post('/:id/block',    authMiddleware, block)
router.post('/:id/unblock',  authMiddleware, unblock)

export default router
