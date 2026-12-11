import { SECTION, SECTION_TITLE } from "./sectionStyles"

export function ProjectSection() {

  return (
    <section id="project" className={SECTION}>
      <h2 className={SECTION_TITLE}>The Project</h2>

      <div className="flex max-w-[760px] flex-col gap-[1.2rem] text-center font-serif text-[clamp(15px,1.2vw,18px)] leading-[1.85] text-gold-text">
        <p>
          <strong className="text-gold-bright">Zeldou</strong> is our submission for the <em className="text-gold italic">ft_transcendence</em> project at
          <strong className="text-gold-bright"> 42</strong>. The subject requires a single-page web application,
          fully containerized, with registration and authentication, an
          online-playable game, and match statistics tracking.
        </p>
        <p>
          Instead of a Pong, we built a top-down action-RPG: a game client that
          renders the world and sends the player's actions; a server that
          simulates enemies, boss fights, damage and loot, and keeps every
          player of a party in sync; a separate interface for the home page,
          authentication, mode selection, and in-game menus; with a shared
          chat and match resumption after a disconnect.
        </p>
        <p>
          Every completed run, solo or in a party, is
          archived server-side: score, damage dealt, enemies defeated, hearts
          and coins collected, completion time. This data powers each
          player's profile and the public leaderboard shown below.
        </p>
      </div>
    </section>
  )
}
