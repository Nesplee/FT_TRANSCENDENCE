import { LegalPage, type LegalSection, type LegalScreenProps } from "../components/legal/LegalPage"
import { Section, Sub, P, Strong, List } from "../components/legal/LegalParts"

const LAST_UPDATED = "December 2, 2026"

const SECTIONS: LegalSection[] = [
  { id: "who",         label: "Who's responsible",     title: "Who is responsible" },
  { id: "data",        label: "Data we collect",       title: "Data we collect" },
  { id: "why",         label: "Why we use it",         title: "Why we use this data" },
  { id: "visibility",  label: "What others can see",   title: "What other players can see" },
  { id: "third-party", label: "Third-party services",  title: "Third-party services" },
  { id: "storage",     label: "Cookies & storage",     title: "Cookies and browser storage" },
  { id: "security",    label: "Security",              title: "Security" },
  { id: "retention",   label: "Data retention",        title: "How long we keep your data" },
  { id: "rights",      label: "Your rights",           title: "Your rights" },
  { id: "changes",     label: "Changes",               title: "Changes" },
]

export function Privacy({ onBack, muted, toggleMute }: LegalScreenProps) {
  return (
    <LegalPage
      id="privacy"
      title="Privacy Policy"
      lastUpdated={LAST_UPDATED}
      tocLabel="Sections of this policy"
      sections={SECTIONS}
      onBack={onBack}
      muted={muted}
      toggleMute={toggleMute}
      intro={
        <>
          Zeldou is an online multiplayer game built by a team of five students
          at 42 Lausanne as part of the <em className="text-gold italic">ft_transcendence</em> project.
          This page explains what data we collect, why we collect it, and what
          you can do about it.
        </>
      }
    >
      <Section id="who" index={1} title="Who is responsible">
        <P>
          The game is run by the Zeldou team (Raul, Alessio, Daniel, Isaiah
          and Dimitri). For any question about your data, contact a
          member of the Zeldou team (see the Team section of the home
          page).
        </P>
        <P>
          The game is not intended for children: you must be at least
          16 years old to create an account.
        </P>
      </Section>

      <Section id="data" index={2} title="Data we collect">
        <Sub title="When you create an account">
          <List items={[
            <>your <Strong>username</Strong>;</>,
            <>your <Strong>e-mail address</Strong>;</>,
            <>your <Strong>password</Strong>. It is never stored in plain text: we only keep a one-way hash (bcrypt), which we cannot read back.</>,
          ]} />
        </Sub>
        <Sub title="If you sign in with GitHub">
          <List items={[
            <>your <Strong>GitHub ID</Strong> and <Strong>GitHub username</Strong> (used to create your in-game name);</>,
            <>your <Strong>primary verified e-mail address</Strong> on GitHub.</>,
          ]} />
          <P>
            We only ask GitHub for read access to your profile and your
            e-mail addresses. We have no access to your repositories or
            anything else.
          </P>
        </Sub>
        <Sub title="Your profile">
          <List items={[
            <>your <Strong>avatar</Strong>: either one of the images provided by the game, or an image you upload. Uploaded images are resized and re-encoded on our server, which removes their metadata (GPS location, camera model, etc.);</>,
            <>your <Strong>bio</Strong> (20 characters max);</>,
            <>the <Strong>date your account was created</Strong>.</>,
          ]} />
        </Sub>
        <Sub title="Your relationships with other players">
          <List items={[<>your friend requests, your friends, and the players you have blocked.</>]} />
        </Sub>
        <Sub title="Your games">
          <List items={[
            <>for each run: the mode (solo or multiplayer), the result, the duration, the zones you went through, and your stats (damage dealt, enemies defeated, hearts and coins collected, deaths, score);</>,
            <>your totals: wins, losses, games played, total score and best score.</>,
          ]} />
        </Sub>
        <Sub title="Temporary security data">
          <List items={[
            <><Strong>verification and password-reset codes</Strong> sent by e-mail. They are stored hashed, expire after 15 minutes, and are erased once used;</>,
            <>your <Strong>IP address</Strong>, kept only in the server's memory (for up to one hour) to limit repeated login and sign-up attempts. It is never written to our database;</>,
            <><Strong>technical server logs</Strong> (date, IP address, page requested, errors), used only to keep the game running and fix problems. They stay on our server, are never shared, and are cleared whenever the server is rebuilt.</>,
          ]} />
        </Sub>
        <Sub title="Data we never store permanently">
          <P>
            <Strong>Chat messages</Strong> (party and global) and your{" "}
            <Strong>online / in-game status</Strong> only live in the
            server's memory. The server keeps a limited number of recent
            messages so that players who connect can see them. Nothing is
            written to the database, and everything is lost when the server
            restarts.
          </P>
        </Sub>
      </Section>

      <Section id="why" index={3} title="Why we use this data">
        <List items={[
          <>to create and secure your account: login, e-mail verification, password reset;</>,
          <>to run the game: multiplayer parties, invitations, chat, friends list;</>,
          <>to show your stats, your match history and the leaderboards;</>,
          <>to protect the service against abuse: mass login attempts, spam, cheating.</>,
        ]} />
        <P>
          We do not sell your data. There is no advertising, and we use no
          tracking or analytics tools.
        </P>
      </Section>

      <Section id="visibility" index={4} title="What other players can see">
        <List items={[
          <><Strong>Everyone, even without an account</Strong>: the top 10 leaderboard on the home page (username, avatar and score).</>,
          <><Strong>Logged-in players</Strong>: your username, avatar, bio, account creation date and your place in the leaderboards. They can also find you by searching for your username. When an account is created, its username is announced in the global feed.</>,
          <><Strong>Your friends only</Strong>: your match history and your status (online, in game, offline).</>,
          <><Strong>Players you have played with</Strong>: your username and your stats appear in their own match history.</>,
          <><Strong>Players in your party</Strong>: your party chat messages. Global chat messages are visible to every logged-in player.</>,
        ]} />
        <P>Your e-mail address is never shown to other players.</P>
      </Section>

      <Section id="third-party" index={5} title="Third-party services">
        <List items={[
          <><Strong>Mailtrap</Strong> sends our verification, login-code and password-reset e-mails. It receives your e-mail address, your username and the code being sent.</>,
          <><Strong>GitHub</Strong>, only if you choose to sign in with GitHub.</>,
          <><Strong>Google Fonts</Strong> provides the game's pixel font. Your browser downloads it from Google's servers, which therefore receive your IP address.</>,
        ]} />
        <P>
          The game itself is not hosted by a commercial provider: its
          server is <Strong>self-hosted, in Switzerland, by a member of
          the Zeldou team</Strong>. During the project's defense, it may
          instead run temporarily on a different computer (for example,
          one provided by the school).
        </P>
      </Section>

      <Section id="storage" index={6} title="Cookies and browser storage">
        <Sub title="Cookies">
          <P>
            The game uses <Strong>two cookies</Strong>, both strictly necessary
            for it to work. They are set by our own server, the page's scripts
            cannot read them, and they are only sent over HTTPS:
          </P>
          <List items={[
            <><Strong>token</Strong>: your session token, which keeps you logged in. It lasts 7 days and is deleted when you log out;</>,
            <><Strong>oauth_binding</Strong>: only set when you sign in with GitHub. It ties the sign-in to your browser, so that nobody can log you into someone else's account. It lasts at most 5 minutes and is deleted as soon as you come back from GitHub.</>,
          ]} />
          <P>
            Because they are strictly necessary, these cookies are set without
            asking for your consent. If you block them in your browser, you will
            not be able to log in. We use no advertising, analytics or
            third-party cookies.
          </P>
        </Sub>
        <Sub title="Browser storage">
          <P>The game also keeps a few items in your browser's storage:</P>
          <List items={[
            <>your <Strong>party code</Strong>, your <Strong>chosen character</Strong> and the <Strong>current game session ID</Strong>, so you can reconnect after refreshing the page;</>,
            <>your <Strong>pending party invitations</Strong>, for up to 10 minutes;</>,
            <>the <Strong>e-mail address</Strong> you typed in the login form, so that refreshing the page does not erase it. Your password is never stored;</>,
            <>your <Strong>audio settings</Strong>.</>,
          ]} />
          <P>
            Except for your chosen character and your audio settings, all of
            this is erased when you close the tab. None of it is used to track you.
          </P>
        </Sub>
      </Section>

      <Section id="security" index={7} title="Security">
        <List items={[
          <>all connections use HTTPS;</>,
          <>passwords and codes are hashed;</>,
          <>the database is not reachable from the Internet;</>,
          <>login attempts are rate-limited;</>,
          <>a session expires after 7 days, and changing your password closes all your open sessions.</>,
        ]} />
      </Section>

      <Section id="retention" index={8} title="How long we keep your data">
        <P>
          Your data is kept as long as your account exists. You can
          delete your account yourself at any time, instantly, from
          your in-game profile (see below). There is no need to
          contact us.
        </P>
        <P>
          When you do, your account, profile, friends list and
          authentication data are permanently erased. Match history
          rows are kept, but only to preserve the history of the{" "}
          <Strong>other players</Strong> you played with: your own
          identifying information is removed from them and your name
          is replaced with "Deleted player". Chat messages you already
          sent are not stored in the database: like everyone else's, they
          disappear when the server restarts.
        </P>
      </Section>

      <Section id="rights" index={9} title="Your rights">
        <P>
          Under the Swiss Federal Act on Data Protection (nFADP) and, if you
          are in the European Union, the GDPR, you can ask us to:
        </P>
        <List items={[
          <><Strong>access</Strong> the data we hold about you;</>,
          <><Strong>correct</Strong> it;</>,
          <><Strong>delete</Strong> it, together with your account;</>,
          <>send you a <Strong>copy</Strong> of it.</>,
        ]} />
        <P>
          You can change your avatar and bio, and{" "}
          <Strong>delete your account</Strong>, yourself at any time
          from your profile. For anything else, such as access, correction
          or a copy of your data, contact a member of the Zeldou team
          (see the Team section of the home page).
        </P>
      </Section>

      <Section id="changes" index={10} title="Changes">
        <P>If this policy changes, the date at the top of this page will be updated.</P>
      </Section>
    </LegalPage>
  )
}
