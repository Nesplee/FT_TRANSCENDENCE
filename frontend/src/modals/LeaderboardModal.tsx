import { useEffect, useState } from "react"
import { RpgButton } from "../components/ui/RpgButton"
import { Modal } from "../components/ui/Modal"
import { Tabs } from "../components/ui/Tabs"
import { rankLabel } from "../lib/rank"
import { AchievementsPanel } from "../components/AchievementsPanel"
import { MODES, MODE_SWITCH, type Mode } from "./statsModes"

const API_BASE = '/api'

// Mêmes métriques que LEADERBOARD_METRICS (backend/src/api/stats/match.service.ts).
const METRICS: { key: string; label: string }[] = [
  { key: "score",           label: "Score"           },
  { key: "damageDealt",     label: "Damage dealt"    },
  { key: "enemiesKilled",   label: "Enemies killed"  },
  { key: "heartsCollected", label: "Hearts collected" },
  { key: "coinsCollected",  label: "Coins collected" },
  { key: "deaths",          label: "Deaths"          },
]

interface LeaderboardRow {
  userId:   number
  username: string
  total:    number
}

interface RankRow {
  rank:        number
  userId:      number
  username:    string
  totalScore:  number
  bestScore:   number
  gamesPlayed: number
}

interface MatchHistoryPlayer {
  userId:          number
  username:        string
  damageDealt:     number
  heartsCollected: number
  coinsCollected:  number
  enemiesKilled:   number
  deaths:          number
  score:           number
}

interface MatchHistoryEntry {
  matchId:     number
  playedAt:    string
  mode:        Mode
  result:      "CLEARED" | "WIPED"
  clearTimeMs: number | null
  players:     MatchHistoryPlayer[]
}

interface StatSummary {
  gamesPlayed: number
  wins:        number
  losses:      number
  winRate:     number
  totalScore:  number
  bestScore:   number
}

type Tab = "ranking" | "metrics"

