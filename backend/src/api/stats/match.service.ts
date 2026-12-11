import prisma from '../../lib/prisma'
import type { MatchResult, GameMode, Prisma } from '@prisma/client'
import { segmentScore, timeBonus } from './score'
import { newlyUnlocked, progress, type Totals, type Unlocked } from './achievements'

export interface PlayerStats {
	damageDealt:		number
	heartsCollected:	number
	coinsCollected:		number
	enemiesKilled:		number
	deaths:				number
	// Sous-scores calculés en mémoire (voir score.ts), non persistés : ils entrent dans MatchStat.score.
	killScore:			number
	damageScore:		number
}

export const EMPTY_TOTALS: PlayerStats = {
	damageDealt: 0, heartsCollected: 0, coinsCollected: 0, enemiesKilled: 0, deaths: 0,
	killScore: 0, damageScore: 0,
}

function	addStats(a: PlayerStats, b: PlayerStats): PlayerStats {
	return {
		damageDealt: a.damageDealt + b.damageDealt,
		heartsCollected: a.heartsCollected + b.heartsCollected,
		coinsCollected: a.coinsCollected + b.coinsCollected,
		enemiesKilled: a.enemiesKilled + b.enemiesKilled,
		deaths: a.deaths + b.deaths,
		killScore: a.killScore + b.killScore,
		damageScore: a.damageScore + b.damageScore,
	}
}
function sumZones(statByZone: Map<string, Map<number, PlayerStats>>): Map<number, PlayerStats> {
	const perUser = new Map<number, PlayerStats>()
	for (const byUser of statByZone.values())
		for (const [userId, s] of byUser)
			perUser.set(userId, addStats(perUser.get(userId) ?? { ...EMPTY_TOTALS }, s))
	return perUser
}

// Score complet posé sur la 1re ligne de zone du joueur, 0 sur les autres : la somme reste juste.
function toRows(
	statByZone:		Map<string, Map<number, PlayerStats>>,
	scoreByUser:	Map<number, number>,
	contextOnly:	boolean,
) {
	const scoreLeft = new Map(scoreByUser)
	return Array.from(statByZone.entries()).flatMap(([zone, byUser]) =>
		Array.from(byUser.entries()).map(([userId, s]) => {
			const score = scoreLeft.get(userId) ?? 0
			scoreLeft.set(userId, 0)
			return {
				zone, userId, contextOnly,
				damageDealt:     s.damageDealt,
				heartsCollected: s.heartsCollected,
				coinsCollected:  s.coinsCollected,
				enemiesKilled:   s.enemiesKilled,
				deaths:          s.deaths,
				score,
			}
		}),
	)
}

