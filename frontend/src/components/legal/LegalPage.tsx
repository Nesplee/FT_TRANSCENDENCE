import type { ReactNode } from "react"
import { RpgButton } from "../ui/RpgButton"
import { MuteButton } from "../ui/MuteButton"
import { HomeFooter } from "../home/HomeFooter"
import { smoothScrollTo } from "../../lib/smoothScroll"
import { P } from "./LegalParts"

const SCROLL_EASE_MS = 600

export interface LegalSection {
  id:    string
  label: string
  title: string
}

export interface LegalScreenProps {
  onBack:     () => void
  muted:      boolean
  toggleMute: () => void
}

export function LegalPage({
  id,
  title,
  lastUpdated,
  intro,
  tocLabel,
  sections,
  onBack,
  muted,
  toggleMute,
  children,
}: LegalScreenProps & {
  id:          string
  title:       string
  lastUpdated: string
  intro:       ReactNode
  tocLabel:    string
  sections:    LegalSection[]
  children:    ReactNode
}) {
  return (
    <div
      id={id}
      className="relative z-1 h-[100cqh] w-[100cqw] overflow-x-hidden overflow-y-auto overscroll-none bg-[linear-gradient(rgb(4_2_10/0.72),rgb(4_2_10/0.92))] scrollbar-gold scroll-pt-[clamp(52px,7vh,66px)]"
    >
      <header className="sticky top-0 z-30 flex h-[clamp(52px,7vh,66px)] w-full items-center gap-[clamp(8px,2vw,28px)] border-b-2 border-gold-dim bg-abyss px-[clamp(12px,4vw,48px)] shadow-[0_4px_20px_rgb(0_0_0/0.55)]">
        <button
          className="flex shrink-0 cursor-pointer items-center p-0 font-pixel text-[clamp(13px,1.5vw,19px)] tracking-[2px] text-gold-bright uppercase transition-[text-shadow,color] text-shadow-glow-gold-strong hover:text-white"
          onClick={onBack}
          aria-label="Back to home"
        >
          Zeldou
        </button>
        <div className="ml-auto flex items-center gap-[clamp(4px,1vw,10px)]">
          <RpgButton variant="dim" size="xs" onClick={onBack}>
            &lt; Back
          </RpgButton>
          <MuteButton muted={muted} toggleMute={toggleMute} />
        </div>
      </header>

      <main className="mx-auto my-[clamp(16px,5vh,56px)] flex w-[calc(100%-24px)] max-w-[960px] flex-col phone:w-[calc(100%-16px)]">
        <div className="flex flex-col items-center gap-3 border-2 border-gold-dim bg-abyss px-[clamp(16px,5vw,40px)] py-[clamp(20px,4vh,34px)] text-center shadow-panel">
          <h1 className="font-pixel text-[clamp(15px,2.2vw,24px)] leading-[1.5] tracking-[3px] text-gold-bright uppercase text-shadow-glow-gold-strong after:mx-auto after:mt-3 after:block after:h-[3px] after:w-14 after:bg-gold after:shadow-[0_0_12px_rgb(200_170_80/0.5)]">
            {title}
          </h1>
          <p className="font-pixel text-[7px] tracking-[1px] text-gold/70 uppercase">Last updated: {lastUpdated}</p>
          <P className="max-w-[560px] text-center">
            {intro}
          </P>
        </div>

        <div className="mt-[clamp(14px,3vh,22px)] grid gap-[clamp(14px,3vw,26px)] min-[860px]:grid-cols-[200px_1fr] min-[860px]:items-start">
          <nav
            aria-label={tocLabel}
            className="hidden flex-col gap-0.5 border-2 border-gold-dim bg-abyss p-[clamp(10px,1.6vw,16px)] shadow-panel min-[860px]:sticky min-[860px]:top-[calc(clamp(52px,7vh,66px)+clamp(14px,3vh,22px))] min-[860px]:flex"
          >
            <p className="mb-1.5 px-2 font-pixel text-[8px] tracking-[2px] text-gold/60 uppercase">On this page</p>
            <TocList containerId={id} sections={sections} />
          </nav>

          <details className="group border-2 border-gold-dim bg-abyss px-[clamp(12px,3vw,20px)] py-[clamp(10px,2vh,14px)] shadow-panel min-[860px]:hidden">
            <summary className="flex cursor-pointer list-none items-center justify-between font-pixel text-[10px] tracking-[2px] text-gold-bright uppercase">
              On this page
              <span className="text-gold transition-transform duration-200 group-open:rotate-180">▾</span>
            </summary>
            <nav aria-label={tocLabel} className="mt-2 flex flex-col gap-0.5 border-t border-gold-dim pt-2">
              <TocList containerId={id} sections={sections} />
            </nav>
          </details>

          <div className="flex flex-col gap-[clamp(20px,3vh,30px)] border-2 border-gold-dim bg-abyss px-[clamp(16px,5vw,40px)] py-[clamp(24px,5vh,44px)] shadow-panel">
            {children}

            <div className="flex justify-center pt-2">
              <RpgButton variant="default" size="xs" onClick={onBack} className="px-5 py-[11px] text-[10px]">
                &lt; Back to home
              </RpgButton>
            </div>
          </div>
        </div>
      </main>

      <HomeFooter />
    </div>
  )
}

function jumpToSection(containerId: string, id: string): void {
  const container = document.getElementById(containerId)
  const target = document.getElementById(id)
  if (!container || !target) return

  const padTop = parseFloat(getComputedStyle(container).scrollPaddingTop) || 0
  smoothScrollTo(container, Math.max(0, target.offsetTop - padTop), SCROLL_EASE_MS)
}

function TocLink({ containerId, id, index, label }: { containerId: string; id: string; index: number; label: string }) {
  return (
    <button
      type="button"
      onClick={() => jumpToSection(containerId, id)}
      className="flex items-center gap-2 rounded-none px-2 py-1.5 text-left font-serif text-[13px] text-gold-text/75 transition-colors hover:bg-gold-hover hover:text-gold-bright"
    >
      <span className="font-pixel text-[8px] text-gold/50">{String(index).padStart(2, "0")}</span>
      {label}
    </button>
  )
}

function TocList({ containerId, sections }: { containerId: string; sections: LegalSection[] }) {
  return sections.map((s, i) => (
    <TocLink key={s.id} containerId={containerId} id={s.id} index={i + 1} label={s.label} />
  ))
}
