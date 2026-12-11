import { EMPTY_TOTALS, PlayerStats } from '../../api/stats/match.service'
import { NON_STAT_ZONES } from '../constants'
import { Party } from '../types'

// Stats du joueur dans la zone courante (créées à zéro). Zone hors comptage : objet jetable.
export function getOrInitStats(party: Party, userId: number): PlayerStats {
	if (NON_STAT_ZONES.has(party.currentZone))
		return { ...EMPTY_TOTALS }

	if (!party.stats.has(party.currentZone))
		party.stats.set(party.currentZone, new Map())
	const zoneStats = party.stats.get(party.currentZone)!
	if (!zoneStats.has(userId))
		zoneStats.set(userId, { ...EMPTY_TOTALS })
	return zoneStats.get(userId)!
}

export type StatsByZone = Map<string, Map<number, PlayerStats>>

// Évite d'enregistrer un match 'WIPED' vide.
export function hasAnyStat(byZone: StatsByZone): boolean {
	for (const byUser of byZone.values())
		for (const s of byUser.values())
			if (s.damageDealt || s.heartsCollected || s.coinsCollected || s.enemiesKilled || s.deaths)
				return true
	return false
}

export function runTotals(party: Party, userId: number): PlayerStats {
	const total = { ...EMPTY_TOTALS }
	for (const byUser of party.stats.values()) {
		const s = byUser.get(userId)
		if (!s) continue
		total.damageDealt     += s.damageDealt
		total.heartsCollected += s.heartsCollected
		total.coinsCollected  += s.coinsCollected
		total.enemiesKilled   += s.enemiesKilled
		total.deaths          += s.deaths
		total.killScore       += s.killScore
		total.damageScore     += s.damageScore
	}
	return total
}

// Copie filtrée par joueur.
export function statsOf(stats: StatsByZone, keep: (userId: number) => boolean): StatsByZone {
	const out: StatsByZone = new Map()
	stats.forEach((byUser, zone) => {
		const kept = new Map(Array.from(byUser.entries()).filter(([uid]) => keep(uid)))
		if (kept.size) out.set(zone, kept)
	})
	return out
}

// Stats affichées : joueurs présents + ceux partis en cours de run.
export function runStatsForDisplay(party: Party): StatsByZone {
	const all: StatsByZone = new Map()
	for (const source of [party.leftStats, party.stats])
		source.forEach((byUser, zone) => {
			if (!all.has(zone)) all.set(zone, new Map())
			byUser.forEach((s, userId) => all.get(zone)!.set(userId, s))
		})
	return all
}

// "Dungeon2Scene-chest_1-drop-3" → "Dungeon2Scene-chest_1"
function lootSourceOf(dropId: string): string {
	return dropId.replace(/-drop(-\d+)?$/, '')
}

// Un butin compte une seule fois par run (coffre rouvert, ennemi retué : rien).
export function creditLoot(party: Party, dropId: string): boolean {
	if (party.creditedDrops.has(dropId)) return false
	if (party.worthlessLootSources.has(lootSourceOf(dropId))) return false
	party.creditedDrops.add(dropId)
	return true
}

// Un ennemi déjà tué pendant la run vient de remourir : son butin ne comptera pas.
export function markLootWorthless(party: Party, enemyId: string): void {
	party.worthlessLootSources.add(enemyId)
}

// Victoire, retour au village, nouvelle partie : coffres, vases et ennemis rapportent de nouveau (pas un Game over, voir finishMatch).
export function resetRunLoot(party: Party): void {
	party.creditedDrops.clear()
	party.worthlessLootSources.clear()
}