// Enregistre un segment de run (bonus de temps si CLEARED).
// `teammates` : affichés dans l'historique seulement, sans mise à jour de Stat.
export async function recordMatch(
	statByZone:	Map<string, Map<number, PlayerStats>>,
	result:		MatchResult,
	mode:		GameMode,
	clearTimeMs?: number,
	startedAt?:	Date,
	teammates?:	Map<string, Map<number, PlayerStats>>,
) {
		const	bonus = result === 'CLEARED' ? timeBonus(clearTimeMs ?? 0) : 0

		const	scoreByUser = new Map<number, number>()
		for (const [userId, s] of sumZones(statByZone))
			scoreByUser.set(userId, segmentScore(s, bonus))

		const	rows = toRows(statByZone, scoreByUser, false)
		const	participantIds = [...new Set(rows.map(r => r.userId))]

		// Un joueur qui a déjà une vraie ligne est écarté : le doublon violerait l'unicité matchId/userId/zone.
		if (teammates) {
			const teamScores = new Map<number, number>()
			for (const [userId, s] of sumZones(teammates))
				teamScores.set(userId, segmentScore(s, 0))
			rows.push(...toRows(teammates, teamScores, true).filter(r => !participantIds.includes(r.userId)))
		}

		// Une seule transaction ; un compte supprimé pendant la run est écrit anonymisé (sinon la clé étrangère casse tout).
		const	allIds = [...new Set(rows.map(r => r.userId))]
		const	write = () => prisma.$transaction(async tx => {
			const	alive  = new Set((await tx.user.findMany({
				where:  { id: { in: allIds } },
				select: { id: true },
			})).map(u => u.id))
			const	safeRows = rows.map(({ userId, ...r }) => alive.has(userId)
				? { ...r, userId }
				: { ...r, userId: null, deletedUserId: userId })

			const	aliveIds = participantIds.filter(id => alive.has(id))
			const	before = new Map<number, Totals>()
			for (const userId of aliveIds)
				before.set(userId, await getTotals(tx, userId))

			const	match = await tx.match.create({
				data: {
					mode,
					result,
					startedAt: startedAt ?? new Date(),
					endedAt: new Date(),
					clearTimeMs: result === 'CLEARED' ? (clearTimeMs ?? null) : null,
					stats: {create: safeRows},
				},
			})

			const	unlocked = new Map<number, Unlocked[]>()
			for (const userId of aliveIds) {
				await bumpModeStat(tx, userId, mode, result, scoreByUser.get(userId) ?? 0)
				unlocked.set(userId, newlyUnlocked(before.get(userId)!, await getTotals(tx, userId)))
			}
			return { match, unlocked }
		})

		// Compte supprimé entre la lecture et l'écriture : on rejoue une fois, la relecture l'anonymise.
		try {
			return await write()
		} catch (err) {
			if (!isForeignKeyError(err)) throw err
			return write()
		}
}

// Totaux des succès : ennemis tués (hors lignes contextOnly) et donjons terminés (victoires, deux modes).
export async function getTotals(db: Prisma.TransactionClient | typeof prisma, userId: number): Promise<Totals> {
	// Séquentiel : une transaction interactive n'a qu'une connexion.
	const kills = await db.matchStat.aggregate({ where: { userId, contextOnly: false }, _sum: { enemiesKilled: true } })
	const wins  = await db.stat.aggregate({ where: { userId }, _sum: { wins: true } })
	return { kills: kills._sum.enemiesKilled ?? 0, dungeons: wins._sum.wins ?? 0 }
}

export async function getAchievements(userId: number) {
	return progress(await getTotals(prisma, userId))
}

// P2003 (match.create) ou P2010 ($executeRaw) : dans les deux cas le code Postgres 23503.
function isForeignKeyError(err: unknown): boolean {
	const e = err as { code?: string, meta?: { driverAdapterError?: { cause?: { originalCode?: string } } } }
	return e?.code === 'P2003' || e?.meta?.driverAdapterError?.cause?.originalCode === '23503'
}

// GREATEST() côté base : deux runs finies en même temps ne peuvent pas écraser
// le meilleur score par le plus bas.
async function bumpModeStat(tx: Prisma.TransactionClient, userId: number, mode: GameMode, result: MatchResult, runScore: number) {
	const isWin   = result === 'CLEARED'
	const wins    = isWin ? 1 : 0
	const losses  = isWin ? 0 : 1
	const runBest = Math.max(0, isWin ? runScore : 0)

	await tx.$executeRaw`
		INSERT INTO "Stat" ("userId", "mode", "gamesPlayed", "wins", "losses", "totalScore", "bestScore")
		VALUES (${userId}, ${mode}::"GameMode", 1, ${wins}, ${losses}, ${runScore}, ${runBest})
		ON CONFLICT ("userId", "mode") DO UPDATE SET
			"gamesPlayed" = "Stat"."gamesPlayed" + 1,
			"wins"        = "Stat"."wins" + ${wins},
			"losses"      = "Stat"."losses" + ${losses},
			"totalScore"  = "Stat"."totalScore" + ${runScore},
			"bestScore"   = GREATEST("Stat"."bestScore", ${runBest})
	`
}

