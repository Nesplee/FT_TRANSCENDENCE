import type { MouseEvent, ReactNode } from "react"
import { cn } from "../../lib/cn"

export function Panel({
  children,
  title,
  className,
  maxWidthPx = 520,
  gapPx = 14,
  onClick,
}: {
  children: ReactNode
  title?: ReactNode
  className?: string
  maxWidthPx?: number
  gapPx?: number
  onClick?: (e: MouseEvent<HTMLDivElement>) => void
}) {
  const gap = `clamp(${Math.round(gapPx * 0.25)}px, 1.6cqmin, ${gapPx}px)`
  return (
    <div
      onClick={onClick}
      className={cn(
        "flex w-[92cqw] flex-col border-2 border-gold-dim bg-abyss p-[clamp(8px,3.5cqmin,52px)] shadow-panel",
        className,
      )}
      style={{ maxWidth: `${maxWidthPx}px`, gap }}
    >
      {title && (
        <h2 className="mb-1 border-b-2 border-gold-dim pb-[clamp(4px,1.5cqmin,20px)] font-pixel text-[clamp(11px,1.8cqmin,16px)] tracking-[3px] text-gold-bright uppercase text-shadow-[0_0_18px_rgb(200_170_80/0.45)]">
          {title}
        </h2>
      )}
      {children}
    </div>
  )
}
