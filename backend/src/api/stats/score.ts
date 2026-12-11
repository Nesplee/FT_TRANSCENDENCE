/**
 * Score d'un segment de run (depuis le début ou le dernier wipe), additionné dans Stat.totalScore.
 *
 * score = max(0, round(dégâts + finitions + cœurs×5 + pièces×15 − morts×150 + bonusTemps))
 *
 * - Dégâts : (dégâts / PV max) × DMG_POOL[catégorie] ; coup de grâce : + KILL_BONUS (25 %).
 * - Plafond par ennemi : DMG_POOL × SCORE_CAP_MULT (voir creditHit, game/sim/session.ts).
 * - Bonus de temps (CLEARED seulement) : 1000 × 360 / (360 + secondes), le même pour toute la party.
 * - Jamais négatif. Contrepartie assumée : un wipe efface un mauvais segment.
 */

export type EnemyCategory = 1 | 2 | 3 | 4 | 5 | 6

// Cagnotte par catégorie (voir sim/entities/enemies/constants.ts).
export const DMG_POOL: Record<EnemyCategory, number> = {
	1: 12, 2: 24, 3: 48, 4: 96, 5: 180, 6: 480,
}

// Bonus de finition (coup de grâce) = 25 % de la cagnotte.
export const KILL_BONUS: Record<EnemyCategory, number> = {
	1: 3, 2: 6, 3: 12, 4: 24, 5: 45, 6: 120,
}

const HEART_PTS      = 5
const COIN_PTS       = 15
const DEATH_PENALTY  = 150

const TIME_MAX          = 1000
const TIME_PAR_SECONDS  = 360

// Sous-scores cumulés pendant la run (voir creditHit, game/sim/session.ts).
export interface ScoreInputs {
	damageScore:     number
	killScore:       number
	heartsCollected: number
	coinsCollected:  number
	deaths:          number
}

// Bonus de temps d'un 'CLEARED'. `clearMs` = durée totale de la run (entrée
// donjon → dialogue princesse).
export function timeBonus(clearMs: number): number {
	// Chrono absent : aucun bonus, sinon l'omettre rapporterait le maximum.
	if (clearMs <= 0) return 0
	const seconds = clearMs / 1000
	return Math.round(TIME_MAX * TIME_PAR_SECONDS / (TIME_PAR_SECONDS + seconds))
}

// Jamais négatif (voir l'en-tête). bonus : 0 hors CLEARED.
export function segmentScore(s: ScoreInputs, bonus: number): number {
	return Math.max(0, Math.round(
		s.damageScore
		+ s.killScore
		+ s.heartsCollected * HEART_PTS
		+ s.coinsCollected  * COIN_PTS
		- s.deaths * DEATH_PENALTY
		+ bonus,
	))
}
