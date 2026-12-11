import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from "react"
import { RotateHint } from "./RotateHint"
import { cn } from "../lib/cn"

const KEYS = {
  up:     { key: "w",      code: "KeyW",   keyCode: 87 },
  left:   { key: "a",      code: "KeyA",   keyCode: 65 },
  down:   { key: "s",      code: "KeyS",   keyCode: 83 },
  right:  { key: "d",      code: "KeyD",   keyCode: 68 },
  attack: { key: " ",      code: "Space",  keyCode: 32 },
  action: { key: "e",      code: "KeyE",   keyCode: 69 },
  stats:  { key: "h",      code: "KeyH",   keyCode: 72 },
  pause:  { key: "Escape", code: "Escape", keyCode: 27 },
} as const

type KeyName = keyof typeof KEYS
type Dir = "up" | "down" | "left" | "right"

const held = new Set<KeyName>()

function sendKey(type: "keydown" | "keyup", name: KeyName): void {
  if (type === "keydown") {
    if (held.has(name)) return
    held.add(name)
  } else {
    if (!held.has(name)) return
    held.delete(name)
  }
  const { key, code, keyCode } = KEYS[name]
  const event = new KeyboardEvent(type, { key, code, bubbles: true, cancelable: true })
  Object.defineProperty(event, "keyCode", { get: () => keyCode })
  Object.defineProperty(event, "which", { get: () => keyCode })
  window.dispatchEvent(event)
}

function releaseAll(): void {
  for (const name of [...held]) sendKey("keyup", name)
}

export function TouchControls() {
  const [panel, setPanel] = useState<"chat" | "friends" | null>(null)

  useEffect(() => {
    const onHide = () => { if (document.hidden) releaseAll() }
    const noPinch = (e: Event) => e.preventDefault()
    document.addEventListener("visibilitychange", onHide)
    window.addEventListener("blur", releaseAll)
    document.addEventListener("gesturestart", noPinch)
    return () => {
      document.removeEventListener("visibilitychange", onHide)
      window.removeEventListener("blur", releaseAll)
      document.removeEventListener("gesturestart", noPinch)
      releaseAll()
    }
  }, [])

  return (
    <>
      <div
        className="pointer-events-none fixed inset-0 z-999 select-none"
        onContextMenu={e => e.preventDefault()}
      >
        <div className="pointer-events-auto fixed top-3 left-3 flex flex-col items-start gap-2">
          <div className="flex gap-2">
            <KeyButton name="pause" label="MENU" ariaLabel="Menu" className="h-10 px-3 text-[8px]" />
            <KeyButton name="stats" label="STATS" ariaLabel="Match stats" className="h-10 px-3 text-[8px]" />
          </div>
          <div className="flex gap-2">
            <PanelToggle
              rootId="chat-root" label="CHAT" name="chat"
              open={panel === "chat"} onToggle={() => setPanel(p => p === "chat" ? null : "chat")}
            />
            <PanelToggle
              rootId="side-root" label="FRIENDS" name="friends list"
              open={panel === "friends"} onToggle={() => setPanel(p => p === "friends" ? null : "friends")}
            />
          </div>
        </div>

        <DPad />

        <div className="pointer-events-auto fixed right-4 bottom-[calc(max(0px,(100vw-133.33dvh)/2-10px)*0.75+16px)] flex items-end gap-3">
          <KeyButton name="action" label="USE" ariaLabel="Use" className="mb-8 size-12 text-[9px]" />
          <KeyButton name="attack" label="ATK" ariaLabel="Attack" className="size-16 text-[10px]" />
        </div>
      </div>

      <RotateHint />
    </>
  )
}

