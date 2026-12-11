import { LegalPage, type LegalSection, type LegalScreenProps } from "../components/legal/LegalPage"
import { Section, P, Strong, List } from "../components/legal/LegalParts"

const LAST_UPDATED = "December 2, 2026"

const SECTIONS: LegalSection[] = [
  { id: "accept",       label: "Accepting these terms", title: "Accepting these terms" },
  { id: "eligibility",  label: "Who can play",          title: "Who can play" },
  { id: "account",      label: "Your account",          title: "Your account" },
  { id: "conduct",      label: "Acceptable use",        title: "Acceptable use" },
  { id: "content",      label: "Your content",          title: "Your content" },
  { id: "ip",           label: "Intellectual property", title: "Intellectual property" },
  { id: "availability", label: "Availability",          title: "Availability and disclaimer" },
  { id: "termination",  label: "Suspension & deletion", title: "Suspension and account deletion" },
  { id: "changes",      label: "Changes",               title: "Changes" },
  { id: "law",          label: "Governing law",         title: "Governing law and contact" },
]

export function Terms({ onBack, muted, toggleMute }: LegalScreenProps) {
  return (
    <LegalPage
      id="terms"
      title="Terms of Service"
      lastUpdated={LAST_UPDATED}
      tocLabel="Sections of these terms"
      sections={SECTIONS}
      onBack={onBack}
      muted={muted}
      toggleMute={toggleMute}
      intro={
        <>
          Zeldou is an online multiplayer game built by a team of five students
          at 42 Lausanne as part of the <em className="text-gold italic">ft_transcendence</em> project.
          These terms explain what you can expect from the game, and what we
          expect from you when you play it.
        </>
      }
    >
      <Section id="accept" index={1} title="Accepting these terms">
        <P>
          By creating an account or playing Zeldou, you agree to these
          Terms of Service and to our{" "}
          <a href="#privacy" className="text-gold underline decoration-gold-dim transition-colors hover:text-gold-bright">
            Privacy Policy
          </a>. If you do not agree with them, please do not use the
          game.
        </P>
        <P>
          Zeldou uses <Strong>two cookies</Strong>, both strictly necessary:
          one keeps you logged in, the other protects signing in with GitHub.
          They cannot be turned off, because the game cannot work without
          them. They are described in the{" "}
          <a href="#privacy" className="text-gold underline decoration-gold-dim transition-colors hover:text-gold-bright">
            Cookies and browser storage
          </a>{" "}
          section of our Privacy Policy.
        </P>
      </Section>

      <Section id="eligibility" index={2} title="Who can play">
        <P>
          Zeldou is a school project, built and run for demonstration
          and evaluation purposes as part of the ft_transcendence
          curriculum at 42 Lausanne. It is offered to players on that
          basis, free of charge, with no account tier, subscription or
          payment of any kind.
        </P>
        <P>
          To play, you need an account, created with a valid e-mail
          address or through GitHub. You must be{" "}
          <Strong>at least 16 years old</Strong> to create one. Anyone
          can visit the home page and see the public leaderboard
          without an account.
        </P>
      </Section>

      <Section id="account" index={3} title="Your account">
        <List items={[
          <>you are responsible for keeping your <Strong>password</Strong> secret, and for anything done from your account;</>,
          <>the information you give us when you register (username, e-mail address, or your GitHub profile if you sign in that way) must be accurate;</>,
          <>each account is meant for a <Strong>single person</Strong>; do not share your account or play on someone else's;</>,
          <>let us know if you believe your account has been accessed without your permission.</>,
        ]} />
      </Section>

      <Section id="conduct" index={4} title="Acceptable use">
        <P>When using Zeldou, you agree not to:</P>
        <List items={[
          <>cheat, exploit bugs, or use any tool or script to gain an unfair advantage;</>,
          <>harass, threaten, or abuse other players, including in party or global chat;</>,
          <>impersonate another player, the Zeldou team, or 42;</>,
          <>upload an avatar, or write a bio, that is offensive, illegal, or infringes someone else's rights;</>,
          <>attempt to disrupt the game or its server (for example by overloading it, or probing it for vulnerabilities).</>,
        ]} />
        <P>
          We may remove content, restrict features, or take the steps
          described in <Strong>Suspension and account deletion</Strong> below
          for anyone who breaks these rules.
        </P>
      </Section>

      <Section id="content" index={5} title="Your content">
        <P>
          You keep ownership of what you add to your profile: your
          avatar image and your bio. By uploading an avatar, you confirm
          you have the right to use it, and you allow us to store it and
          show it to other players, as described in our Privacy Policy.
          We may resize or re-encode uploaded images, and we may remove
          content that breaks the rules in{" "}
          <Strong>Acceptable use</Strong> above.
        </P>
      </Section>

      <Section id="ip" index={6} title="Intellectual property">
        <P>
          The Zeldou game's code and original artwork are the work of
          its student team, made as a school project. We do not claim
          any trademark or commercial right over them, and they are not
          currently published under an open-source license. If you
          would like to reuse any part of them, please ask a member of
          the team first (see the Team section of the home page).
        </P>
        <P>
          Some assets are not original work by the team. The game
          sprites and tilesets come from{" "}
          <Strong>The Spriters Resource</Strong> (spriters-resource.com),{" "}
          <Strong>Sprite Database</Strong> (spritedatabase.net) and the
          &ldquo;Zelda-like tilesets and sprites&rdquo; pack on{" "}
          <Strong>OpenGameArt</Strong> (opengameart.org), by ArMM1998,
          dedicated to the public domain (CC0 1.0). Except for that
          pack, the sprites come from existing video games or depict
          characters from existing video games, anime or cartoons, and
          some were edited by the team. All rights remain with their
          original creators and copyright holders. The background music
          and the background video come from the Warcraft games by
          Blizzard Entertainment, and the click sound comes from Mixkit.
        </P>
        <P>
          We make no ownership claim over these assets and are not
          affiliated with, or endorsed by, their owners. They are used
          here for a non-commercial, educational student project and
          are not presented as our own creation. If you own one of
          them and want it removed, please contact a member of the
          team: our profiles are linked in the Team section of the
          home page.
        </P>
      </Section>

      <Section id="availability" index={7} title="Availability and disclaimer">
        <P>
          Zeldou is <Strong>self-hosted, in Switzerland, by a member of
          the Zeldou team</Strong>, not run by a commercial provider.
          During the project's defense, it may instead run temporarily
          on a different computer (for example, one provided by the
          school).
        </P>
        <P>
          As a student project, Zeldou is provided <Strong>as is</Strong>,
          without any guarantee of uptime, uninterrupted access, or
          freedom from bugs. We will try to keep it running and to fix
          issues we are told about, but we cannot promise the service
          will always be available.
        </P>
      </Section>

      <Section id="termination" index={8} title="Suspension and account deletion">
        <P>
          You can delete your own account at any time, instantly, from
          your in-game profile. See our Privacy Policy for what happens
          to your data when you do.
        </P>
        <P>
          We may suspend or delete an account that breaks the rules in{" "}
          <Strong>Acceptable use</Strong> above, or that we reasonably
          believe is being used to harm the game or other players. Where
          practical, we will try to let you know why.
        </P>
      </Section>

      <Section id="changes" index={9} title="Changes">
        <P>
          We may update these terms as the game evolves. If we do, the
          date at the top of this page will be updated. Continuing to
          play after a change means you accept the new terms.
        </P>
      </Section>

      <Section id="law" index={10} title="Governing law and contact">
        <P>
          These terms are governed by Swiss law. For any question about
          them, contact a member of the Zeldou team (see the Team
          section of the home page).
        </P>
      </Section>
    </LegalPage>
  )
}
