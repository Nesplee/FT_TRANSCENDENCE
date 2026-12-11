import { SECTION, SECTION_TITLE } from "./sectionStyles"

import { Icon, type IconName } from "../ui/Icon"
import { SectionTitle } from "../ui/SectionTitle"
const  accentCol = "#e0b862"

const FEATURES: { icon: IconName; accent: string; title: string; text: string }[] = [
  {
    icon: "map",
    accent: accentCol,
    title: "Dungeon Solo",
    text: "Explore dungeons, solve mechanisms, save the princesses.",
  },
  {
    icon: "coop",
    accent: accentCol,
    title: "Multi Coop",
    text: "Create a party, invite your friends, play through the story together",
  },
  {
    icon: "loot",
    accent: accentCol,
    title: "Boss & Loot",
    text: "Every run boosts your stats and climbs you up the leaderboard.",
  },
]

export function FeatureSection() {

  return (
    <section id="game" className={SECTION}>
      <h2 className={SECTION_TITLE}>The Game</h2>
      <div className="grid w-full max-w-[2000px] grid-cols-[repeat(auto-fit,minmax(240px,1fr))] gap-[clamp(16px,2.5vw,28px)]">
        {FEATURES.map((f) => (
          <article
            key={f.title}
            className="flex flex-col items-center gap-3 border-2 border-gold-dim bg-night px-[clamp(16px,2vw,26px)] py-[clamp(22px,2.6vw,36px)] text-center shadow-pixel transition-[translate,border-color,box-shadow] hover:-translate-y-2 hover:border-(--card-accent) hover:shadow-[6px_10px_0_rgb(0_0_0/0.6),0_0_28px_color-mix(in_oklab,var(--card-accent)_35%,transparent)]"
            style={{ "--card-accent": f.accent } as React.CSSProperties}
          >
            <div className="flex size-[100px] items-center justify-center">
              <Icon name={f.icon} alt={f.title} />
            </div>
            <SectionTitle className="text-[clamp(11px,1.15vw,14px)] leading-normal text-gold-bright text-shadow-glow-gold">{f.title}</SectionTitle>
            <p className="font-serif text-[clamp(14px,1.15vw,16px)] leading-[1.65] text-gold-text">{f.text}</p>
          </article>
        ))}
      </div>
    </section>
  )
}
