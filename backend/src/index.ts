import express, { type Request, type Response, type NextFunction } from 'express';
import { createServer } from 'http';
import path from 'path';
import { randomBytes } from 'crypto';
import { Server } from 'socket.io';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import dotenv from 'dotenv';
import authRoutes from './api/auth/auth';
import userRoutes from './api/users/users';
import authGithubRoutes from './api/auth/auth.github';
import statsRoutes from './api/stats/stats';
import friendsRoutes from './api/friends/friends';
import { socketAuth } from './game/socket/auth';
import { registerGameHandlers } from './game';
import { markOnline, markOffline, isOnline, getSocketIds } from './lib/presence';
import { setIO, emitToUser } from './lib/socketBus'
import { getFriendIds } from './api/friends/friends.service'
import { MailUnavailableError } from './api/auth/mail.service'

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

// JWT_SECRET d'exemple (public) : remplacé par un secret aléatoire pour ce démarrage.
if (/^["'\s]*your_/i.test(process.env.JWT_SECRET ?? '')) {
	process.env.JWT_SECRET = randomBytes(32).toString('hex');
	console.warn('⚠ JWT_SECRET est celui de .env.example : secret aléatoire pour ce démarrage (les sessions sautent au redémarrage). Mettez-en un vrai dans .env (openssl rand -hex 32).');
}

// Pas de secret : on refuse de démarrer, avec un message clair.
if (!process.env.JWT_SECRET) {
	console.error('JWT_SECRET manquant dans .env : arrêt du serveur.');
	process.exit(1);
}
if (process.env.JWT_SECRET.length < 32)
	console.warn('⚠ JWT_SECRET fait moins de 32 caractères : utilisez une valeur aléatoire (openssl rand -hex 32).');

// Garde-fous : une erreur non attrapée laisse au moins une trace dans `make logs`.
process.on('unhandledRejection', (reason) => {
	console.error('[unhandledRejection]', reason);
});
process.on('uncaughtException', (err) => {
	console.error('[uncaughtException]', err);
	// On sort quand même : l'état n'est plus fiable, Docker relance le serveur.
	process.exit(1);
});
const	app = express();
// Ne pas annoncer "Express" dans chaque réponse (voir SECU.md §3.4).
app.disable('x-powered-by');
// Derrière nginx : req.ip = la vraie adresse du client, celle ajoutée par nginx.
app.set('trust proxy', 1);
// Front et API sur la même origine : aucun autre site n'a à lire l'API.
app.use(cors({ origin: false }));
// Corps de requête limités à 10 ko (les nôtres font quelques centaines d'octets).
app.use(express.json({ limit: '10kb' }));
// Range le header Cookie dans req.cookies (le JWT y arrive).
app.use(cookieParser());

const	httpServer = createServer(app);
const	io = new Server(httpServer, {
	// Même raison que pour l'API ci-dessus.
	cors: { origin: false },
	// Messages socket limités à 64 ko (défaut : 1 Mo).
	maxHttpBufferSize: 64 * 1024,
});

setIO(io)

// socketAuth vérifie le cookie : next() sans erreur → le client reçoit 'connect'.
io.use(socketAuth);
io.on('connection', (socket) => {
	console.log('User connected:', socket.data.userId);
	// Présence : le compte est "en ligne" tant qu'il a un socket (voir lib/presence.ts).
	markOnline(socket.data.userId, socket.id);

	// Un seul onglet actif par compte : le dernier connecté gagne, l'ancien reçoit 'session_replaced'.
	// 'replaced' et pas 'revoked' : l'ancien onglet ne doit pas appeler /logout (ça effacerait le cookie partagé).
	for (const oldId of getSocketIds(socket.data.userId)) {
		if (oldId === socket.id) continue;
		const old = io.sockets.sockets.get(oldId);
		if (!old) continue;
		old.emit('session_replaced');
		old.disconnect(true);
	}

	registerGameHandlers(io, socket);

	// Branché AVANT tout await : sinon un socket coupé très vite resterait "en ligne" pour toujours.
	socket.on('disconnect', () => {
		markOffline(socket.data.userId, socket.id);
		console.log('User disconnected:', socket.data.userId);
		if (!isOnline(socket.data.userId)) notifyFriends(socket.data.userId);
	});

	notifyFriends(socket.data.userId);
});

// Prévient les amis (pastille en ligne). Jamais bloquant : une erreur DB est juste loguée.
function notifyFriends(userId: number): void {
	getFriendIds(userId)
		.then(ids => ids.forEach(id => emitToUser(id, 'friend_updated')))
		.catch(err => console.error('notifyFriends failed:', err));
}

app.use('/api/auth', authRoutes);
app.use('/api/auth', authGithubRoutes);
app.use('/api/auth', userRoutes);
app.use('/api/stats', statsRoutes);
app.use('/api/friends', friendsRoutes);

app.get('/health', (_req, res) => {
	res.json({ status: 'ok' });
});

// Erreur non gérée : réponse JSON générique, sans pile (le détail reste dans les logs).
app.use((err: unknown, req: Request, res: Response, _next: NextFunction) => {
	const status = typeof (err as { status?: unknown })?.status === 'number' ? (err as { status: number }).status : 500;
	// La pile seulement : l'objet d'erreur peut contenir des jetons (cas réel : Mailtrap).
	if (status >= 500) console.error(`[http] ${req.method} ${req.path} :`, err instanceof Error ? err.stack : err);
	// Seule exception : mail en panne (503), le message dit de réessayer plus tard.
	res.status(status).json({
		error: err instanceof MailUnavailableError ? err.message
			: status === 413 ? 'Request too large.' : status < 500 ? 'Bad request.' : 'Something went wrong :(',
	});
});

const	PORT = Number(process.env.PORT) || 3000;
const	HOST = process.env.HOST || '0.0.0.0';
httpServer.listen(PORT, HOST, () => {
	// Bannière : prouve dans `make logs` que le serveur tourne sur le code courant.
	console.log('──────────────────────────────────────────────');
	console.log(`  Server running on ${HOST}:${PORT}`);
	console.log(`  Démarré à ${new Date().toISOString()}`);
	console.log('──────────────────────────────────────────────');
});

