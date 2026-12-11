import { useEffect, useRef, useState } from "react"
import { RpgButton } from "../ui/RpgButton"
import { MuteButton } from "../ui/MuteButton"
import type { Me } from "../../lib/me"

const LINKS: { id: string; label: string }[] = [
  { id: "game",        label: "The Game" },
  { id: "project",     label: "The Project" },
  { id: "team",        label: "The Team" },
  { id: "leaderboard", label: "Leaderboard" },
]

const BARS =
  "relative block h-0.5 w-4 bg-current before:absolute before:-top-1.5 before:left-0 before:block before:h-0.5 before:w-4 before:bg-current after:absolute after:top-1.5 after:left-0 after:block after:h-0.5 after:w-4 after:bg-current"

export function HomeNav({
  me,
  onPlay,
  onLogin,
  onLogout,
  muted,
  toggleMute,
}: {
  me:         Me | null
  onPlay:     () => void
  onLogout:   () => void
  onLogin:    () => void
  muted:      boolean
  toggleMute: () => void
}) {
  const username = me?.username ?? me?.email ?? null

  const [menuOpen, setMenuOpen] = useState(false)
  const headerRef = useRef<HTMLElement>(null)

  useEffect(() => {
    if (!menuOpen) return
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setMenuOpen(false) }
    const onPointer = (e: PointerEvent) => {
      if (!headerRef.current?.contains(e.target as Node)) setMenuOpen(false)
    }
    window.addEventListener("keydown", onKey)
    window.addEventListener("pointerdown", onPointer)
    return () => {
      window.removeEventListener("keydown", onKey)
      window.removeEventListener("pointerdown", onPointer)
    }
  }, [menuOpen])

  // Défilement natif : scrollIntoView respecte le scroll-padding-top de #home,
  // la section s'arrête donc sous la barre collante. Sans id : retour en haut.
  const scrollToSection = (id: string) => {
    if (id) document.getElementById(id)?.scrollIntoView({ behavior: "smooth" })
    else document.getElementById("home")?.scrollTo({ top: 0, behavior: "smooth" })
  }

  const goTo = (id: string) => {
    setMenuOpen(false)
    scrollToSection(id)
  }

  return (
    <header
      ref={headerRef}
      className="sticky top-0 z-30 flex h-(--home-nav-h) w-full items-center gap-[clamp(8px,2vw,28px)] border-b-2 border-gold-dim bg-abyss px-[clamp(12px,4vw,48px)] shadow-[0_4px_20px_rgb(0_0_0/0.55)] nav-compact:grid nav-compact:grid-cols-[auto_1fr] nav-compact:grid-rows-[var(--home-nav-row-h)_var(--home-nav-links-h)] nav-compact:gap-y-0"
    >
      <button
        className="flex shrink-0 cursor-pointer items-center p-0 font-pixel text-[clamp(13px,1.5vw,19px)] tracking-[2px] text-gold-bright uppercase transition-[text-shadow,color] text-shadow-glow-gold-strong hover:text-white hover:text-shadow-[0_0_18px_#fff3b0]"
        onClick={() => scrollToSection("")}
        aria-label="Back to top"
      >
        Zeldou
      </button>

      <nav className="mx-auto flex gap-[clamp(6px,1.8vw,24px)] nav-compact:col-span-full nav-compact:row-start-2 nav-compact:mx-0 nav-compact:items-center nav-compact:justify-center nav-compact:gap-[clamp(6px,3vw,24px)] nav-compact:self-stretch nav-compact:border-t nav-compact:border-gold-dim nav-menu:hidden">
        {LINKS.map((l) => (
          <button
            key={l.id}
            className="cursor-pointer border-b-2 border-transparent px-0.5 py-1 font-pixel text-[clamp(8px,0.9vw,10px)] tracking-[1px] whitespace-nowrap text-gold-text uppercase transition-[color,border-color,text-shadow] hover:border-gold hover:text-gold-bright hover:text-shadow-glow-gold nav-compact:text-[8px]"
            onClick={() => scrollToSection(l.id)}
          >
            {l.label}
          </button>
        ))}
      </nav>

      <div className="flex shrink-0 items-center gap-[clamp(4px,1vw,10px)] nav-compact:col-start-2 nav-compact:row-start-1 nav-compact:justify-self-end">
        {username && <span className="max-w-[160px] truncate font-pixel text-[9px] text-gold-bright text-shadow-glow-gold phone:hidden" title={username}>{username}</span>}
        {!me && (
          <RpgButton variant="dim" size="xs" onClick={onLogin}>
            Log in
          </RpgButton>
        )}
        {me && (
          <>
            <RpgButton variant="dim" size="xs" onClick={onLogout}>
              Log out
            </RpgButton>
            <RpgButton variant="active" size="xs" onClick={onPlay}>
              Play!
            </RpgButton>
          </>
        )}
        <MuteButton muted={muted} toggleMute={toggleMute} />
        <RpgButton
          variant="dim"
          size="xs"
          className="hidden nav-menu:inline-flex nav-menu:h-[37px] nav-menu:w-11 nav-menu:items-center nav-menu:justify-center nav-menu:p-0"
          aria-label="Menu"
          aria-expanded={menuOpen}
          aria-controls="home-nav-menu"
          onClick={() => setMenuOpen((o) => !o)}
        >
          <span aria-hidden="true" className={BARS} />
        </RpgButton>
      </div>

      {menuOpen && (
        <nav id="home-nav-menu" className="absolute top-full right-0 left-0 flex flex-col border-b-2 border-gold-dim bg-abyss shadow-[0_8px_20px_rgb(0_0_0/0.55)] nav-full:hidden">
          {LINKS.map((l) => (
            <button
              key={l.id}
              className="cursor-pointer border-t border-gold-dim px-[clamp(12px,4vw,48px)] py-4 text-left font-pixel text-[11px] tracking-[1px] text-gold-text uppercase hover:bg-gold-hover hover:text-gold-bright focus-visible:bg-gold-hover focus-visible:text-gold-bright"
              onClick={() => goTo(l.id)}
            >
              {l.label}
            </button>
          ))}
        </nav>
      )}
    </header>
  )
}
