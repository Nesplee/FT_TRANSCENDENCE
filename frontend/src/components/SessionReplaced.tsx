import { RpgButton } from "./ui/RpgButton"

export function SessionReplaced() {
  return (
    <div className="fixed inset-0 z-2000 flex flex-col items-center justify-center gap-4 bg-[#050308] px-4 text-center font-pixel text-gold-text">
      <div className="text-[14px] tracking-[1px] text-gold-bright text-shadow-[3px_3px_0_rgb(0_0_0/0.9)]">
        OPEN IN ANOTHER TAB
      </div>
      <p className="max-w-[420px] font-serif text-[14px]">
        Your account is now active in another tab or window. Only one can play at a time.
      </p>
      <div className="w-48">
        <RpgButton size="md" onClick={() => window.location.reload()}>Play here</RpgButton>
      </div>
    </div>
  )
}
