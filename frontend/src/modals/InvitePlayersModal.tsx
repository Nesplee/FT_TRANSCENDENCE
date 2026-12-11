import { useEffect, useState } from "react"
import { RpgButton } from "../components/ui/RpgButton"
import { RpgInput } from "../components/ui/RpgInput"
import { FormError } from "../components/ui/FormError"
import { Modal } from "../components/ui/Modal"
import { Tabs } from "../components/ui/Tabs"
import { StatusDot } from "../components/ui/StatusDot"
import { socketManager } from "../game/network/SocketManager"
import { fetchFriends } from "../lib/friends"
import { searchUsers } from "../lib/profile"
import type { FriendEntry } from "../types"

type Tab = "friends" | "username"

const HINT = "font-pixel text-[8px] text-gold-text/40"

export function InvitePlayersModal({
  myUsername,
  onClose,
}: {
  myUsername: string
  onClose: () => void
}) {
  const [tab, setTab] = useState<Tab>("friends")
  const [friends, setFriends] = useState<FriendEntry[]>([])
  const [loadingFriends, setLoadingFriends] = useState(true)

  const [query, setQuery] = useState("")
  const [sending, setSending] = useState(false)
  const [status, setStatus] = useState("")

  const [error, setError] = useState("")

  const socket = socketManager.connect()

  useEffect(() => {
    if (tab !== "friends")
      return
    let cancelled = false
    fetchFriends()
      .then(lists => { if (!cancelled) setFriends(lists.friends) })
      .catch(() => { if (!cancelled) setError("Failed to load friends") })
      .finally(() => { if (!cancelled) setLoadingFriends(false) })
    return () => { cancelled = true }
  }, [tab])

  // Rafraîchissement silencieux : ni écran de chargement ni message d'erreur.
  useEffect(() => {
    const onFriendUpdated = () => { fetchFriends().then(lists => setFriends(lists.friends)).catch(() => {}) }
    socket.on("friend_updated", onFriendUpdated)
    return () => { socket.off("friend_updated", onFriendUpdated) }
  }, [socket])

  useEffect(() => {
    const onInviteError = ({ message }: { message: string }) => {
      setError(message)
      setStatus("")
    }
    socket.on("invite_error", onInviteError)
    return () => { socket.off("invite_error", onInviteError) }
  }, [socket])

  const invite = (userId: number, username: string) => {
    setError("")
    setStatus(`Invitation sent to ${username}.`)
    socket.emit("invite_to_party", { toUserId: userId })
  }

  const switchTab = (next: Tab) => {
    setTab(next)
    setError("")
    setStatus("")
  }

  const sendByUsername = async () => {
    const name = query.trim()
    if (!name) return

    setSending(true)
    setStatus("")
    setError("")

    if (myUsername && name === myUsername) {
      setError("You can't invite yourself.")
      setSending(false)
      return
    }

    try {
      const data = await searchUsers(name)
      const match = data.find(u => u.username === name)

      if (!match) {
        setError("This player doesn't exist.")
        return
      }

      invite(match.id, match.username)
      setQuery("")
    } catch (err) {
      setError(err instanceof Error ? err.message : "Search failed")
    } finally {
      setSending(false)
    }
  }

  return (
    <Modal onClose={onClose} title="Invite Players" maxWidthPx={420}>
      <Tabs
        className="mb-3 flex gap-2 *:flex-1"
        tabs={[
          { key: "friends", label: "Friend List" },
          { key: "username", label: "Username" },
        ]}
        value={tab}
        onChange={switchTab}
      />

      {error && <FormError>{error}</FormError>}
      {status && <p className="font-pixel text-[8px] text-success">{status}</p>}

      {tab === "friends" ? (
        <div className="my-2.5 flex max-h-[min(280px,50vh)] flex-col gap-1.5 overflow-y-auto overscroll-contain scroll-smooth pr-1 scrollbar-gold">
          {loadingFriends && <p className={HINT}>Loading…</p>}
          {!loadingFriends && !error && friends.length === 0 && (
            <p className={HINT}>No friends yet.</p>
          )}
          {friends.map(f => (
            <div key={f.id} className="flex items-center gap-2 border-b border-gold/[0.112] px-2 py-1.5 font-pixel text-[8px] tracking-[0.5px] last:border-b-0">
              <StatusDot status={f.presenceStatus} />
              <span className="flex-1 truncate text-gold-text">{f.username}</span>
              <RpgButton
                size="xs"
                disabled={f.presenceStatus !== "online"}
                onClick={() => invite(f.userId, f.username)}
              >
                {f.presenceStatus === "playing" ? "In game" : f.presenceStatus === "offline" ? "Offline" : "Invite"}
              </RpgButton>
            </div>
          ))}
        </div>
      ) : (
        <div>
          <div className="flex items-center gap-2">
            <RpgInput
              type="text"
              name="invite-username"
              autoComplete="off"
              placeholder="Enter a username"
              className="flex-1"
              value={query}
              onChange={e => setQuery(e.target.value)}
              onKeyDown={e => e.key === "Enter" && sendByUsername()}
            />
            <RpgButton size="xs" disabled={sending || !query.trim()} onClick={sendByUsername}>
              Send
            </RpgButton>
          </div>
        </div>
      )}

      <RpgButton onClick={onClose}>Close</RpgButton>
    </Modal>
  )
}