// Médaille pour le podium, numéro sinon (utilisé aussi par le panneau de stats du jeu, MatchStatsScreen).
const MEDALS: Record<number, string> = { 1: "🥇", 2: "🥈", 3: "🥉" }

export const rankLabel = (rank: number): string => MEDALS[rank] ?? String(rank)
