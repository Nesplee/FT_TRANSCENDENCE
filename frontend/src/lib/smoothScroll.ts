let currentFrame: number | null = null

function easeInOutQuad(t: number): number {
  return t < 0.5 ? 2 * t * t : 1 - ((-2 * t + 2) ** 2) / 2
}

export function smoothScrollTo(el: HTMLElement, to: number, durationMs: number): void {
  if (currentFrame !== null) cancelAnimationFrame(currentFrame)

  const from = el.scrollTop
  const distance = to - from
  if (Math.abs(distance) < 1) return

  const start = performance.now()
  const step = (now: number) => {
    const t = Math.min(1, (now - start) / durationMs)
    el.scrollTop = from + distance * easeInOutQuad(t)
    currentFrame = t < 1 ? requestAnimationFrame(step) : null
  }
  currentFrame = requestAnimationFrame(step)
}
