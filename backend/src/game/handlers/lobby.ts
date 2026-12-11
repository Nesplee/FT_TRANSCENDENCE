import { isInt, isStr } from '../../lib/validate'
import { getAvatar } from '../../api/users/users.service'
import { isBlockedBetween } from '../../api/friends/friends.service'
import { isOnline } from '../../lib/presence'
import { emitToUser } from '../../lib/socketBus'
import { combinedFeed } from '../party/feed'
import { armRespawn, markPlayerDead } from '../party/death'
import { leaveCurrentParty } from '../party/lifecycle'
import { createStorySession } from '../sim/session'
import { PLAYER_MAX_HP } from '../../sim/entities/players/player'
import { awaitingRestart, generateCode, getPartyBySocket, hasLaunched, isPlaying, lobbySnapshot, parties } from '../state'
import { getOrInitStats } from '../party/stats'
import { Party } from '../types'
import { socketRateLimiter } from '../socket/rateLimit'
import { Ctx } from './context'

const inviteLimiter = socketRateLimiter(60_000, 10)

// rejoin_game : annule les minuteries lancées par son 'disconnect' (connection.ts), sinon il partirait alors qu'il est là.
function cancelLeaveTimers(party: Party, userId: number): void {
	// leaveTimers : une minuterie par JOUEUR. Si elle sonne, ce joueur est parti.
	const pendingLeave = party.leaveTimers.get(userId)
	if (pendingLeave) {
		clearTimeout(pendingLeave)
		party.leaveTimers.delete(userId)
	}

	// emptyTimer : lancée quand le dernier joueur s'est déconnecté (la party serait supprimée) : on est revenu à temps.
	if (party.emptyTimer) {
		clearTimeout(party.emptyTimer)
		party.emptyTimer = undefined
	}
}

