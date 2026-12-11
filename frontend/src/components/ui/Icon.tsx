import type { ComponentProps } from "react"
import volumeUp from "./assets/volumes/up.png"
import volumeDown from "./assets/volumes/down.png"
import map from "../home/assets/icons/map.png"
import coop from "../home/assets/icons/coop.png"
import loot from "../home/assets/icons/loot.png"

const ICONS = {
  "volume-up": volumeUp,
  "volume-down": volumeDown,
  map,
  coop,
  loot,
  crown: "/crown.png",
}

export type IconName = keyof typeof ICONS

export function Icon({ name, alt, ...props }: Omit<ComponentProps<"img">, "src"> & { name: IconName; alt: string }) {
  return <img src={ICONS[name]} alt={alt} {...props} />
}
