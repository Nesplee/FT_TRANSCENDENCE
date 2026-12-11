import { cn } from "../../lib/cn"

export type Status = "online" | "playing" | "offline"

const COLORS: Record<Status, string> = {
  online:  "bg-online",
  playing: "bg-gold",
  offline: "bg-muted",
}

export function StatusDot({ status, className }: { status: Status; className?: string }) {
  return <span className={cn("size-2 shrink-0 rounded-full", COLORS[status], className)} />
}