// ms → "M:SS"
const fmtTime = (ms: number) => {
  const t = Math.round(ms / 1000)
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}`
}

const NOTE   = "font-serif text-gold-text"
const ERROR  = "text-danger"
const SCROLL = "max-h-[min(340px,60vh)] overflow-y-auto overscroll-contain scroll-smooth pr-1 scrollbar-gold"
const TABLE  = "w-full border-collapse font-serif text-[13px] text-gold-text [&_td]:border-b [&_td]:border-gold/[0.112] [&_td]:px-1 [&_td]:py-1.5 [&_th]:border-b-2 [&_th]:border-gold-dim [&_th]:px-1 [&_th]:py-1.5 [&_th]:text-left [&_th]:font-pixel [&_th]:text-[8px] [&_th]:tracking-[1px] [&_th]:text-gold/55 [&_th]:uppercase"

const expectArray = <T,>(data: unknown): T[] => {
  if (!Array.isArray(data)) throw new Error("Unexpected response")
  return data as T[]
}

function SummaryLine({ mode }: { mode: Mode }) {
  const [summary, setSummary] = useState<StatSummary | null>(null)

  useEffect(() => {
    fetch(`${API_BASE}/stats/summary?mode=${mode}`)
      .then(res => { if (!res.ok) throw new Error(); return res.json() })
      .then(setSummary)
      .catch(() => {})
  }, [mode])

  if (!summary) return null
  return (
    <p className="-mt-2 mb-2 text-center font-serif text-[13px] text-gold-text/75">
      {summary.gamesPlayed} game{summary.gamesPlayed !== 1 ? "s" : ""}
      {" "}· {summary.wins} win{summary.wins !== 1 ? "s" : ""} · {summary.losses} loss{summary.losses !== 1 ? "es" : ""} · {summary.winRate}% win rate
      {" "}· score {summary.totalScore} (best {summary.bestScore})
    </p>
  )
}

// ── Onglet Ranking ────────────────────────────────────────────────────────────
function RankingPanel({ mode }: { mode: Mode }) {
  const [rank, setRank]       = useState<RankRow[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError]     = useState<string | null>(null)

  useEffect(() => {
    fetch(`${API_BASE}/stats/ranking?mode=${mode}`)
      .then(res => { if (!res.ok) throw new Error(); return res.json() })
      .then(data => setRank(expectArray<RankRow>(data)))
      .catch(() => setError("Could not load the ranking."))
      .finally(() => setLoading(false))
  }, [mode])

  if (loading) return <p className={NOTE}>Loading...</p>
  if (error)   return <p className={ERROR}>{error}</p>
  return (
    <div className={SCROLL}>
      <table className={TABLE}>
        <thead>
          <tr><th>#</th><th>Player</th><th>Score</th><th>Best run</th><th>Games</th></tr>
        </thead>
        <tbody>
          {rank.length === 0 && <tr><td colSpan={5}>No data yet.</td></tr>}
          {rank.map(r => (
            <tr key={r.userId}>
              <td>{rankLabel(r.rank)}</td>
              <td>{r.username}</td>
              <td>{r.totalScore}</td>
              <td>{r.bestScore}</td>
              <td>{r.gamesPlayed}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

// ── Onglet Leaderboard (classé par métrique) ─────────────────────────────────
function MetricsPanel({ mode, metric }: { mode: Mode; metric: string }) {
  const [rows, setRows]       = useState<LeaderboardRow[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError]     = useState<string | null>(null)

  useEffect(() => {
    fetch(`${API_BASE}/stats/leaderboard?metric=${metric}&mode=${mode}`)
      .then(res => { if (!res.ok) throw new Error(); return res.json() })
      .then(data => setRows(expectArray<LeaderboardRow>(data)))
      .catch(() => setError("Could not load the leaderboard."))
      .finally(() => setLoading(false))
  }, [mode, metric])

  if (loading) return <p className={NOTE}>Loading...</p>
  if (error)   return <p className={ERROR}>{error}</p>
  return (
    <div className={SCROLL}>
      <table className={TABLE}>
        <thead>
          <tr><th>#</th><th>Player</th><th>Total</th></tr>
        </thead>
        <tbody>
          {rows.length === 0 && <tr><td colSpan={3}>No data yet.</td></tr>}
          {rows.map((row, i) => (
            <tr key={row.userId}>
              <td>{rankLabel(i + 1)}</td>
              <td>{row.username}</td>
              <td>{row.total}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

// ── Onglet My history ────────────────────────────────────────────────────────
export function HistoryPanel({ mode, userId }: { mode: Mode; userId?: number }) {
  const [history, setHistory] = useState<MatchHistoryEntry[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError]     = useState<string | null>(null)

  useEffect(() => {
    const url = userId
      ? `${API_BASE}/stats/history/${userId}?mode=${mode}`
      : `${API_BASE}/stats/me?mode=${mode}`
    fetch(url)
      .then(res => { if (!res.ok) throw new Error(); return res.json() })
      .then(data => setHistory(expectArray<MatchHistoryEntry>(data)))
      .catch(() => setError("Could not load the history."))
      .finally(() => setLoading(false))
  }, [mode, userId])

  if (loading) return <p className={NOTE}>Loading...</p>
  if (error)   return <p className={ERROR}>{error}</p>
  return (
    <div className={SCROLL}>
      {history.length === 0 && <p className={NOTE}>No games played yet.</p>}
      {history.map(match => (
        <div key={match.matchId} className="mb-4 border-b-2 border-gold-dim pb-3 last:mb-0 last:border-b-0 last:pb-0">
          <div className="mb-1.5 flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5">
            <span className={`border px-2 py-1 font-pixel text-[10px] tracking-[1px] whitespace-nowrap uppercase ${match.result === "CLEARED" ? "border-success text-success" : "border-danger text-danger"}`}>
              {match.result === "CLEARED" ? "Cleared" : "Wiped"}
            </span>
            {match.clearTimeMs != null && (
              <span className="font-serif text-[12px] text-gold-text/60">{fmtTime(match.clearTimeMs)}</span>
            )}
            <span className="font-serif text-[12px] text-gold-text/60">{new Date(match.playedAt).toLocaleString()}</span>
          </div>
          <table className={TABLE}>
            <thead>
              <tr>
                <th>Player</th><th>Score</th><th>Dmg</th><th>Kills</th><th>Hearts</th><th>Coins</th><th>Deaths</th>
              </tr>
            </thead>
            <tbody>
              {[...match.players].sort((a, b) => b.score - a.score).map(p => (
                <tr key={p.userId}>
                  <td>{p.username}</td>
                  <td>{p.score}</td>
                  <td>{p.damageDealt}</td>
                  <td>{p.enemiesKilled}</td>
                  <td>{p.heartsCollected}</td>
                  <td>{p.coinsCollected}</td>
                  <td>{p.deaths}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ))}
    </div>
  )
}

export function LeaderboardModal({ onClose }: { onClose: () => void }) {
  const [mode, setMode]     = useState<Mode>("MULTI")
  const [tab, setTab]       = useState<Tab>("ranking")
  const [metric, setMetric] = useState(METRICS[0].key)

  return (
    <Modal onClose={onClose} title="Statistics" maxWidthPx={560}>
      <AchievementsPanel />

      <Tabs className={MODE_SWITCH} tabs={MODES} value={mode} onChange={setMode} inactiveVariant="default" />

      <SummaryLine key={`summary-${mode}`} mode={mode} />

      <Tabs
        className="mb-2 flex gap-2 *:flex-1"
        tabs={[
          { key: "ranking", label: "Ranking" },
          { key: "metrics", label: "Leaderboard" },
        ]}
        value={tab}
        onChange={setTab}
        inactiveVariant="default"
      />

      {tab === "metrics" && (
        <select
          className="mb-2 border-2 border-gold-dim bg-night px-3 py-2.5 font-pixel text-[9px] tracking-[1px] text-gold-text uppercase"
          value={metric}
          onChange={e => setMetric(e.target.value)}
        >
          {METRICS.map(m => <option key={m.key} value={m.key}>{m.label}</option>)}
        </select>
      )}

      {tab === "ranking" && <RankingPanel key={`ranking-${mode}`} mode={mode} />}
      {tab === "metrics" && <MetricsPanel key={`metrics-${mode}-${metric}`} mode={mode} metric={metric} />}

      <RpgButton onClick={onClose}>Close</RpgButton>
    </Modal>
  )
}
