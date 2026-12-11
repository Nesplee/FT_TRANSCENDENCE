import { useEffect, useState } from "react"
import { RpgButton } from "../ui/RpgButton"
import { Avatar } from "../ui/Avatar"
import { SectionTitle } from "../ui/SectionTitle"
import { cn } from "../../lib/cn"
import { SECTION, SECTION_INTRO, SECTION_TITLE } from "./sectionStyles"

// GET /api/stats/public/ranking. Le classement fusionne le solo et le multi
// (voir getCombinedRanking côté backend). Même forme de ligne que getRanking().
interface RankRow {
  rank:        number
  userId:      number
  username:    string
  avatar?:     string | null
  totalScore:  number
  bestScore:   number
  gamesPlayed: number
}

const DEFAULT_AVATAR = "/avatars/avatar1.png"

const NOTE = "py-6 text-center font-serif text-[16px] text-gold-text"

const PODIUM: Record<number, { avatar: string; step: string }> = {
  1: {
    avatar: "size-[clamp(60px,17cqw,104px)] border-gold shadow-[0_0_22px_rgb(200_170_80/0.5),0_3px_10px_rgb(0_0_0/0.6)]",
    step:   "h-[clamp(72px,12vh,104px)] border-gold text-gold-bright",
  },
  2: { avatar: "border-[#c9d1d9]", step: "h-[clamp(52px,9vh,76px)] border-[#c9d1d9] text-[#e8edf2]" },
  3: { avatar: "border-[#cd7f4a]", step: "h-[clamp(38px,7vh,58px)] border-[#cd7f4a] text-[#e6a878]" },
}

const TABLE =
  "w-full border-collapse font-serif text-[clamp(14px,1.1vw,16px)] text-gold-text [&_td]:border-b [&_td]:border-gold/12 [&_td]:px-[0.45rem] [&_td]:py-[0.6rem] [&_th]:border-b-2 [&_th]:border-gold-dim [&_th]:px-[0.45rem] [&_th]:py-[0.6rem] [&_th]:text-left [&_th]:font-pixel [&_th]:text-[9px] [&_th]:tracking-[1px] [&_th]:text-gold/60 [&_th]:uppercase [&_tbody_tr:last-child_td]:border-b-0 phone:[&_td]:px-[0.3rem] phone:[&_td]:py-2 phone:[&_th]:px-[0.3rem] phone:[&_th]:py-2 phone:[&_th]:text-[8px] phone:[&_th]:tracking-normal"

/** Le classement : podium des 3 premiers (photo + pseudo), puis le reste du
 * top 10 en dessous. */
function RankingBoard() {
  const [rows, setRows]       = useState<RankRow[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError]     = useState(false)

  useEffect(() => {
    fetch("/api/stats/public/ranking")
      .then((res) => { if (!res.ok) throw new Error(); return res.json() })
      .then((data) => setRows(Array.isArray(data) ? data : []))
      .catch(() => setError(true))
      .finally(() => setLoading(false))
  }, [])

  const podium = rows.slice(0, 3)
  const rest   = rows.slice(3)
  // Ordre visuel du podium : 2e à gauche, 1er au centre (surélevé), 3e à droite.
  const podiumOrder = [podium[1], podium[0], podium[2]].filter(Boolean) as RankRow[]

  return (
    <div className="@container w-full max-w-[800px] justify-self-center border-2 border-gold-dim bg-abyss px-[clamp(16px,2vw,32px)] py-[clamp(20px,2.4vw,36px)] shadow-panel phone:px-2.5 phone:py-4">
      <SectionTitle className="mb-[clamp(8px,1.5vh,16px)] text-center text-[clamp(12px,1.2vw,16px)] tracking-[3px] text-gold-bright text-shadow-glow-gold">Story</SectionTitle>

      {loading && <p className={NOTE}>Loading…</p>}
      {!loading && error && <p className={NOTE}>Leaderboard unavailable.</p>}
      {!loading && !error && rows.length === 0 && (
        <p className={NOTE}>No games played yet, be the first!</p>
      )}

      {!loading && podiumOrder.length > 0 && (
        <ol className="flex items-end justify-center gap-[clamp(8px,4cqw,36px)] pt-[clamp(8px,2vh,20px)]">
          {podiumOrder.map((r) => (
            <li key={r.userId} className="flex w-[clamp(80px,27cqw,168px)] flex-col items-center gap-2">
              <Avatar
                pixelated
                className={cn("size-[clamp(48px,14cqw,88px)] border-3 shadow-[0_3px_10px_rgb(0_0_0/0.6)]", PODIUM[r.rank]?.avatar)}
                src={r.avatar || DEFAULT_AVATAR}
                alt={r.username}
              />
              <span className="max-w-full truncate font-pixel text-[clamp(9px,1.1vw,12px)] tracking-[1px] text-gold-bright text-shadow-glow-gold" title={r.username}>{r.username}</span>
              <span className="max-w-full text-center font-serif text-[clamp(11px,1.1vw,14px)] wrap-anywhere text-gold-text">{r.totalScore.toLocaleString("en-US")} pts</span>
              <div className={cn("mt-1 flex w-full items-center justify-center border-2 border-b-0 border-gold-dim bg-[linear-gradient(180deg,rgb(200_170_80/0.08),rgb(0_0_0/0.25))] font-pixel text-[clamp(16px,2.4vw,26px)] text-gold-bright", PODIUM[r.rank]?.step)}>{r.rank}</div>
            </li>
          ))}
        </ol>
      )}

      {!loading && rest.length > 0 && (
        <div className="mt-[clamp(20px,3vh,32px)] max-h-[420px] overflow-y-auto border-t-2 border-gold-dim pt-[clamp(16px,2.4vh,24px)]">
          <table className={TABLE}>
            <thead>
              <tr><th>#</th><th>Player</th><th>Score</th><th>Best run</th><th className="phone:hidden">Games</th></tr>
            </thead>
            <tbody>
              {rest.map((r) => (
                <tr key={r.userId}>
                  <td className="font-pixel text-[13px]">{r.rank}</td>
                  <td className="phone:wrap-anywhere">{r.username}</td>
                  <td>{r.totalScore}</td>
                  <td>{r.bestScore}</td>
                  <td className="phone:hidden">{r.gamesPlayed}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}

/** Section "Classement" : le classement public, sans authentification. */
export function LeaderboardBoard({ onPlay }: { onPlay: () => void }) {

  return (
    <section id="leaderboard" className={SECTION}>
      <h2 className={SECTION_TITLE}>Leaderboard</h2>
      <p className={SECTION_INTRO}>The top ten cumulative scores, solo and co-op combined.</p>

      <div className="mt-[clamp(16px,3vh,28px)] grid w-full grid-cols-[repeat(auto-fit,minmax(min(100%,480px),1fr))] items-start gap-[clamp(16px,2.4vw,32px)]">
        <RankingBoard />
      </div>

      <RpgButton size="lg" className="mt-[clamp(18px,3vh,32px)] w-[min(90vw,420px)]" onClick={onPlay}>
        Climb the leaderboard
      </RpgButton>
    </section>
  )
}
