import { useState } from "react"
import { RpgButton } from "./ui/RpgButton"

async function goLandscape(): Promise<void> {
  try {
    if (!document.fullscreenElement) await document.documentElement.requestFullscreen?.()
    const orientation = screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> }
    await orientation.lock?.("landscape")
  } catch { /*Refusé par le navigateur : le message suffit.*/ }
}

export function RotateHint() {
  const [dismissed, setDismissed] = useState(false)
  if (dismissed) return null
  return (
    <div className="pointer-events-auto fixed inset-0 z-1001 hidden flex-col items-center justify-center gap-5 bg-abyss/95 px-6 text-center font-pixel text-gold-text portrait:flex">
      <div className="h-12 w-7 rotate-90 rounded-[4px] border-2 border-gold" aria-hidden="true" />
      <p className="text-[12px] leading-[1.8] text-gold-bright">Turn your phone sideways</p>
      <p className="max-w-xs text-[9px] leading-[1.8] opacity-80">Zeldou is made to be played in landscape.</p>
      <RpgButton
        className="w-auto"
        onClick={() => {
          setDismissed(true)
          void goLandscape()
        }}
      >
        OK
      </RpgButton>
    </div>
  )
}