function KeyButton({ name, label, ariaLabel, className }: {
  name: KeyName
  label: ReactNode
  ariaLabel: string
  className?: string
}) {
  const release = () => sendKey("keyup", name)
  return (
    <button
      type="button"
      aria-label={ariaLabel}
      className={cn(
        "flex touch-none items-center justify-center rounded-full border-2 border-gold-dim bg-night/60 font-pixel text-gold-text shadow-pixel-sm active:border-gold active:bg-gold-active active:text-gold-bright",
        className,
      )}
      onPointerDown={e => {
        e.preventDefault()
        e.currentTarget.setPointerCapture(e.pointerId)
        sendKey("keydown", name)
      }}
      onPointerUp={release}
      onPointerCancel={release}
      onLostPointerCapture={release}
    >
      {label}
    </button>
  )
}

function PanelToggle({ rootId, label, name, open, onToggle }: {
  rootId:   string
  label:    string
  name:     string
  open:     boolean
  onToggle: () => void
}) {
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    const el = document.getElementById(rootId)
    if (!el) return
    const check = () => setMounted(el.childElementCount > 0)
    check()
    const observer = new MutationObserver(check)
    observer.observe(el, { childList: true })
    return () => observer.disconnect()
  }, [rootId])

  useEffect(() => {
    const el = document.getElementById(rootId)
    if (!el) return
    if (!open) {
      const focused = document.activeElement
      if (focused instanceof HTMLElement && el.contains(focused)) focused.blur()
    }
    el.classList.toggle("pointer-coarse:hidden", !open)
  }, [rootId, open])

  if (!mounted) return null
  return (
    <button
      type="button"
      aria-label={open ? `Close ${name}` : `Open ${name}`}
      aria-pressed={open}
      className={cn(
        "flex h-10 touch-none items-center justify-center rounded-full border-2 px-3 font-pixel text-[8px] shadow-pixel-sm",
        open ? "border-gold bg-gold-active text-gold-bright" : "border-gold-dim bg-night/60 text-gold-text",
      )}
      onPointerDown={e => e.preventDefault()}
      onClick={onToggle}
    >
      {label}
    </button>
  )
}

function DPad() {
  const active = useRef(new Set<Dir>())

  const update = (e: ReactPointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    const dx = e.clientX - (r.left + r.width / 2)
    const dy = e.clientY - (r.top + r.height / 2)
    const next = new Set<Dir>()
    if (Math.hypot(dx, dy) > r.width * 0.15) {
      const s = Math.round(Math.atan2(dy, dx) / (Math.PI / 4))
      if (s >= -1 && s <= 1) next.add("right")
      if (s >= 1 && s <= 3) next.add("down")
      if (s >= 3 || s <= -3) next.add("left")
      if (s >= -3 && s <= -1) next.add("up")
    }
    for (const d of active.current) if (!next.has(d)) sendKey("keyup", d)
    for (const d of next) sendKey("keydown", d)
    active.current = next
  }

  const end = () => {
    for (const d of active.current) sendKey("keyup", d)
    active.current = new Set()
  }

  const arrow = "pointer-events-none absolute text-[12px] text-gold-text/70"

  return (
    <div
      aria-label="Move"
      className="pointer-events-auto fixed bottom-4 left-4 size-32 touch-none rounded-full border-2 border-gold-dim bg-night/50 shadow-pixel-sm"
      onPointerDown={e => {
        e.preventDefault()
        e.currentTarget.setPointerCapture(e.pointerId)
        update(e)
      }}
      onPointerMove={e => { if (e.currentTarget.hasPointerCapture(e.pointerId)) update(e) }}
      onPointerUp={end}
      onPointerCancel={end}
      onLostPointerCapture={end}
    >
      <span className={cn(arrow, "top-2 left-1/2 -translate-x-1/2")}>▲</span>
      <span className={cn(arrow, "bottom-2 left-1/2 -translate-x-1/2")}>▼</span>
      <span className={cn(arrow, "top-1/2 left-2 -translate-y-1/2")}>◀</span>
      <span className={cn(arrow, "top-1/2 right-2 -translate-y-1/2")}>▶</span>
    </div>
  )
}
