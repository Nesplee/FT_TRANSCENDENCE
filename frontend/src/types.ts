export type SpriteKey = "finn" | "jake" | "marceline" | "mordecai" | "danny" | "luffy" | "jenny" | "chun-li" | "blossom" | "bubble" | "buttercup" | "gumball" | "tidus" | "yuna" | "robin" | "beastboy" | "raven" | "starfire" | "cyborg" | "frieren" | "jinx" | "cloud" | "tifa" | "rigby" | "darwin" | "anais" | "bob" | "gon" | "goku" | "naruto" | "yugi" | "natsu" | "mirajane" | "happy" | "juvia" | "lucy" | "gray" | "gajeel" | "erza" | "wendy" | "zoro" | "killua" | "yusuke" | "sasuke" | "vegeta"

export const SPRITE_LABELS: Record<SpriteKey, string> = {
  finn: "Finn",
  jake: "Jake",
  marceline: "Marceline",
  mordecai: "Mordecai",
  danny: "Danny",
  luffy: "Luffy",
  jenny: "Jenny",
  "chun-li": "Chun-Li",
  blossom: "Blossom",
  bubble: "Bubble",
  buttercup: "Buttercup",
  gumball: "Gumball",
  tidus: "Tidus",
  yuna: "Yuna",
  robin: "Robin",
  beastboy: "Beast Boy",
  raven: "Raven",
  starfire: "Starfire",
  cyborg: "Cyborg",
  frieren: "Frieren",
  jinx: "Jinx",
  cloud: "Cloud",
  tifa: "Tifa",
  rigby: "Rigby",
  darwin: "Darwin",
  anais: "Anais",
  bob: "Bob",
  gon: "Gon",
  goku: "Goku",
  naruto: "Naruto",
  yugi: "Yugi",
  natsu: "Natsu",
  mirajane: "Mirajane",
  happy: "Happy",
  juvia: "Juvia",
  lucy: "Lucy",
  gray: "Gray",
  gajeel: "Gajeel",
  erza: "Erza",
  wendy: "Wendy",
  zoro: "Zoro",
  killua: "Killua",
  yusuke: "Yusuke",
  sasuke: "Sasuke",
  vegeta: "Vegeta",
}

export type Character = {
  id: string
  name: string
  level: number
  sprite: string
  characterClass: "male" | "female"
}

export type FriendshipStatus = "PENDING" | "ACCEPTED"

export type PresenceStatus = "offline" | "online" | "playing"

export interface FriendEntry {
  id: number
  userId: number
  username: string
  friendStatus: FriendshipStatus
  presenceStatus: PresenceStatus
  isRequester: boolean
}