export function registerLobbyHandlers(ctx: Ctx): void {
	const { io, socket, userId, username, on } = ctx

	// Crée la party, stockée sur le serveur, avec ce joueur comme hôte.
	on('create_party', () => {
		// Si il était déjà dans une party, on l'en sort
		leaveCurrentParty(io, socket)

		const code: string  = generateCode()
		// Rangée dans parties (Map code → party, voir state.ts) : retrouvée ensuite avec parties.get(code).
		const party: Party  = {
			code,
			ownerSocketId:  socket.id,
			ownerUserId:    userId,
			players:        new Map(),
			spritesByUser:  new Map(),
			started:        false,
			enemies:        new Map(),
			objectStates:   new Map(),
			boxPositions:   new Map(),
			boxOwners:      new Map(),
			positions:      new Map(),
			playerHp:       new Map(),
			respawnTimeByUser: new Map(),
			flags:          new Set(),
			respawnFunctionBySocket: new Map(),
			currentZone:    'MainScene',
			stats:          new Map(),
			creditedDrops:        new Set(),
			worthlessLootSources: new Set(),
			leftStats:      new Map(),
			wipedThisRun:   false,
			matchEnding:    false,
			hasKey:         false,
			runStartedAt:   0,
			roster:         [],
			sceneReadyUserIds: new Set(),
			feed:           [], // l'historique de la partie
			leaveTimers:    new Map(),
			invitedUserIds: new Set(),
			memberUserIds:  new Set([userId]),
		}
		party.players.set(socket.id, { socketId: socket.id, userId, username, ready: false, alive: true, sprite: null, avatar: socket.data.avatar ?? null })
		parties.set(code, party)

		// socket.join = rejoindre la "room" Socket.IO (groupe de sockets qui reçoivent les mêmes messages)
		socket.join(code)

		// Reçu par Lobby.tsx.
		socket.emit('party_created', { code })
		// lobbySnapshot : seulement ce que le lobby affiche (code, hôte, joueurs), pas les infos privées.
		io.to(code).emit('lobby_update', lobbySnapshot(party))
		// L'historique du chat (chatStore.ts).
		socket.emit('feed_history', { entries: combinedFeed(party) })
	})

	// Un joueur rejoint une party avec un code
	on('join_party', ({ code }: { code: string }) => {
		if (typeof code !== 'string') return
		const party = parties.get(code.toUpperCase())

		if (!party || !(party.invitedUserIds.has(userId) || party.memberUserIds.has(userId)))
			return socket.emit('party_error', { message: 'Party not found' })
		if (hasLaunched(party))
			return socket.emit('party_error', { message: 'The game has already started.' })
		if (party.players.size >= 4)
			return socket.emit('party_error', { message: 'Party is full (max. 4 players)' })

		// F5 au lobby : on annule son sursis de départ (3 s).
		const pendingLeave = party.leaveTimers.get(userId)
		if (pendingLeave) {
			clearTimeout(pendingLeave)
			party.leaveTimers.delete(userId)
		}

		leaveCurrentParty(io, socket)

		// Déjà dans la party avec un autre onglet : l'ancien est retiré (remplacé comme hôte si besoin), puis coupé.
		const stalePlayer = Array.from(party.players.values()).find(p => p.userId === userId)
		if (stalePlayer) {
			party.players.delete(stalePlayer.socketId)
			if (party.ownerSocketId === stalePlayer.socketId)
				party.ownerSocketId = socket.id
			const staleSocket = io.sockets.sockets.get(stalePlayer.socketId)
			if (staleSocket) {
				// L'ancien onglet affiche "Open in another tab" (SessionReplaced.tsx). Pas 'session_revoked' : il appellerait
				// /logout et effacerait le cookie du nouvel onglet aussi.
				staleSocket.emit('session_replaced')
				staleSocket.disconnect(true)
			}
		}

		party.players.set(socket.id, { socketId: socket.id, userId, username, ready: false, alive: true, sprite: null, avatar: socket.data.avatar ?? null })
		socket.join(code.toUpperCase())

		// 2e condition : l'ancien hôte a pu être retiré par un disconnect.
		if (party.ownerUserId === userId || !party.players.has(party.ownerSocketId)) {
			party.ownerSocketId = socket.id
			party.ownerUserId   = userId
		}

		party.invitedUserIds.delete(userId)
		// Set : pas de doublon possible.
		party.memberUserIds.add(userId)
		// Le nouveau reçoit l'historique du chat (chatStore.ts).
		socket.emit('feed_history', { entries: combinedFeed(party) })

		// Met à jour le lobby de tous (lobbySnapshot : voir create_party).
		io.to(party.code).emit('lobby_update', lobbySnapshot(party))
	})

	on('select_character', ({ sprite }: { sprite: string }) => {
		const party = getPartyBySocket(socket.id)
		if (!party || party.started) return
		const player = party.players.get(socket.id)
		// Regex : seulement lettres, chiffres, tirets. Sinon un tricheur pourrait envoyer "<script>..." comme sprite.
		if (!player || !isStr(sprite, 32) || !/^[a-z0-9-]+$/.test(sprite)) return

		// player.sprite : renvoyé aux navigateurs (lobbySnapshot). spritesByUser : gardé par le serveur pour la partie.
		player.sprite = sprite
		party.spritesByUser.set(userId, sprite)

		player.ready  = false
		io.to(party.code).emit('lobby_update', lobbySnapshot(party))
	})

	on('update_avatar', async () => {
		const avatar = await getAvatar(userId)
		socket.data.avatar = avatar

		const party = getPartyBySocket(socket.id)
		if (!party) return
		const player = party.players.get(socket.id)
		if (!player) return

		player.avatar = avatar
		io.to(party.code).emit('lobby_update', lobbySnapshot(party))
	})

	// Quitter le lobby (Lobby.tsx). En jeu, c'est 'leave_party' (connection.ts).
	on('leave_lobby', () => {
		const party = getPartyBySocket(socket.id)
		if (!party || party.started) return
		leaveCurrentParty(io, socket)
	})

	on('invite_to_party', async ({ toUserId }: { toUserId: number }) => {
		const party = getPartyBySocket(socket.id)
		if (!party || hasLaunched(party))
			return

		// Id valide, et pas soi-même.
		if (!isInt(toUserId, 1, 2147483647) || toUserId === userId)
			return

		// Max 10 invitations par minute.
		if (!inviteLimiter(userId))
			return socket.emit('invite_error', { message: 'Too many invites. Please wait a moment.' })

		if (party.players.size >= 4)
			return socket.emit('invite_error', { message: 'Party is full (max. 4 players)' })

		if (await isBlockedBetween(userId, toUserId))
			return socket.emit('invite_error', { message: "You can't invite this player." })

		if (Array.from(party.players.values()).some(p => p.userId === toUserId))
			return socket.emit('invite_error', { message: 'This player is already in the party.' })

		if (!isOnline(toUserId))
			return socket.emit('invite_error', { message: 'This player is offline.' })

		if (isPlaying(toUserId))
			return socket.emit('invite_error', { message: 'This player is currently in a game.' })

		if (party.invitedUserIds.has(toUserId))
			return

		party.invitedUserIds.add(toUserId)

		// À TOUS les sockets de ce joueur : il peut avoir plusieurs onglets ouverts sur le menu.
		emitToUser(toUserId, 'party_invite', {
			code:         party.code,
			fromUserId:   userId,
			fromUsername: username,
		})
	})

	on('decline_party_invite', ({ toUserId, code }: { toUserId: number; code: string }) => {
		if (!isInt(toUserId, 1, 2147483647) || !isStr(code, 8)) return

		const party = parties.get(code)
		if (!party?.invitedUserIds.has(userId)) return
		party.invitedUserIds.delete(userId)
		if (!Array.from(party.players.values()).some(p => p.userId === toUserId)) return

		emitToUser(toUserId, 'party_invite_declined', { byUsername: username, code })
	})

	// Prêt seulement si son perso est choisi.
	on('player_ready', ({ ready }: { ready: boolean }) => {
		const party  = getPartyBySocket(socket.id)
		if (!party) return
		const player = party.players.get(socket.id)
		if (!player) return

		if (ready && !player.sprite) return

		player.ready = ready === true
		io.to(party.code).emit('lobby_update', lobbySnapshot(party))
	})

	// L'hôte lance la partie (tout le monde a un perso et est prêt).
	on('start_game', () => {
		const party = getPartyBySocket(socket.id)
		if (!party) return
		if (party.started || awaitingRestart(party)) return
		if (party.ownerSocketId !== socket.id)
			return socket.emit('party_error', { message: 'Only the party owner can start.' })

		const allChosen = Array.from(party.players.values()).every(p => p.sprite)
		if (!allChosen)
			return socket.emit('party_error', { message: 'Everyone must pick a character' })

		const allReady = party.players.size === 1
			|| Array.from(party.players.values()).every(p => p.ready)
		if (!allReady)
			return socket.emit('party_error', { message: 'Everyone must be ready' })

		console.log(`start_game: ${party.code}, ${party.players.size} joueur(s) : ${Array.from(party.players.values()).map(p => p.username).join(', ')}`)

		party.started = true

		// Roster = la liste FIGÉE des joueurs de la partie. Doit être rempli
		// AVANT createStorySession, qui le lit pour placer les joueurs.
		party.roster = Array.from(party.players.values()).map(p => ({
			userId: p.userId, username: p.username, sprite: p.sprite ?? 'finn',
		}))
		createStorySession(party, 'MainScene')

		party.players.forEach(p => getOrInitStats(party, p.userId))

		// On envoie à tout le monde la liste des joueurs pour qu'ils puissent créer les sprites
		io.to(party.code).emit('game_start', {
			code: party.code,
			players: Array.from(party.players.values()).map(p => ({
				socketId: p.socketId,
				username: p.username,
				userId:   p.userId,
				sprite:   p.sprite,
				avatar:   p.avatar,
			})),
		})
	})

	on('scene_ready', () => {
		const party = getPartyBySocket(socket.id)
		if (!party?.started) return

		party.sceneReadyUserIds.add(userId)
		io.to(party.code).emit('scene_ready_progress', {
			ready: party.sceneReadyUserIds.size,
			total: party.roster.length,
		})

		if (party.sceneReadyUserIds.size >= party.roster.length) {
			io.to(party.code).emit('all_players_ready')
		}
	})

	on('rejoin_game', ({ code }: { code: string }) => {
		if (typeof code !== 'string') return
		const party = parties.get(code.toUpperCase())
		if (!party) return
		// !party.started est normalement synonyme de "pas de partie à
		// rejoindre", SAUF sur l'écran game over (voir awaitingRestart).
		if (!party.started && !awaitingRestart(party)) return

		if (!party.roster.some(r => r.userId === userId)) return

		cancelLeaveTimers(party, userId)

		if (party.ownerUserId === userId) party.ownerSocketId = socket.id

		const oldPlayer = Array.from(party.players.values()).find(p => p.userId === userId)
		if (oldPlayer) {
			party.players.delete(oldPlayer.socketId)
			// Il attendait son respawn sur l'ancien socket : timer annulé ET retiré (sinon on le croirait encore à terre).
			const respawnFunction = party.respawnFunctionBySocket.get(oldPlayer.socketId)
			if (respawnFunction) {
				clearTimeout(respawnFunction)
				party.respawnFunctionBySocket.delete(oldPlayer.socketId)
			}

			const staleSocket = io.sockets.sockets.get(oldPlayer.socketId)
			if (staleSocket) {
				staleSocket.emit('session_replaced')
				staleSocket.disconnect(true)
			}
		}
		// Dernière position connue du serveur (mise à jour par player_move).
		const savedPosition = party.positions.get(userId)
		// respawnTimeByUser : l'heure (ms) où il pourra réapparaître.
		const respawnTime = party.started ? party.respawnTimeByUser.get(userId) : undefined
		party.players.set(socket.id, {
			socketId: socket.id,
			userId,
			username,
			ready:    true,
			alive:    respawnTime === undefined,
			sprite:   party.spritesByUser.get(userId) ?? 'finn',
			avatar:   socket.data.avatar ?? null,
			// 2 onglets : position de l'ancien onglet. F5 : l'ancien est déjà
			// supprimé par 'disconnect', on prend la dernière position connue.
			x: oldPlayer?.x ?? savedPosition?.x,
			y: oldPlayer?.y ?? savedPosition?.y,
		})
		socket.join(code.toUpperCase())

		// Après un F5 il est encore dans le monde simulé. Il n'en sort que s'il
		// revient APRÈS le sursis (vrai départ, removePlayer dans connection.ts) :
		// le roster le laisse quand même revenir, on le remet alors dans le monde.
		const world = party.sim?.world
		// Tué par la sim PENDANT son sursis de déconnexion : markPlayerDead avait été sauté (plus de socket), on l'applique maintenant.
		const diedWhileAway = party.started && respawnTime === undefined && world?.players.get(userId)?.alive === false
		if (world && !world.players.has(userId)) {
			const hp = respawnTime !== undefined ? 0 : party.playerHp.get(userId) || PLAYER_MAX_HP
			world.addPlayer(userId, hp, PLAYER_MAX_HP)
		}
		if (diedWhileAway) markPlayerDead(io, party, socket.id)
		// Le joueur est-il à terre ? On relit respawnTimeByUser ici car markPlayerDead (juste au-dessus) a pu l'y ajouter.
		// respawnTime ne suffit pas : il a été lu AVANT cet appel.
		const respawnTimeNow = party.started ? party.respawnTimeByUser.get(userId) : undefined

		const playerList = Array.from(party.players.values()).map(p => ({
			socketId: p.socketId,
			username: p.username,
			userId:   p.userId,
			sprite:   p.sprite,
			x:        p.x,
			y:        p.y,
			down:     party.started && party.respawnTimeByUser.has(p.userId),
		}))

		const roster = party.roster.map(r => ({
			userId: r.userId, username: r.username,
			sprite: party.spritesByUser.get(r.userId) ?? r.sprite,
		}))

		// Vivant : respawnInMs reste undefined.
		// Mort : temps qui reste avant son respawn (jamais négatif).
		let respawnInMs: number | undefined = undefined
		if (respawnTimeNow !== undefined)
			respawnInMs = Math.max(0, respawnTimeNow - Date.now())
		// Déjà mort AVANT ce rejoin : on relance sa fonction de respawn avec ce temps, et on dit à tous qu'il est à terre.
		// (Mort pendant son absence : markPlayerDead juste au-dessus l'a déjà fait.)
		if (respawnTime !== undefined) {
			armRespawn(io, party, socket.id, respawnInMs!)
			io.to(party.code).emit('player_down', { socketId: socket.id })
		}

		socket.emit('game_rejoined', {
			dead: respawnTimeNow !== undefined,
			respawnInMs,
			players: playerList,
			selfSocketId: socket.id,
			roster,
			isHost: party.ownerUserId === userId,
			currentZone: party.currentZone,
			gameOver: awaitingRestart(party),
		})

		socket.emit('feed_history', { entries: combinedFeed(party) })

		if (party.hasKey) socket.emit('key_state', { hasKey: true })

		socket.to(party.code).emit('players_updated', { players: playerList })
	})
}
