import type { ReactNode } from "react"
import { cn } from "../../lib/cn"

export function ButtonRow({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("mt-1 flex gap-3 *:flex-1", className)}>{children}</div>
}
