import { forwardRef, type ComponentProps } from "react"
import { cn } from "../../lib/cn"

export const RpgInput = forwardRef<HTMLInputElement, ComponentProps<"input">>(
  function RpgInput({ className, ...props }, ref) {
    return (
      <input
        ref={ref}
        className={cn(
          "w-full border-2 border-gold-dim bg-white/4 px-[clamp(8px,2.6cqw,18px)] py-[clamp(4px,1.8cqmin,14px)] font-pixel text-[clamp(7px,1.1cqmin,9px)] tracking-[1px] text-gold-text outline-none transition-[border-color,box-shadow]",
          "placeholder:text-[8px] placeholder:tracking-[2px] placeholder:text-gold-dim placeholder:uppercase",
          "focus:border-gold focus:shadow-[3px_3px_0_rgb(160_120_10/0.4),0_0_10px_rgb(200_170_80/0.12)]",
          className,
        )}
        {...props}
      />
    )
  }
)
