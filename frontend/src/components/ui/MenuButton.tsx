import type { ComponentProps } from "react"
import { playClick } from "../../lib/audio"

type MenuButtonProps = ComponentProps<"button">

export function MenuButton({ onClick, children, ...props }: MenuButtonProps) {
  return (
    <button {...props} onClick={(e) => { playClick(); onClick?.(e) }}>
      {children}
    </button>
  )
}
