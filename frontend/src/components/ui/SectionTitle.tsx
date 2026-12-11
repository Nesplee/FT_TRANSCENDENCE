import type { ReactNode } from "react"
import { cn } from "../../lib/cn"

export function SectionTitle({ children, className }: { children: ReactNode; className?: string }) {
  return <h3 className={cn("font-pixel tracking-[1px] uppercase", className)}>{children}</h3>
}
