import type { ReactNode } from "react"
import { cn } from "../../lib/cn"

export function FormError({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <p className={cn("my-1 font-pixel text-[8px] leading-[1.8] text-error text-shadow-glow-error", className)}>
      {children}
    </p>
  )
}
