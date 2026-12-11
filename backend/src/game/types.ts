import { PlayerStats, StatsRecap } from '../api/stats/match.service'
import type { Unlocked } from '../api/stats/achievements'

export type MatchOutcome = 'CLEARED' | 'WIPED'

export interface LobbyPlayer {
	socketId: string
	userId:   number
	username: string
	ready:    boolean
	sprite:   string | null //selected sprite

	//--- In game.
	alive:    boolean
	avatar:   string | null

	//--- Last pos.
	x?:       number
	y?:       number
}

// Mémoire d'un ennemi pour le score, pendant toute la run (ses PV, eux, vivent dans le monde simulé)
export interface EnemyState {
	//--- The enemy already drop score.
	scored: number

	//--- Already killed (blocking farming between scene)
	killedOnce: boolean
}

export interface Party {
	code:           string
	ownerSocketId:  string

	//--- This id is necessary for checking who's leaving to disconnect other client.
	ownerUserId:    number
	players:        Map<string, LobbyPlayer>
	spritesByUser:  Map<number, string>
	started:        boolean
	enemies:        Map<string, EnemyState>   // enemyId → état

	//-- States in games (SYNC)
	objectStates:   Map<string, boolean> // Lever, Switch, Chest
	boxPositions:   Map<string, { x: number; y: number }>
	boxOwners:      Map<string, { socketId: string; until: number }> //who's pushing the box
	positions:      Map<number, { x: number; y: number }> // Last positions of players by IDs
	// Butins déjà comptés dans les stats pendant la run (ids), et sources (ennemis déjà tués) dont le butin ne
	creditedDrops:        Set<string>
	worthlessLootSources: Set<string>
	emptyTimer?:    ReturnType<typeof setTimeout>  // délai de grâce avant suppression (voir plus bas)
	// Timer de respawn de chaque joueur à terre : annulé si la partie finit ou s'il se déconnecte.
	respawnFunctionBySocket: Map<string, ReturnType<typeof setTimeout>>
	currentZone:    string
	// Stats de la RUN en cours (zone -> userId -> compteurs). Survit aux wipes, vidé au village ou chez la princesse.
	stats:          Map<string, Map<number, PlayerStats>>
	// Stats des joueurs PARTIS pendant la run (déjà enregistrés, voir recordLeaver) : gardées pour l'affichage.
	leftStats:      Map<string, Map<number, PlayerStats>>
	wipedThisRun:   boolean
	// Récap 'CLEARED' gardé jusqu'à ce que HouseScene le réclame (après la cinématique).
	pendingRecap?:  StatsRecap
	// Paliers de succès franchis par la run CLEARED
	pendingUnlocks?: Map<number, Unlocked[]>
	runStartedAt:   number
	clearTimeMs?:   number
	// Garde pour finishMatch : une seule fin de partie enregistrée.
	matchEnding:    boolean
	hasKey:         boolean
	roster:         { userId: number; username: string; sprite: string }[]
	sceneReadyUserIds: Set<number>
	// Chat de la party (FEED_MAX messages max), renvoyé à chaque arrivant.
	feed:           ChatEntry[]
	// Départ en attente, par userId (voir 'disconnect') : sursis pour ne pas annoncer "X a quitté" à chaque F5.
	leaveTimers:    Map<number, ReturnType<typeof setTimeout>>
	//invitations a la party
	invitedUserIds: Set<number>
	memberUserIds:  Set<number>

	sim?: import('./sim/session').SimSession
	playerHp: Map<number, number>
	// Joueurs à terre → heure de leur respawn. Par COMPTE : un F5 ne doit pas ressusciter.
	respawnTimeByUser: Map<number, number>
	// Progression de la run (ex. 'dungeon10Cleared' : plus de steelix). Vidé comme la clé.
	flags: Set<string>
}

//--- Chat

// Un message écrit par un joueur.
export interface ChatEntry {
	id:       string
	channel:  ChatChannel
	ts:       number
	userId:   number
	username: string
	text:     string
}

export type ChatChannel = 'global' | 'party'
