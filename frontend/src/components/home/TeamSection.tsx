import { Avatar } from "../ui/Avatar"
import raulAvatar    from "./assets/profile/Raul.webp"
import alessioAvatar from "./assets/profile/Alessio.webp"
import danielAvatar  from "./assets/profile/Daniel.webp"
import isaiahAvatar  from "./assets/profile/Isaiah.webp"
import dimitriAvatar from "./assets/profile/Dimitri.webp"
import { SECTION, SECTION_INTRO, SECTION_TITLE } from "./sectionStyles"

interface Member {
  name:   string
  role:   string
  github: string
  avatar: string
}

const TEAM: Member[] = [
  { name: "Raul", role: "Project Manager (PM), Developer (frontend / backend)",   github: "https://github.com/RaulBatista1912", avatar: raulAvatar },
  { name: "Alessio", role: "Developer (frontend / backend), Authentication.",    github: "https://github.com/Rjot90", avatar: alessioAvatar },
  { name: "Daniel", role: "Product Owner (PO), Developer Gameplay",  github: "https://github.com/daniel149afonso", avatar: danielAvatar },
  { name: "Isaiah", role: "Network Developer, Game, Security.",    github: "https://github.com/isaiahrbs", avatar: isaiahAvatar },
  { name: "Dimitri", role: "Tech Lead, (Infrastructure / Backend)",     github: "https://github.com/Nesplee", avatar: dimitriAvatar },
]

export function TeamSection() {

  return (
    <section id="team" className={SECTION}>
      <h2 className={SECTION_TITLE}>THE TEAM</h2>
      <p className={SECTION_INTRO}>Five students from 42.</p>

      <div className="mt-[clamp(16px,3vh,32px)] grid w-full max-w-[1080px] grid-cols-[repeat(5,1fr)] gap-[clamp(10px,1.4vw,20px)] team-2col:max-w-[460px] team-2col:grid-cols-[repeat(2,1fr)] team-1col:max-w-[260px] team-1col:grid-cols-[1fr]">
        {TEAM.map((m) => (
          <a
            key={m.name}
            className="group flex flex-col items-center gap-[9px] border-2 border-gold-dim bg-night px-[clamp(8px,1vw,16px)] py-[clamp(16px,1.6vw,26px)] text-center shadow-pixel transition-[translate,border-color,box-shadow] hover:-translate-y-1.5 hover:border-gold hover:shadow-pixel-hover-lg"
            href={m.github}
            target="_blank"
            rel="noreferrer"
          >
            <Avatar pixelated className="size-70 group-hover:border-gold" src={m.avatar} alt={m.name} loading="lazy" decoding="async" />
            <span className="font-pixel text-[clamp(10px,1vw,12px)] leading-normal tracking-[1px] text-gold-bright text-shadow-glow-gold">{m.name}</span>
            <span className="font-serif text-[clamp(13px,1vw,15px)] leading-[1.55] text-gold-text">{m.role}</span>
            <span className="mt-1 font-pixel text-[8px] tracking-[1px] text-gold/60 uppercase transition-colors group-hover:text-gold">[GitHub]</span>
          </a>
        ))}
      </div>
    </section>
  )
}
