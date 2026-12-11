import type { ReactNode } from "react"
import { RpgButton, type RpgButtonSize, type RpgButtonVariant } from "./RpgButton"

export type TabItem<K extends string> = {
  key: K
  label: ReactNode
  disabled?: boolean
}

export function Tabs<K extends string>({
  tabs,
  value,
  onChange,
  inactiveVariant = "dim",
  size,
  className,
}: {
  tabs: TabItem<K>[]
  value: K
  onChange: (key: K) => void
  inactiveVariant?: RpgButtonVariant
  size?: RpgButtonSize
  className?: string
}) {
  return (
    <div className={className}>
      {tabs.map(tab => (
        <RpgButton
          key={tab.key}
          type="button"
          size={size}
          variant={value === tab.key ? "active" : inactiveVariant}
          disabled={tab.disabled}
          onClick={() => onChange(tab.key)}
        >
          {tab.label}
        </RpgButton>
      ))}
    </div>
  )
}
