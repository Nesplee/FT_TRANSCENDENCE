import { useEffect, useState } from "react"
import { FAMILY_LABEL, TIERS, tierColor, type AchievementFamily } from "../lib/achievementIcons"
import { PixelIcon } from "./ui/PixelIcon"

interface FamilyProgress {
  family:  AchievementFamily
  total:   number
  reached: number[]
  next:    number | null
}

function Family({ p }: { p: FamilyProgress }) {
  const tiers = TIERS[p.family]
  // La barre part de 0 au dernier palier atteint et atteint 100 % au palier suivant.
  const from = Math.max(0, ...p.reached)
  const pct = p.next === null ? 100 : ((p.total - from) / (p.next - from)) * 100
  return (
    <div className="mb-3">
      <div className="mb-1.5 flex justify-between font-pixel text-[9px] tracking-[1px] text-gold/70">
        <span>{FAMILY_LABEL[p.family].toUpperCase()}</span>
        <span>{p.next === null ? p.total : `${p.total} / ${p.next}`}</span>
      </div>
      <div className="flex gap-1">
        {tiers.map((t, i) => {
          const lit = p.reached.includes(t)
          return (
            <div key={t} className="min-w-0 flex-1 text-center">
              <PixelIcon family={p.family} tier={tierColor(i, tiers.length)} lit={lit} className="mx-auto size-9" />
              <span className={`font-pixel text-[8px] ${lit ? "text-gold-text" : "text-gold/30"}`}>{t}</span>
            </div>
          )
        })}
      </div>
      <div className="mt-2 h-1.5 border border-gold-dim bg-black/40">
        <div className="h-full bg-gold" style={{ width: `${pct}%` }} />
      </div>
    </div>
  )
}

/** Succès du joueur connecté, en haut de la fenêtre Statistics (cumul Solo + Multi). */
export function AchievementsPanel() {
  const [data, setData] = useState<FamilyProgress[] | null>(null)

  useEffect(() => {
    fetch("/api/stats/achievements")
      .then(res => { if (!res.ok) throw new Error(); return res.json() })
      .then(d => setData(Array.isArray(d) ? d : null))
      .catch(() => setData(null))
  }, [])

  if (!data) return null
  return <div className="mb-3 border-b-2 border-gold-dim pb-2">{data.map(p => <Family key={p.family} p={p} />)}</div>
}
