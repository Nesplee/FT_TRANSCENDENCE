import { RpgButton } from "./RpgButton"
import { Icon } from "./Icon"

export function MuteButton({
  muted,
  toggleMute,
  className,
}: {
  muted: boolean
  toggleMute: () => void
  className?: string
}) {
  return (
    <RpgButton variant="dim" size="xs" className={className} onClick={toggleMute}>
      <Icon
        name={muted ? "volume-down" : "volume-up"}
        alt={muted ? "Muted" : "Sound On"}
        className="size-4 object-contain"
      />
    </RpgButton>
  )
}
