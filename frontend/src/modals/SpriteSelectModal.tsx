import { RpgButton } from "../components/ui/RpgButton"
import { Modal } from "../components/ui/Modal"
import { CharacterPortrait } from "../components/CharacterPortrait"
import { SPRITE_LABELS, type SpriteKey } from "../types"

export function SpriteSelectModal({ value, onChange, onClose }: {
  value: SpriteKey | null
  onChange: (sprite: SpriteKey) => void
  onClose: () => void
}) {
  return (
    <Modal onClose={onClose} title="Choose a character" maxWidthPx={520}>
      <div className="grid max-h-[45cqh] grid-cols-3 gap-2 overflow-y-auto pr-1">
        {(Object.keys(SPRITE_LABELS) as SpriteKey[]).map(key => (
          <RpgButton
            key={key}
            type="button"
            size="xs"
            variant={value === key ? "active" : "default"}
            className="flex w-full flex-col items-center gap-1"
            onClick={() => onChange(key)}
          >
            {/* Le personnage tel qu'il apparaîtra en jeu. */}
            <span className="h-[clamp(36px,7cqmin,56px)] w-full">
              <CharacterPortrait sprite={key} />
            </span>
            {SPRITE_LABELS[key]}
          </RpgButton>
        ))}
      </div>
      <div className="mt-4 flex justify-center">
        <RpgButton onClick={onClose}>Confirm</RpgButton>
      </div>
    </Modal>
  )
}
