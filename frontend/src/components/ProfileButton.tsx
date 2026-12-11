import { MenuButton } from "./ui/MenuButton"

export function ProfileButton({ avatarUrl, onClick }: {
  avatarUrl: string
  onClick: () => void
}) {
  return (
    <MenuButton
      onClick={onClick}
      className="size-[clamp(24px,8cqh,56px)] shrink-0 cursor-pointer overflow-hidden rounded-full border-2 border-gold-dim bg-night p-0 shadow-pixel-sm transition-[border-color,box-shadow] hover:border-gold hover:shadow-[2px_2px_0_rgb(0_0_0/0.9),0_0_14px_rgb(200_170_80/0.25)] active:translate-[2px] active:shadow-none"
    >
      <img src={avatarUrl} alt="Profile" className="size-full object-cover" />
    </MenuButton>
  )
}
