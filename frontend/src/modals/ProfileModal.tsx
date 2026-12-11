import { useRef, useState } from "react"
import { RpgButton } from "../components/ui/RpgButton"
import { RpgInput } from "../components/ui/RpgInput"
import { Modal } from "../components/ui/Modal"
import { Avatar } from "../components/ui/Avatar"
import { ConfirmModal } from "./ConfirmModal"
import { ButtonRow } from "../components/ui/ButtonRow"
import { FormError } from "../components/ui/FormError"
import { cn } from "../lib/cn"

const AVAILABLE_AVATARS = [
  "/avatars/avatar1.png",
  "/avatars/avatar2.png",
  "/avatars/avatar3.png",
  "/avatars/avatar4.png",
  "/avatars/avatar5.png",
  "/avatars/avatar6.jpg",
  "/avatars/avatar7.png",
  "/avatars/avatar8.png",
]

const MAX_BIO_LENGTH = 20

const MAX_UPLOAD_BYTES = 5 * 1024 * 1024
const ACCEPTED_MIME = ["image/png", "image/jpeg", "image/webp"]
const ACCEPTED_TYPES = ACCEPTED_MIME.join(",")

type ConfirmAction = "remove" | "block" | "delete-account" | null

export function ProfileModal({
  currentAvatar,
  currentBio,
  username,
  joinDate,
  readOnly = false,
  onClose,
  onAvatarChange,
  onAvatarUpload,
  onBioChange,
  onRemoveFriend,
  onBlockFriend,
  onShowHistory,
  onDeleteAccount,
}: {
  currentAvatar: string
  currentBio: string
  username?: string
  joinDate?: string
  readOnly?: boolean
  onClose: () => void
  onAvatarChange?: (url: string) => Promise<void>
  onAvatarUpload?: (file: File) => Promise<string>
  onBioChange?: (bio: string) => Promise<void>
  onRemoveFriend?: () => void
  onBlockFriend?: () => void
  onShowHistory?: () => void
  onDeleteAccount?: () => Promise<void>
}) {
  const avatar = currentAvatar
  const bio = currentBio
  const [pickerOpen, setPickerOpen] = useState(false)
  const [editingBio, setEditingBio] = useState(false)
  const [bioDraft, setBioDraft] = useState(currentBio)
  const [confirmAction, setConfirmAction] = useState<ConfirmAction>(null)
  const [uploading, setUploading] = useState(false)
  const [avatarError, setAvatarError] = useState<string | null>(null)
  const [savingBio, setSavingBio] = useState(false)
  const [bioError, setBioError] = useState<string | null>(null)
  const [deletingAccount, setDeletingAccount] = useState(false)
  const [deleteError, setDeleteError] = useState<string | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const handleSelect = async (url: string) => {
    if (!onAvatarChange || uploading) return
    setUploading(true)
    setAvatarError(null)
    try {
      await onAvatarChange(url)
      setPickerOpen(false)
    } catch (err) {
      setAvatarError(err instanceof Error ? err.message : "Could not save the avatar.")
    } finally {
      setUploading(false)
    }
  }

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ""
    if (!file || !onAvatarUpload) return

    if (!ACCEPTED_MIME.includes(file.type)) {
      setAvatarError("Only PNG, JPG or WEBP images are allowed.")
      return
    }

    if (file.size > MAX_UPLOAD_BYTES) {
      setAvatarError("Image too large (max. 5 MB).")
      return
    }

    setUploading(true)
    setAvatarError(null)
    try {
      await onAvatarUpload(file)
      setPickerOpen(false)
    } catch (err) {
      setAvatarError(err instanceof Error ? err.message : "Upload failed.")
    } finally {
      setUploading(false)
    }
  }

  const handleSaveBio = async () => {
    if (savingBio) return
    setSavingBio(true)
    setBioError(null)
    try {
      await onBioChange?.(bioDraft)
      setEditingBio(false)
    } catch (err) {
      setBioError(err instanceof Error ? err.message : "Could not save the bio.")
    } finally {
      setSavingBio(false)
    }
  }

  const handleCancelBio = () => {
    setBioError(null)
    setEditingBio(false)
  }

  const startEditBio = () => {
    setBioDraft(bio)
    setEditingBio(true)
  }

  const handleConfirm = () => {
    if (confirmAction === "remove") onRemoveFriend?.()
    if (confirmAction === "block") onBlockFriend?.()
    if (confirmAction === "delete-account") {
      setConfirmAction(null)
      handleDeleteAccount()
      return
    }
    setConfirmAction(null)
  }

  const handleDeleteAccount = async () => {
    if (deletingAccount) return
    setDeletingAccount(true)
    setDeleteError(null)
    try {
      await onDeleteAccount?.()
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : "Could not delete the account.")
      setDeletingAccount(false)
    }
  }

  return (
    <>
      <Modal onClose={onClose} title={readOnly ? username : "My Profile"} maxWidthPx={500}>
        <div className="mb-3 flex flex-col items-center gap-4">
          <Avatar src={avatar} alt="Avatar" shape="round" className="size-24 shadow-pixel" />
          {!readOnly && (
            <RpgButton onClick={() => { setPickerOpen(v => !v); setAvatarError(null) }}>
              {pickerOpen ? "Cancel" : "Change photo"}
            </RpgButton>
          )}
        </div>

        {!readOnly && pickerOpen && (
          <>
            <div className="mb-3 grid grid-cols-4 gap-2.5">
              {AVAILABLE_AVATARS.map(url => (
                <img
                  key={url}
                  src={url}
                  alt="Avatar option"
                  onClick={() => handleSelect(url)}
                  className={cn(
                    "aspect-square w-full cursor-pointer rounded-full border-2 border-gold-dim object-cover transition-[border-color,scale]",
                    url === avatar ? "border-gold-bright shadow-[0_0_10px_rgb(200_170_80/0.5)]" : "hover:scale-105 hover:border-gold",
                  )}
                />
              ))}
            </div>

            {onAvatarUpload && (
              <div className="mb-3 flex flex-col items-center gap-2 border-t border-gold-dim pt-3">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept={ACCEPTED_TYPES}
                  onChange={handleFileChange}
                  hidden
                />
                <RpgButton onClick={() => fileInputRef.current?.click()} disabled={uploading}>
                  {uploading ? "Uploading..." : "Upload my own photo"}
                </RpgButton>
                <span className="font-pixel text-[7px] tracking-[0.5px] text-gold-text/50">PNG, JPG or WEBP, max. 5 MB</span>
              </div>
            )}
            {avatarError && <FormError className="text-center">{avatarError}</FormError>}
          </>
        )}

        {!pickerOpen && (
          <>
            <div className="mb-5 flex flex-col items-center gap-2 text-center">
              {editingBio ? (
                <>
                  <RpgInput
                    type="text"
                    name="bio"
                    autoComplete="off"
                    value={bioDraft}
                    maxLength={MAX_BIO_LENGTH}
                    placeholder="Write something about yourself..."
                    onChange={e => setBioDraft(e.target.value)}
                    onKeyDown={e => e.key === "Enter" && handleSaveBio()}
                  />
                  <span className="self-end font-pixel text-[7px] text-gold-text/50">
                    {bioDraft.length}/{MAX_BIO_LENGTH}
                  </span>
                  {bioError && <FormError className="text-center">{bioError}</FormError>}
                  <ButtonRow className="w-full">
                    <RpgButton onClick={handleSaveBio} disabled={savingBio}>{savingBio ? "Saving..." : "Save"}</RpgButton>
                    <RpgButton onClick={handleCancelBio} disabled={savingBio}>Cancel</RpgButton>
                  </ButtonRow>
                </>
              ) : (
                <>
                  <p className="font-pixel text-[13px] text-gold-text italic">
                    {bio || <span className="font-pixel text-gold-text/50 italic">No bio yet.</span>}
                  </p>
                  {!readOnly && (
                    <RpgButton onClick={startEditBio}>Edit bio</RpgButton>
                  )}
                </>
              )}
            </div>

            {onShowHistory && (
              <RpgButton onClick={onShowHistory}>{readOnly ? "History" : "My history"}</RpgButton>
            )}

            {readOnly && (onRemoveFriend || onBlockFriend) && (
              <div className="mb-3 flex flex-col gap-2">
                {onRemoveFriend && (
                  <RpgButton variant="danger" onClick={() => setConfirmAction("remove")}>
                    Remove Friend
                  </RpgButton>
                )}
                {onBlockFriend && (
                  <RpgButton variant="danger" onClick={() => setConfirmAction("block")}>
                    Block
                  </RpgButton>
                )}
              </div>
            )}

            {joinDate && (
              <p className="mt-1 mb-3 text-center font-pixel text-[7px] tracking-[0.5px] text-gold-text/40">
                Member since {joinDate}
              </p>
            )}

            {!readOnly && onDeleteAccount && (
              <div className="mb-3 flex flex-col items-center gap-2 border-t border-gold-dim pt-3">
                <RpgButton
                  variant="danger"
                  onClick={() => setConfirmAction("delete-account")}
                  disabled={deletingAccount}
                >
                  {deletingAccount ? "Deleting..." : "Delete Account"}
                </RpgButton>
                {deleteError && <FormError className="text-center">{deleteError}</FormError>}
              </div>
            )}
          </>
        )}

        <RpgButton onClick={onClose}>Close</RpgButton>
      </Modal>

      {confirmAction && (
        <ConfirmModal
          title={confirmAction === "delete-account" ? "Delete your account?" : "Are you sure?"}
          message={
            confirmAction === "remove"
              ? `Remove ${username} from your friends?`
              : confirmAction === "block"
              ? `Block ${username}? They won't be able to send you friend requests anymore.`
              : "This cannot be undone. Your profile, friends and personal data will be permanently erased. Some of your past match results may remain for other players, shown anonymously as \"Deleted player\"."
          }
          confirmLabel={confirmAction === "remove" ? "Remove" : confirmAction === "block" ? "Block" : "Delete my account"}
          onConfirm={handleConfirm}
          onClose={() => setConfirmAction(null)}
        />
      )}
    </>
  )
}