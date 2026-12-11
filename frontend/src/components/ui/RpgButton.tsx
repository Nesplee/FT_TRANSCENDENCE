import type { ComponentProps } from "react"
import { MenuButton } from "./MenuButton"
import { cn } from "../../lib/cn"

export type RpgButtonVariant = "default" | "dim" | "active" | "danger"
export type RpgButtonOffset = 2 | 3 | 4
export type RpgButtonSize = "xs" | "md" | "lg"

const DEFAULT_OFFSET_BY_SIZE: Record<RpgButtonSize, RpgButtonOffset> = {
  xs: 2,
  md: 3,
  lg: 4,
}

const VARIANTS: Record<RpgButtonVariant, string> = {
  default:
    "border-gold-dim bg-night text-gold-text enabled:hover:border-gold enabled:hover:bg-gold-hover enabled:hover:text-gold-bright enabled:hover:text-shadow-[0_0_8px_rgb(200_170_80/0.55)]",
  dim: "border-gold-dim bg-night text-gold-text/50 enabled:hover:border-gold enabled:hover:bg-gold-hover enabled:hover:text-gold-bright",
  active: "border-gold bg-gold-active text-gold-bright",
  danger: "border-danger-line bg-night text-danger enabled:hover:border-danger-line-hover enabled:hover:text-danger-bright",
}

const SIZES: Record<RpgButtonSize, string> = {
  xs: "px-[clamp(5px,1.6cqw,12px)] py-[clamp(2px,0.6cqmin,8px)] text-[clamp(6px,1cqmin,8px)] tracking-[1px]",
  md: "w-full px-[clamp(8px,2.6cqw,20px)] py-[clamp(2px,1cqmin,15px)] text-[clamp(7px,1.3cqmin,10px)] tracking-[1px]",
  lg: "w-full px-[clamp(10px,3.2cqw,24px)] py-[clamp(2px,1cqmin,20px)] text-[clamp(8px,1.8cqmin,14px)] tracking-[2px]",
}

const OFFSETS: Record<RpgButtonOffset, string> = {
  2: "shadow-pixel-sm enabled:hover:shadow-pixel-hover-sm enabled:active:translate-[2px] enabled:active:shadow-none",
  3: "shadow-pixel enabled:hover:shadow-pixel-hover enabled:active:translate-[3px] enabled:active:shadow-none",
  4: "shadow-pixel-lg enabled:hover:shadow-pixel-hover-lg enabled:active:translate-[4px] enabled:active:shadow-none",
}

type RpgButtonProps = ComponentProps<typeof MenuButton> & {
  variant?: RpgButtonVariant
  size?: RpgButtonSize
  offset?: RpgButtonOffset
}

export function RpgButton({
  className,
  variant = "default",
  size = "md",
  offset,
  ...props
}: RpgButtonProps) {
  return (
    <MenuButton
      className={cn(
        "cursor-pointer border-2 font-pixel uppercase transition-colors disabled:cursor-not-allowed disabled:opacity-35",
        VARIANTS[variant],
        SIZES[size],
        OFFSETS[offset ?? DEFAULT_OFFSET_BY_SIZE[size]],
        className,
      )}
      {...props}
    />
  )
}
