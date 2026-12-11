export function isTouchDevice(): boolean {
  try {
    return window.matchMedia("(pointer: coarse)").matches
  } catch {
    return false
  }
}
