import { useEffect } from "react"

const NO_ZOOM = "width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no"

export function useNoZoom(): void {
  useEffect(() => {
    const meta = document.querySelector<HTMLMetaElement>('meta[name="viewport"]')
    const previous = meta?.content
    if (meta) meta.content = NO_ZOOM

    const previousTouch = document.body.style.touchAction
    document.body.style.touchAction = "manipulation"

    const noPinch = (e: Event) => e.preventDefault()
    document.addEventListener("gesturestart", noPinch)

    return () => {
      if (meta && previous !== undefined) meta.content = previous
      document.body.style.touchAction = previousTouch
      document.removeEventListener("gesturestart", noPinch)
    }
  }, [])
}
