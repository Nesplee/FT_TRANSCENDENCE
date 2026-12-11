// Succès : AUCUNE table. Un succès = "mon total >= palier", déduit des totaux déjà
// en base (voir getTotals dans match.service.ts). Modifier un palier ici l'applique
// rétroactivement à tous les joueurs.
export type Family = 'kills' | 'dungeons'

// Recopiés dans frontend/src/lib/achievementIcons.ts : les modifier aussi là-bas.
export const TIERS: Record<Family, number[]> = {
	kills:    [3, 5, 10, 20, 50, 100, 500, 1000],
	dungeons: [1, 3, 5, 10, 20, 50, 100],
}

const FAMILIES: Family[] = ['kills', 'dungeons']

export interface Totals         { kills: number; dungeons: number }
export interface FamilyProgress { family: Family; total: number; reached: number[]; next: number | null }
export interface Unlocked       { family: Family; tier: number }

// Paliers atteints et prochain palier (null une fois le dernier dépassé), par famille.
export function progress(totals: Totals): FamilyProgress[] {
	return FAMILIES.map(family => {
		const total = totals[family]
		return {
			family,
			total,
			reached: TIERS[family].filter(t => total >= t),
			next:    TIERS[family].find(t => total < t) ?? null,
		}
	})
}

// Paliers franchis entre deux totaux : le plus haut seulement, par famille.
export function newlyUnlocked(before: Totals, after: Totals): Unlocked[] {
	const out: Unlocked[] = []
	for (const family of FAMILIES) {
		const crossed = TIERS[family].filter(t => before[family] < t && after[family] >= t)
		if (crossed.length) out.push({ family, tier: crossed[crossed.length - 1] })
	}
	return out
}
