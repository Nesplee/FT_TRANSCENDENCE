import { HomeNav } from "../components/home/HomeNav"
import { Hero } from "../components/home/Hero"
import { FeatureSection } from "../components/home/FeatureSection"
import { ProjectSection } from "../components/home/ProjectSection"
import { TeamSection } from "../components/home/TeamSection"
import { LeaderboardBoard } from "../components/home/LeaderboardBoard"
import { HomeFooter } from "../components/home/HomeFooter"
import type { Me } from "../lib/me"

/**
 * Page d'accueil publique : présentation du jeu, du projet et de l'équipe, plus
 * le classement live. Accessible sans être connecté, le bouton "Jouer" renvoie
 * vers le login si pas connecté, sinon vers le lobby (voir App.tsx).
 */
export function Home({
  me,
  onPlay,
  onLogin,
  onLogout,
  muted,
  toggleMute,
}: {
  me:         Me | null
  onPlay:     () => void
  onLogin:    () => void
  onLogout:   () => void
  muted:      boolean
  toggleMute: () => void
}) {
  return (
    <div
      id="home"
      className="relative z-1 h-[100cqh] w-[100cqw] scroll-pt-(--home-nav-h) overflow-x-hidden overflow-y-auto overscroll-none scroll-auto bg-[linear-gradient(rgb(4_2_10/0.72),rgb(4_2_10/0.92))] [--home-nav-h:calc(var(--home-nav-row-h)+var(--home-nav-links-h))] [--home-nav-links-h:0px] [--home-nav-row-h:clamp(52px,7vh,66px)] nav-compact:[--home-nav-links-h:30px] nav-menu:[--home-nav-links-h:0px]"
    >
      <HomeNav me={me} onPlay={onPlay} onLogin={onLogin} onLogout={onLogout} muted={muted} toggleMute={toggleMute} />
      <main className="flex flex-col">
        <Hero onPlay={onPlay} />
        <FeatureSection />
        <ProjectSection />
        <TeamSection />
        <LeaderboardBoard onPlay={onPlay} />
      </main>
      <HomeFooter />
    </div>
  )
}
