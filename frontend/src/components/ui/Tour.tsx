import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react"
import { Panel } from "./Panel"
import { RpgButton } from "./RpgButton"
import { ButtonRow } from "./ButtonRow"

export type TourStep = {
  target?: string
  title: string
  text: ReactNode
}

type Box = { top: number; left: number; width: number; height: number }

const PAD = 6
const GAP = 14
const MARGIN = 10

function measureTarget(target?: string): Box | null {
  if (!target) return null
  const rects = [...document.querySelectorAll<HTMLElement>(`[data-tour="${target}"]`)]
    .map(el => el.getBoundingClientRect())
    .filter(r => r.width > 0 && r.height > 0)
  if (rects.length === 0) return null
  const top = Math.min(...rects.map(r => r.top))
  const left = Math.min(...rects.map(r => r.left))
  const right = Math.max(...rects.map(r => r.right))
  const bottom = Math.max(...rects.map(r => r.bottom))
  return { top: top - PAD, left: left - PAD, width: right - left + PAD * 2, height: bottom - top + PAD * 2 }
}

function sameBox(a: Box | null | undefined, b: Box | null) {
  if (!a || !b) return a === b
  return a.top === b.top && a.left === b.left && a.width === b.width && a.height === b.height
}

function placeBubble(spot: Box | null, w: number, h: number) {
  const vw = window.innerWidth
  const vh = window.innerHeight
  const clampX = (x: number) => Math.min(Math.max(x, MARGIN), vw - w - MARGIN)
  const clampY = (y: number) => Math.min(Math.max(y, MARGIN), vh - h - MARGIN)
  if (!spot) return { top: clampY((vh - h) / 2), left: clampX((vw - w) / 2) }

  const centerX = spot.left + spot.width / 2 - w / 2
  const centerY = spot.top + spot.height / 2 - h / 2
  const room = {
    bottom: vh - (spot.top + spot.height) - GAP,
    top:    spot.top - GAP,
    right:  vw - (spot.left + spot.width) - GAP,
    left:   spot.left - GAP,
  }
  if (room.bottom >= h + MARGIN) return { top: spot.top + spot.height + GAP, left: clampX(centerX) }
  if (room.top >= h + MARGIN)    return { top: spot.top - GAP - h, left: clampX(centerX) }
  if (room.right >= w + MARGIN)  return { top: clampY(centerY), left: spot.left + spot.width + GAP }
  if (room.left >= w + MARGIN)   return { top: clampY(centerY), left: spot.left - GAP - w }
  return { top: room.top > room.bottom ? MARGIN : clampY(vh - h - MARGIN), left: clampX(centerX) }
}

export function Tour({ steps, onFinish }: { steps: TourStep[]; onFinish: () => void }) {
  const [index, setIndex] = useState(0)
  const [spot, setSpot] = useState<Box | null>(null)
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null)
  const bubbleRef = useRef<HTMLDivElement>(null)
  const nextRef = useRef<HTMLButtonElement>(null)
  const step = steps[index]
  const last = index === steps.length - 1

  useEffect(() => {
    let frame = 0
    let current: Box | null | undefined
    const tick = () => {
      const next = measureTarget(step.target)
      if (!sameBox(current, next)) {
        current = next
        setSpot(next)
      }
      frame = requestAnimationFrame(tick)
    }
    tick()
    return () => cancelAnimationFrame(frame)
  }, [step.target])

  useLayoutEffect(() => {
    const bubble = bubbleRef.current
    if (!bubble) return
    const place = () => setPos(placeBubble(spot, bubble.offsetWidth, bubble.offsetHeight))
    place()
    window.addEventListener("resize", place)
    return () => window.removeEventListener("resize", place)
  }, [spot, index])

  useEffect(() => {
    nextRef.current?.focus({ preventScroll: true })
  }, [index])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const focused = document.activeElement
      if (e.key === "Escape") onFinish()
      else if (e.key === "Enter") {
        if (focused instanceof HTMLButtonElement && bubbleRef.current?.contains(focused)) focused.click()
        else nextRef.current?.click()
      }
      else if (e.key === "ArrowRight") setIndex(i => Math.min(i + 1, steps.length - 1))
      else if (e.key === "ArrowLeft") setIndex(i => Math.max(i - 1, 0))
      else return
      e.preventDefault()
      e.stopImmediatePropagation()
    }
    window.addEventListener("keydown", onKey, true)
    return () => window.removeEventListener("keydown", onKey, true)
  }, [onFinish, steps.length])

  const next = () => (last ? onFinish() : setIndex(i => i + 1))

  return (
    <div data-modal-overlay data-tour-overlay className="fixed inset-0 z-200">
      {spot ? (
        <div
          className="pointer-events-none fixed border-2 border-gold-bright shadow-[0_0_0_9999px_rgb(0_0_0/0.72),0_0_24px_rgb(200_170_80/0.55)] transition-[top,left,width,height] duration-200"
          style={spot}
        />
      ) : (
        <div className="fixed inset-0 bg-black/72" />
      )}
      <div
        ref={bubbleRef}
        role="dialog"
        aria-label={step.title}
        className="fixed"
        style={pos ?? { top: 0, left: 0, visibility: "hidden" }}
      >
        <Panel title={step.title} maxWidthPx={380} gapPx={12} className="w-[min(380px,calc(100vw-20px))]">
          <div className="font-pixel text-[clamp(7px,1.3cqmin,10px)] leading-[1.8] text-gold-text">{step.text}</div>
          <div className="flex items-center justify-between gap-3">
            <span className="font-pixel text-[clamp(6px,1cqmin,8px)] tracking-[1px] text-gold/55">
              {index + 1} / {steps.length}
            </span>
            <RpgButton variant="dim" size="xs" onClick={onFinish}>Skip</RpgButton>
          </div>
          <ButtonRow>
            <RpgButton variant="dim" disabled={index === 0} onClick={() => setIndex(i => i - 1)}>Back</RpgButton>
            <RpgButton ref={nextRef} onClick={next}>{last ? "Finish" : "Next"}</RpgButton>
          </ButtonRow>
        </Panel>
      </div>
    </div>
  )
}
