import type { ComponentProps } from "react"
import { cn } from "../../lib/cn"

export function Avatar({
  shape = "square",
  pixelated = false,
  className,
  alt,
  ...props
}: ComponentProps<"img"> & {
  alt: string
  shape?: "square" | "round"
  pixelated?: boolean
}) {
  return (
    <img
      alt={alt}
      className={cn(
        "border-2 border-gold-dim object-cover",
        shape === "round" && "rounded-full",
        pixelated && "[image-rendering:pixelated]",
        className,
      )}
      {...props}
    />
  )
}
