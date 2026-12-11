import { Tour, type TourStep } from "./ui/Tour"

const STEPS: TourStep[] = [
  {
    title: "Welcome to Zeldou!",
    text: "This is your lobby. Let's take a quick tour of everything you can do here. You can skip it anytime and replay it later with the HELP button.",
  },
  {
    target: "party",
    title: "Your party",
    text: "Up to 4 players, the crown marks the host. Choose a character, invite players, then press Play. In a party, everyone presses Ready and the host starts.",
  },
  {
    target: "friends",
    title: "Friends",
    text: "Send and accept friend requests, see who is online or in game, and block players if you need to.",
  },
  {
    target: "chat",
    title: "Chat",
    text: "Talk with everyone on Global, or only with your party on Party",
  },
  {
    target: "menu",
    title: "Menu",
    text: "Check the leaderboard, go back home, change the volume in Options or mute the sound. HELP replays this tutorial.",
  },
  {
    target: "profile",
    title: "Your profile",
    text: "Click your picture to change your avatar and bio or see your match history. Log out from here too.",
  },
]

export function LobbyTutorial({ onFinish }: { onFinish: () => void }) {
  return <Tour steps={STEPS} onFinish={onFinish} />
}
