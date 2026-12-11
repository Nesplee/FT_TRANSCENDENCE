/**
 * Icônes pixel-art des succès, partagées par le panneau Statistics (React, SVG) et la
 * pastille de fin de run (Phaser, rectangles) : un seul dessin, deux rendus.
 */
export type AchievementFamily = "kills" | "dungeons"
export type Tier = "bronze" | "silver" | "gold" | "diamond"
export interface UnlockedTier { family: AchievementFamily; tier: number }

// Légende : w = lame / clair, k = ombre, b = cadre, d = corps, g = poignée. "." = vide.
const BITMAPS: Record<AchievementFamily, string[]> = {
  kills:    ["......ww", "....wwww", "...wwww.", "w.www...", ".www....", "..w.....", ".k.k....", "k......."],
  dungeons: ["..bbbb..", ".bddddb.", "bdddddbb", "bddddddb", "bdddgddb", "bddddddb", "bddddddb", "bbbbbbbb"],
}

// [corps, ombre, clair]
const PALETTE: Record<Tier, [string, string, string]> = {
  bronze:  ["#cd7f4a", "#8a4f26", "#e6a878"],
  silver:  ["#c9d1d9", "#7b8590", "#eef2f6"],
  gold:    ["#e0b840", "#8a6a10", "#fff0a0"],
  diamond: ["#5fd8e8", "#2a7f98", "#d8fbff"],
}

// Recopie de TIERS (backend/src/api/stats/achievements.ts) : le serveur ne renvoie que reached/next.
export const TIERS: Record<AchievementFamily, number[]> = {
  kills:    [3, 5, 10, 20, 50, 100, 500, 1000],
  dungeons: [1, 3, 5, 10, 20, 50, 100],
}

export const ICON_SIZE = 8

/** Teinte du palier d'indice `index` sur `count` (bronze au début, diamant au dernier). */
export function tierColor(index: number, count: number): Tier {
  const order: Tier[] = ["bronze", "bronze", "bronze", "silver", "silver", "gold", "gold", "diamond"]
  return order[count < 2 ? 0 : Math.round((index * 7) / (count - 1))]
}

/** Un élément par pixel rempli : l'appelant dessine un carré de 1 unité à (x, y). */
export function iconRects(family: AchievementFamily, tier: Tier): { x: number; y: number; color: string }[] {
  const [body, shadow, light] = PALETTE[tier]
  const colorOf: Record<string, string> = { w: light, k: shadow, b: shadow, d: body, g: light }
  const out: { x: number; y: number; color: string }[] = []
  BITMAPS[family].forEach((row, y) =>
    [...row].forEach((c, x) => { if (c !== ".") out.push({ x, y, color: colorOf[c] }) }),
  )
  return out
}

/** "Enemies killed: 20" dans la pastille ; en majuscules dans le panneau. */
export const FAMILY_LABEL: Record<AchievementFamily, string> = {
  kills:    "Enemies killed",
  dungeons: "Dungeons cleared",
}
