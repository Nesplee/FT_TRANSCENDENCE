const CLICK_VOLUME_KEY = "click-volume"
const MUSIC_VOLUME_KEY = "music-volume"
const DEFAULT_VOLUME   = 0.5

const clamp = (value: number) => Math.min(1, Math.max(0, value))

function loadVolume(key: string): number {
  try {
    const raw = localStorage.getItem(key)
    if (raw === null) return DEFAULT_VOLUME
    const value = Number(raw)
    return Number.isFinite(value) ? clamp(value) : DEFAULT_VOLUME
  } catch {
    return DEFAULT_VOLUME
  }
}

function saveVolume(key: string, value: number): void {
  try { localStorage.setItem(key, String(value)) } catch { /* stockage indisponible */ }
}

let clickVolume = loadVolume(CLICK_VOLUME_KEY)
let clickMuted = true
let musicVolume = loadVolume(MUSIC_VOLUME_KEY)

export const setMusicVolume = (value: number) => {
  musicVolume = clamp(value)
  saveVolume(MUSIC_VOLUME_KEY, musicVolume)
}

export const getMusicVolume = () => musicVolume

export const setClickVolume = (value: number) => {
  clickVolume = clamp(value)
  saveVolume(CLICK_VOLUME_KEY, clickVolume)
}

export const getClickVolume = () => clickVolume

export const setClickMuted = (value: boolean) => {
  clickMuted = value
}

export const playClick = () => {
  if (clickMuted) return
  const audio = new Audio("/click.mp3")
  audio.volume = clickVolume
  audio.play().catch(() => {})
}
