import { Router } from 'express'
import { register, login, loginVerify, logout, session, verifyEmail, resendVerification, forgotPassword, resetPasswordWithCode } from './auth.controller'
import { rateLimit, byEmail } from '../middleware/rateLimit'

const router = Router()

// Limites de tentatives cap de 15 min.
const FIFTEEN_MIN = 15 * 60_000
const TOO_MANY    = 'Too many attempts. Please wait a few minutes and try again.'

// Protection des attaques de requetes pour les differentes route (Email - User)
const loginByEmail  = rateLimit({ windowMs: FIFTEEN_MIN, max: 10, key: byEmail, message: TOO_MANY })
const verifyByEmail = rateLimit({ windowMs: FIFTEEN_MIN, max: 10, key: byEmail, message: TOO_MANY })
const loginCodeByEmail = rateLimit({ windowMs: FIFTEEN_MIN, max: 10, key: byEmail, message: TOO_MANY })
const resetByEmail  = rateLimit({ windowMs: FIFTEEN_MIN, max: 10, key: byEmail, message: TOO_MANY })

//** Route publique d'API REST
router.post('/register', register)
router.post('/login', loginByEmail, login)
router.post('/login/verify', loginCodeByEmail, loginVerify)
router.post('/logout', logout)
router.post('/verify', verifyByEmail, verifyEmail)
router.post('/resend', resendVerification)
router.post('/forgot', forgotPassword)
router.post('/reset', resetByEmail, resetPasswordWithCode)
router.get('/session', session)


export default router
