import type { RefObject, ChangeEvent } from "react"
import { RpgButton } from "../components/ui/RpgButton"
import { Modal } from "../components/ui/Modal"
import { getClickVolume, setClickVolume, getMusicVolume, setMusicVolume } from "../lib/audio"

const LABEL = "font-pixel text-[9px] tracking-[1px] text-gold-text uppercase"
const SLIDER = "w-full accent-gold"

export function OptionsModal({ onClose, audioRef }: {
  onClose: () => void
  audioRef: RefObject<HTMLAudioElement | null>
}) {
  const handleClickVolume = (e: ChangeEvent<HTMLInputElement>) => {
    setClickVolume(Number(e.target.value) / 100)
  }

  const handleMusicVolume = (e: ChangeEvent<HTMLInputElement>) => {
    const volume = Number(e.target.value) / 100
    setMusicVolume(volume)
    if (audioRef.current) audioRef.current.volume = volume
  }

  return (
    <Modal onClose={onClose} title="Options">
      <label className={LABEL}>Click Volume</label>
      <input type="range" min="0" max="100"
        className={SLIDER}
        defaultValue={getClickVolume() * 100}
        onChange={handleClickVolume} />

      <label className={LABEL}>Music Volume</label>
      <input type="range" min="0" max="100"
        className={SLIDER}
        defaultValue={getMusicVolume() * 100}
        onChange={handleMusicVolume} />

      <RpgButton onClick={onClose}>Close</RpgButton>
    </Modal>
  )
}
