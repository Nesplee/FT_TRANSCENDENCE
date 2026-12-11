import { RpgButton } from "../components/ui/RpgButton"
import { Modal } from "../components/ui/Modal"
import { ButtonRow } from "../components/ui/ButtonRow"

export function ConfirmModal({ title, message, confirmLabel = "Confirm", onConfirm, onClose }: {
  title: string
  message?: string
  confirmLabel?: string
  onConfirm: () => void
  onClose: () => void
}) {
  return (
    <Modal onClose={onClose} title={title}>
      {message && <p className="my-1 font-pixel text-[9px] leading-[1.8] text-gold-text">{message}</p>}
      <ButtonRow className="mt-4 justify-center gap-4">
        <RpgButton onClick={onConfirm}>{confirmLabel}</RpgButton>
        <RpgButton onClick={onClose}>Cancel</RpgButton>
      </ButtonRow>
    </Modal>
  )
}
