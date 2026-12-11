import { isNum, isPlainObject, isStr, jsonSize } from '../../lib/validate'
import { BOX_LEASE_MS, MAX_RELAY_JSON, MAX_TRACKED_OBJECTS, NON_STAT_ZONES } from '../constants'
import { finishMatch, recordRun } from '../party/lifecycle'
import { SIMULATED_SCENES } from '../../sim/story'
import { createStorySession, stopSim } from '../sim/session'
import { getPartyBySocket } from '../state'
import { getOrInitStats, resetRunLoot, runTotals } from '../party/stats'
import { Ctx } from './context'

// tout ce qui touche au monde: changement de salle, caisses, coffres/leviers/portes, cle.
export function registerWorldHandlers(ctx: Ctx): void {
	const { io, socket, userId, on } = ctx

	on('scene_change', ({ scene, data }: { scene: string; data?: Record<string, unknown> }, ack?: (ok: boolean) => void) => {
		const party = getPartyBySocket(socket.id)
		if (!party) return

		if (!isStr(scene, 32) || !SIMULATED_SCENES.has(scene)) return
		if (data !== undefined && (!isPlainObject(data) || jsonSize(data) > MAX_RELAY_JSON)) return
		if (!party.started && party.roster.length === 0) return
		if (data?.fromDungeon5 === true && party.currentZone !== 'Dungeon5Scene') return
		if (data?.fromDungeon12 === true && party.currentZone !== 'Dungeon12Scene') return

		// ack = la fonction que le client a envoyer avec son emit, il attend la reponse
		// avant de lancer son fondu noir. frontend/src/game/network/GameSync.ts:426 (requestSceneChange)
		if (party.sim && party.started && scene !== party.currentZone
			&& !party.sim.world.level.canTransition(userId, scene)) return ack?.(false)
		ack?.(true)

		// on garde si la partie etait deja lancer AVANT de mettre started a true plus bas.
		// si elle l'etait pas (restart apres game over) on recree le monde plus bas.
		const wasStarted = party.started

		if ((data?.fromDungeon12 === true || data?.fromDungeon5 === true) && party.matchEnding) return

		// Restart après game over = un scene_change : il relance la partie (started = true), sinon l'autre joueur
		// ne recevrait jamais 'scene_changed' et resterait bloqué sur le game over.
		party.started = true

		socket.to(party.code).emit('scene_changed', { scene, data })

		const enteringNewZone = scene !== party.currentZone
		if (enteringNewZone) {
			// le client recree les coffres/leviers/portes a zero a chaque visite,
			// donc on vide leur etat ici aussi, sinon un coffre neuf serait deja ouvert.
			party.objectStates.clear()
			// Pareil pour les caisses : le client les recrée à leur position de départ.
			party.boxPositions.clear()
			party.boxOwners.clear()
			party.positions.clear()
		}

		party.currentZone = scene

		if (enteringNewZone || !wasStarted) {
			// a chaque changement de salle
			stopSim(party)
			// Village ou fin de run : tout le monde repart avec ses PV max.
			const runEnd = scene === 'HouseScene' && (data?.fromDungeon5 === true || data?.fromDungeon12 === true)
			if (scene === 'MainScene' || runEnd) party.playerHp.clear()
			createStorySession(party, scene)
		}

		if (scene === 'MainScene') {
			recordRun(party, 'WIPED')
			party.stats     = new Map()
			party.leftStats = new Map()
			if (enteringNewZone) party.enemies.clear()
			resetRunLoot(party)
			party.wipedThisRun = false
			party.pendingRecap = undefined
			party.pendingUnlocks = undefined
			party.runStartedAt = 0
			party.clearTimeMs  = undefined
			party.flags.clear()
			if (party.hasKey) {
				party.hasKey = false
				io.to(party.code).emit('key_state', { hasKey: false })
			}
		} else if (party.runStartedAt === 0 && !NON_STAT_ZONES.has(scene)) {
			party.runStartedAt = Date.now()
		}

		party.players.forEach(p => getOrInitStats(party, p.userId))

		if (scene === 'HouseScene' && (data?.fromDungeon5 === true || data?.fromDungeon12 === true))
			finishMatch(io, party, 'CLEARED')
	})

	// Bail (Party.boxOwners) : si un AUTRE client pousse déjà cette caisse, ce mouvement est ignoré et l'émetteur
	// reçoit la vraie position. Sinon deux joueurs se renverraient la caisse sans fin.
	on('box_moved', ({ boxId, x, y }: { boxId: string; x: number; y: number }) => {
		const party = getPartyBySocket(socket.id)
		if (!party?.started) return
		if (!isStr(boxId) || !isNum(x) || !isNum(y)) return
		if (!party.boxPositions.has(boxId) && party.boxPositions.size >= MAX_TRACKED_OBJECTS) return

		// performance.now() et pas Date.now() : l'heure de l'ordi peut sauter (resync), pas celle-ci, donc le bail reste juste.
		const now   = performance.now()
		const owner = party.boxOwners.get(boxId)
		if (owner && owner.socketId !== socket.id && owner.until > now) {
			const stored = party.boxPositions.get(boxId)
			if (stored) socket.emit('box_update', { boxId, x: stored.x, y: stored.y, ownerId: owner.socketId })
			return
		}

		// le serveur verifie la poussee (vitesse, murs, distance du joueur).
		// si c'est refuser on renvoie la vraie position just a celui qui pousse.
		if (party.sim && !party.sim.world.commandBox(userId, boxId, x, y)) {
			const real = party.sim.world.boxAt(boxId)
			if (real) socket.emit('box_update', { boxId, x: real.x, y: real.y, ownerId: owner?.socketId ?? socket.id })
			return
		}

		party.boxOwners.set(boxId, { socketId: socket.id, until: now + BOX_LEASE_MS })
		// on garde la position pour la renvoyer a ceux qui arrivent apres (request_object_states).
		party.boxPositions.set(boxId, { x, y })
		socket.to(party.code).emit('box_update', { boxId, x, y, ownerId: socket.id })
	})

	// le client dit just ce qu'il veut faire (ouvrir un coffre, tirer un levier).
	// c'est le serveur qui verifie (interact) et qui envoie le resultat a tlm.
	on('object_state', ({ id, value }: { id: string; value: boolean }) => {
		const party = getPartyBySocket(socket.id)
		if (!party?.started || !isStr(id) || typeof value !== 'boolean') return
		if (party.sim) party.sim.world.level.interact(userId, id, value)
	})

	// le client a fini de charger sa nouvelle salle.
	// playerArrived: avant ca le serveur ignore ses positions car elles viennent encore de l'ancienne salle (pendant le fondu).
	on('scene_arrived', () => {
		const party = getPartyBySocket(socket.id)
		party?.sim?.world.playerArrived(userId)
	})

	on('request_story_state', () => {
		const party = getPartyBySocket(socket.id)
		const sim = party?.sim
		if (!party || !sim) { socket.emit('story_state', { sim: false }); return }
		const w = sim.world
		socket.emit('story_state', {
			sim: true, scene: sim.scene,
			enemies: Array.from(w.enemies.values()).map(e => ({
				enemyId: e.id, idx: e.index, kind: e.kind, x: e.body.x, y: e.body.y, hp: e.hp, maxHp: e.maxHp, speed: e.speed,
			})),
			drops: Array.from(w.drops.values()).map(d => ({ dropId: d.id, x: d.x, y: d.y, type: d.type })),
			hp: w.players.get(userId)?.hp,
			coins: runTotals(party, userId).coinsCollected,
			mounts: Array.from(w.level.mounts.values()).map(l => ({ id: l.id, x: l.x, y: l.y, ridden: l.rider !== null })),
			mountedId: w.players.get(userId)?.mount ?? undefined,
			cutscene: w.level.cutsceneState() ?? undefined,
		})
	})

	// le client a fini de construire sa salle, on lui renvoie a lui seul
	// l'etat des portes/coffres/leviers et la position des caisses.
	on('request_object_states', () => {
		const party = getPartyBySocket(socket.id)
		if (!party) return
		socket.emit('object_states', {
			states:       Object.fromEntries(party.objectStates),
			boxPositions: Object.fromEntries(party.boxPositions),
		})
	})
}
