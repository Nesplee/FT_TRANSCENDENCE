import { useContext, useEffect, useRef, type MouseEvent, type ReactNode } from "react"
import { Panel } from "./Panel"
import { cn } from "../../lib/cn"
import { ModalEscapeContext } from "./ModalEscapeContext"

export function Modal({
  onClose,
  title,
  children,
  className,
  maxWidthPx = 500,
}: {
  onClose: () => void
  title?: ReactNode
  children: ReactNode
  className?: string
  maxWidthPx?: number
}) {
  const stop = (e: MouseEvent) => e.stopPropagation()
  const overlayRef = useRef<HTMLDivElement>(null)
  const pressedOnOverlay = useRef(false)
  const closeOnEscape = useContext(ModalEscapeContext)

  useEffect(() => {
    if (!closeOnEscape) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return
      const overlays = document.querySelectorAll("[data-modal-overlay]")
      if (overlays[overlays.length - 1] === overlayRef.current) onClose()
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [closeOnEscape, onClose])

  return (
    <div
      ref={overlayRef}
      data-modal-overlay
      className="fixed inset-0 z-100 flex items-center justify-center bg-black/80"
      onPointerDown={e => { pressedOnOverlay.current = e.target === e.currentTarget }}
      onPointerUp={e => { if (e.target !== e.currentTarget) pressedOnOverlay.current = false }}
      onClick={() => { if (pressedOnOverlay.current) onClose() }}
    >
      <Panel
        className={cn("max-h-[calc(100dvh-16px)] overflow-y-auto overscroll-contain scrollbar-gold", className)}
        maxWidthPx={maxWidthPx}
        onClick={stop}
        title={title}
      >
        {children}
      </Panel>
    </div>
  )
}
