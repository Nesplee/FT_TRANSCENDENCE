import { cn } from "../../lib/cn"
import { ICON_SIZE, iconRects, type AchievementFamily, type Tier } from "../../lib/achievementIcons"

export function PixelIcon({ family, tier, lit = true, className }: {
  family: AchievementFamily
  tier: Tier
  lit?: boolean
  className?: string
}) {
  return (
    <svg
      viewBox={`0 0 ${ICON_SIZE} ${ICON_SIZE}`}
      shapeRendering="crispEdges"
      className={cn("block", className)}
      style={{ imageRendering: "pixelated", filter: lit ? undefined : "grayscale(1) brightness(0.45)" }}
    >
      {iconRects(family, tier).map(r => <rect key={`${r.x}-${r.y}`} x={r.x} y={r.y} width={1} height={1} fill={r.color} />)}
    </svg>
  )
}