// Champs persistés uniquement (sans les sous-scores killScore/damageScore).
interface DisplayRow {
	damageDealt:     number
	heartsCollected: number
	coinsCollected:  number
	enemiesKilled:   number
	deaths:          number
	score:           number
}
const EMPTY_DISPLAY: DisplayRow = {
	damageDealt: 0, heartsCollected: 0, coinsCollected: 0, enemiesKilled: 0, deaths: 0, score: 0,
}
function addDisplay(a: DisplayRow, b: DisplayRow): DisplayRow {
	return {
		damageDealt:     a.damageDealt     + b.damageDealt,
		heartsCollected: a.heartsCollected + b.heartsCollected,
		coinsCollected:  a.coinsCollected  + b.coinsCollected,
		enemiesKilled:   a.enemiesKilled   + b.enemiesKilled,
		deaths:          a.deaths          + b.deaths,
		score:           a.score           + b.score,
	}
}

// `userId`/`user` null : compte supprimé depuis, la ligne reste (onDelete: SetNull).
type MatchWithStats = {
	id: number
	startedAt: Date
	mode: GameMode
	result: MatchResult
	clearTimeMs: number | null
	stats: (DisplayRow & { id: number; userId: number | null; deletedUserId: number | null; user: { username: string } | null })[]
}

function summarizeMatch(match: MatchWithStats) {
	const byUser = new Map<number, { username: string; stats: DisplayRow }>()
	for (const row of match.stats) {
		// Compte supprimé : regroupé par deletedUserId (sinon -row.id), jamais null qui fusionnerait des joueurs.
		const key = row.userId ?? row.deletedUserId ?? -row.id
		const entry = byUser.get(key) ?? { username: row.user?.username ?? 'Deleted player', stats: { ...EMPTY_DISPLAY } }
		entry.stats = addDisplay(entry.stats, row)
		byUser.set(key, entry)
	}

	return {
		matchId: match.id,
		playedAt: match.startedAt,
		mode: match.mode,
		result: match.result,
		clearTimeMs: match.clearTimeMs,
		players: Array.from(byUser.entries()).map(([userId, { username, stats }]) => ({ userId, username, ...stats })),
	}
}

// Récap sans toucher la base, même forme que summarizeMatch : touche 'h' ou fin de run.
export function summarizeLiveStats(
	statByZone:       Map<string, Map<number, PlayerStats>>,
	usernameByUserId: Map<number, string>,
	result:           'IN_PROGRESS' | 'CLEARED' | 'WIPED' = 'IN_PROGRESS',
	timeBonusPts:     number = 0,
	// Joueurs partis avant la fin, déjà enregistrés sans bonus de temps (voir lifecycle.ts recordLeaver).
	noBonusUserIds:   ReadonlySet<number> = new Set(),
) {
	const byUser = sumZones(statByZone)

	for (const userId of usernameByUserId.keys())
		if (!byUser.has(userId)) byUser.set(userId, { ...EMPTY_TOTALS })

	return {
		matchId:  0,
		playedAt: new Date(),
		result,
		clearTimeMs: null as number | null,
		players:  Array.from(byUser.entries()).map(([userId, s]) => ({
			userId,
			username:        usernameByUserId.get(userId) ?? 'unknown',
			damageDealt:     s.damageDealt,
			heartsCollected: s.heartsCollected,
			coinsCollected:  s.coinsCollected,
			enemiesKilled:   s.enemiesKilled,
			deaths:          s.deaths,
			score:           segmentScore(s, noBonusUserIds.has(userId) ? 0 : timeBonusPts),
		})),
	}
}

export type StatsRecap = ReturnType<typeof summarizeLiveStats>

// Historique de userId, détail par joueur de chaque match. L'accès (soi-même ou ami) est vérifié par le contrôleur.
export async function getPersonalStats(userId: number, mode: GameMode) {
	// Sans contextOnly: false, un match où je ne suis qu'un coéquipier affiché apparaîtrait deux fois.
	const myMatchIds = await prisma.matchStat.findMany({
		where: { userId, contextOnly: false, match: { mode } },
		select: { matchId: true },
		distinct: ['matchId'],
	})

	const matches = await prisma.match.findMany({
		where:   { id: { in: myMatchIds.map(({ matchId }) => matchId) } },
		include: { stats: { include: { user: { select: { username: true } } } } },
	})

	return matches
		.map(summarizeMatch)
		.sort((a, b) => b.playedAt.getTime() - a.playedAt.getTime())
}

