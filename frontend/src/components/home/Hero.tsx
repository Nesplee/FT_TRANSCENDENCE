import { RpgButton } from "../ui/RpgButton"

const PLAY =
  "relative overflow-hidden animate-glow-pulse will-change-[filter] border-gold-bright! bg-[linear-gradient(180deg,#ffe9a8_0%,#c8aa50_55%,#a8842f_100%)]! text-[#1a1206]! text-shadow-[0_1px_0_rgb(255_245_200/0.5)]! shadow-[4px_4px_0_rgb(0_0_0/0.9),0_0_24px_rgb(200_170_80/0.55)]! enabled:hover:border-[#fff8d8]! enabled:hover:bg-[linear-gradient(180deg,#fff3c8_0%,#e8c968_55%,#b8923a_100%)]! enabled:hover:shadow-[4px_4px_0_rgb(0_0_0/0.9),0_0_34px_rgb(255_220_120/0.75)]! after:pointer-events-none after:absolute after:inset-0 after:animate-shimmer after:bg-[linear-gradient(100deg,transparent_30%,rgb(255_255_255/0.45)_50%,transparent_70%)] after:bg-size-[200%_100%]"

export function Hero({ onPlay }: { onPlay: () => void }) {
  return (
    <section className="relative flex min-h-[calc(100svh-var(--home-nav-h))] flex-col items-center justify-center px-[clamp(16px,6vw,64px)] pt-[clamp(28px,5vh,64px)] pb-[clamp(40px,7vh,88px)] text-center short:pt-[clamp(12px,3vh,28px)] short:pb-[clamp(16px,4vh,40px)]">
      <div className="flex max-w-[820px] flex-col items-center gap-[clamp(20px,3vh,34px)] short:gap-[clamp(10px,2vh,20px)]">
        <img
          src="/title.png"
          alt="ZELDOU"
          className="h-auto w-[min(78vw,480px,calc((100svh-var(--home-nav-h))*0.72))] [filter:drop-shadow(0_0_22px_rgb(200_170_80/0.35))_drop-shadow(0_2px_8px_rgb(0_0_0/0.8))]"
        />

        <p className="max-w-[40ch] font-serif text-[clamp(17px,1.5vw,23px)] leading-[1.75] text-gold-text text-shadow-[0_2px_12px_rgb(0_0_0/0.9)] short:text-[clamp(14px,1.3vw,18px)] short:leading-normal">
          A solo or co-op action-RPG.
          Explore dungeons, take down bosses, climb the leaderboard.
        </p>

        <div className="flex w-[min(92vw,560px)] flex-wrap justify-center gap-[clamp(10px,2vw,20px)] *:flex-[1_1_220px]">
          <RpgButton size="lg" className={PLAY} onClick={onPlay}>
            Play
          </RpgButton>
          <RpgButton size="lg" variant="dim" onClick={() => document.getElementById("leaderboard")?.scrollIntoView({ behavior: "smooth" })}>
            Leaderboard
          </RpgButton>
        </div>
      </div>

      <button
        className="mt-[clamp(28px,5vh,56px)] flex cursor-pointer flex-col items-center gap-3 px-2.5 py-1.5 font-pixel text-[clamp(10px,1vw,12px)] tracking-[2px] text-gold-text uppercase transition-colors hover:text-gold-bright short:mt-[clamp(10px,2vh,24px)] very-short:hidden"
        onClick={() => document.getElementById("game")?.scrollIntoView({ behavior: "smooth" })}
        aria-label="Scroll down"
      >
        <span>DISCOVER</span>
        <span className="size-[18px] rotate-45 border-r-3 border-b-3 border-current" />
      </button>
    </section>
  )
}