export async function getStatSummary(userId: number, mode: GameMode) {
	const stat = await prisma.stat.findUnique({ where: { userId_mode: { userId, mode } } })
	const gamesPlayed = stat?.gamesPlayed ?? 0
	const wins        = stat?.wins ?? 0
	const losses      = stat?.losses ?? 0

	return {
		gamesPlayed,
		wins,
		losses,
		winRate: gamesPlayed === 0 ? 0 : Math.round((wins / gamesPlayed) * 100),
		totalScore: stat?.totalScore ?? 0,
		bestScore:  stat?.bestScore ?? 0,
	}
}

export async function getRanking(mode: GameMode, limit = 10) {
	const stats = await prisma.stat.findMany({
		where: { mode },
		orderBy: { totalScore: 'desc' },
		take: limit,
		include: { user: { select: { username: true, avatar: true } } },
	})
	return stats.map((s, i) => ({
		rank:        i + 1,
		userId:      s.userId,
		username:    s.user.username,
		avatar:      s.user.avatar,
		totalScore:  s.totalScore,
		bestScore:   s.bestScore,
		gamesPlayed: s.gamesPlayed,
	}))
}

// Classement tous modes confondus (page d'accueil) : Stat est tenu par mode, on regroupe par joueur.
export async function getCombinedRanking(modes: GameMode[], limit = 10) {
	const grouped = await prisma.stat.groupBy({
		by: ['userId'],
		where: { mode: { in: modes } },
		_sum: { totalScore: true, gamesPlayed: true },
		_max: { bestScore: true },
		orderBy: { _sum: { totalScore: 'desc' } },
		take: limit,
	})

	const users = await prisma.user.findMany({
		where: { id: { in: grouped.map(g => g.userId) } },
		select: { id: true, username: true, avatar: true },
	})
	const byId = new Map(users.map(u => [u.id, u]))

	return grouped.map((g, i) => ({
		rank:        i + 1,
		userId:      g.userId,
		username:    byId.get(g.userId)?.username ?? 'Unknown',
		avatar:      byId.get(g.userId)?.avatar ?? null,
		totalScore:  g._sum.totalScore ?? 0,
		bestScore:   g._max.bestScore ?? 0,
		gamesPlayed: g._sum.gamesPlayed ?? 0,
	}))
}

export const LEADERBOARD_METRICS = ['score', 'damageDealt', 'heartsCollected', 'coinsCollected', 'enemiesKilled', 'deaths'] as const
export type LeaderboardMetric = typeof LEADERBOARD_METRICS[number]

// Seulement pseudo + total : jamais le détail des matchs d'un autre joueur.
export async function getLeaderboard(metric: LeaderboardMetric, mode: GameMode, limit = 10) {
	const grouped = await prisma.matchStat.groupBy({
		by: ['userId'],
		// contextOnly déjà compté ; userId null exclu pour ne pas additionner les comptes supprimés.
		where: { contextOnly: false, match: { mode }, userId: { not: null } },
		_sum: {
			score: true,
			damageDealt: true,
			heartsCollected: true,
			coinsCollected: true,
			enemiesKilled: true,
			deaths: true,
		},
	})

	// Prisma type encore userId en `number | null` malgré `not: null` : ce filter() le resserre.
	const ranked = grouped
		.filter((g): g is typeof g & { userId: number } => g.userId !== null)
		.map(g => ({ userId: g.userId, total: g._sum[metric] ?? 0 }))
		.sort((a, b) => b.total - a.total)
		.slice(0, limit)

	const users = await prisma.user.findMany({
		where: { id: { in: ranked.map(r => r.userId) } },
		select: { id: true, username: true },
	})
	const usernameById = new Map(users.map(u => [u.id, u.username]))

	return ranked.map(r => ({
		userId: r.userId,
		username: usernameById.get(r.userId) ?? 'unknown',
		total: r.total,
	}))
}
