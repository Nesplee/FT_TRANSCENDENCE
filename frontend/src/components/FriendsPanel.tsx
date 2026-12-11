import { useCallback, useEffect, useState, useSyncExternalStore } from "react"
import { RpgButton } from "./ui/RpgButton"
import { RpgInput } from "./ui/RpgInput"
import { FormError } from "./ui/FormError"
import { SectionTitle } from "./ui/SectionTitle"
import { StatusDot } from "./ui/StatusDot"
import { ProfileModal } from "../modals/ProfileModal"
import type { FriendEntry } from "../types"
import type { PartyInvitePayload } from "../game/network/types"
import {
  fetchFriends,
  sendFriendRequest,
  acceptFriendRequest,
  deleteFriendRelation,
  blockFriendRelation,
  unblockFriendRelation,
  type FriendLists,
} from "../lib/friends"
import { fetchUserProfile, type PublicProfile } from "../lib/profile"
import { socketManager } from "../game/network/SocketManager"
import { inviteStore } from "../lib/inviteStore"
import { chatStore } from "../game/network/chatStore"
import { MatchHistoryModal } from "../modals/MatchHistoryModal"

const EMPTY: FriendLists = { friends: [], pending: [], blocked: [] }

const TEXT_SM = "text-[max(6px,calc(var(--side)*0.0267))]"
const SECTION_TITLE = "mt-4 mb-2 text-[max(6px,calc(var(--side)*0.0333))] text-gold-text"
const ROW = `flex items-center gap-2 py-1.5 font-pixel ${TEXT_SM} tracking-[0.5px]`

export function FriendsPanel() {
  const [lists, setLists]   = useState<FriendLists>(EMPTY)
  const [username, setUsername] = useState("")
  const [error, setError]   = useState("")
  const [loading, setLoading] = useState(true)
  const [viewed, setViewed] = useState<FriendEntry | null>(null)
  const [viewedProfile, setViewedProfile] = useState<PublicProfile | null>(null)
  const invites = useSyncExternalStore(inviteStore.subscribe, inviteStore.getSnapshot)
  const [showFriendHistory, setShowFriendHistory] = useState(false)

  useEffect(() => {
    if (!viewed) return
    let cancelled = false
    fetchUserProfile(viewed.userId)
      .then(profile => { if (!cancelled) setViewedProfile(profile) })
      .catch(() => {
        if (cancelled) return
        setViewedProfile(null)
        setViewed(null)
        setError("Could not load this profile.")
      })
    return () => { cancelled = true }
  }, [viewed])
  const load = useCallback(async (silent = false) => {
    try {
      const next = await fetchFriends()
      setLists(next)
      chatStore.setBlocked(next.blocked.map(b => b.userId))
      if (!silent) setError("")
    } catch (err) {
      if (!silent) setError(err instanceof Error ? err.message : "Could not load friends.")
    } finally {
      if (!silent) setLoading(false)
    }
  }, [])

  useEffect(() => {
    let cancelled = false
    fetchFriends()
      .then(next => {
        if (cancelled) return
        setLists(next); setError("")
        chatStore.setBlocked(next.blocked.map(b => b.userId))
      })
      .catch(err => { if (!cancelled) setError(err instanceof Error ? err.message : "Could not load friends.") })
      .finally(() => { if (!cancelled) setLoading(false) })
    return () => { cancelled = true }
  }, [])

  useEffect(() => {
    const socket = socketManager.connect()
    const onFriendUpdated = () => load(true)
    socket.on("friend_updated", onFriendUpdated)
    return () => { socket.off("friend_updated", onFriendUpdated) }
  }, [load])

  const run = async (action: () => Promise<unknown>) => {
    try {
      await action()
      setError("")
      await load(true)
      return true
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong :(")
      return false
    }
  }

  const submitRequest = async () => {
    const name = username.trim()
    if (!name) return
    if (await run(() => sendFriendRequest(name))) setUsername("")
  }

  const closeAfter = async (action: () => Promise<unknown>) => {
    await run(action)
    setViewed(null)
  }

  const acceptInvite = (invite: PartyInvitePayload) => {
    socketManager.connect().emit("join_party", { code: invite.code })
    inviteStore.remove(invite.code)
  }

  const declineInvite = (invite: PartyInvitePayload) => {
    socketManager.connect().emit("decline_party_invite", {
      toUserId: invite.fromUserId,
      code:     invite.code,
    })
    inviteStore.remove(invite.code)
  }

  const received = lists.pending.filter(f => !f.isRequester)
  const sent     = lists.pending.filter(f => f.isRequester)

  return (
    <div data-tour="friends" className="col-start-1 size-full min-w-0 overflow-y-auto border-r border-gold-dim bg-[rgb(10_10_10/0.92)] p-[max(6px,calc(var(--side)*0.0667))] text-gold-text">
      <h2 className="mb-4 font-pixel text-[max(6px,calc(var(--side)*0.0333))] tracking-[2px] uppercase text-shadow-[0_0_14px_rgb(200_170_80/0.35)]">
        Send Friend Request
      </h2>

      <div className="flex gap-1.5">
        <RpgInput
          name="friend-username"
          autoComplete="off"
          value={username}
          onChange={e => setUsername(e.target.value)}
          onKeyDown={e => e.key === "Enter" && submitRequest()}
          placeholder="Username"
        />
        <button
          onClick={submitRequest}
          className="shrink-0 cursor-pointer border-2 border-gold-dim bg-night px-3 py-2 font-pixel text-[max(7px,calc(var(--side)*0.04))] leading-none text-gold-text/50 shadow-pixel-sm transition-colors hover:border-gold hover:text-gold-bright active:translate-[2px] active:shadow-none"
        >
          +
        </button>
      </div>
      {error && (
        <FormError className="mt-1.5 mb-0">{error}</FormError>
      )}

      {received.length > 0 && (
        <>
          <SectionTitle className={SECTION_TITLE}>Friend Requests</SectionTitle>
          <ul>
            {received.map(f => (
              <li key={f.id} className={ROW}>
                <span className="truncate">{f.username}</span>
                <RpgButton variant="dim" size="xs" className="ml-auto" onClick={() => run(() => acceptFriendRequest(f.id))}>
                  Accept
                </RpgButton>
                <RpgButton variant="danger" size="xs" onClick={() => run(() => deleteFriendRelation(f.id))}>
                  Decline
                </RpgButton>
              </li>
            ))}
          </ul>
        </>
      )}

      {invites.length > 0 && (
        <div className="mt-3 mb-3 flex flex-col gap-1.5">
          {invites.map(invite => (
            <div key={invite.code} className="flex flex-col items-stretch gap-2 rounded border border-[#4caf50] bg-[rgb(76_175_80/0.15)] px-2.5 py-2">
              <span className={`font-pixel ${TEXT_SM} leading-[1.6] tracking-[0.5px] whitespace-normal wrap-break-word text-gold-text`}>
                <strong>{invite.fromUsername}</strong> invited you to their party
              </span>
              <div className="flex flex-wrap justify-end gap-1.5 *:flex-auto">
                <RpgButton size="xs" onClick={() => acceptInvite(invite)}>Accept</RpgButton>
                <RpgButton variant="dim" size="xs" onClick={() => declineInvite(invite)}>Decline</RpgButton>
              </div>
            </div>
          ))}
        </div>
      )}

      <SectionTitle className={SECTION_TITLE}>Friend List</SectionTitle>
      <ul>
        {loading && <li className={`font-pixel ${TEXT_SM} text-gold-text/40`}>Loading…</li>}
        {!loading && lists.friends.length === 0 && (
          <li className={`font-pixel ${TEXT_SM} text-muted`}>No friends yet</li>
        )}
        {lists.friends.map(f => (
          <li key={f.id} className={ROW}>
            <StatusDot status={f.presenceStatus} />
            <span className="truncate">{f.username}</span>
            <RpgButton variant="dim" size="xs" className="ml-auto" onClick={() => setViewed(f)}>
              Profile
            </RpgButton>
          </li>
        ))}
      </ul>

      {sent.length > 0 && (
        <>
          <SectionTitle className={SECTION_TITLE}>Sent</SectionTitle>
          <ul>
            {sent.map(f => (
              <li key={f.id} className={ROW}>
                <span className="truncate text-gold-text/60">{f.username}</span>
                <RpgButton variant="dim" size="xs" className="ml-auto" onClick={() => run(() => deleteFriendRelation(f.id))}>
                  Cancel
                </RpgButton>
              </li>
            ))}
          </ul>
        </>
      )}

      {lists.blocked.length > 0 && (
        <>
          <SectionTitle className={SECTION_TITLE}>Blocked</SectionTitle>
          <ul>
            {lists.blocked.map(f => (
              <li key={f.id} className={ROW}>
                <span className="truncate">{f.username}</span>
                <RpgButton variant="dim" size="xs" className="ml-auto" onClick={() => run(() => unblockFriendRelation(f.id))}>
                  Unblock
                </RpgButton>
              </li>
            ))}
          </ul>
        </>
      )}

      {viewed && viewedProfile?.id === viewed.userId && !showFriendHistory && (
        <ProfileModal
          readOnly
          username={viewedProfile.username}
          currentAvatar={viewedProfile.avatar ?? "/avatars/avatar1.png"}
          currentBio={viewedProfile.bio ?? ""}
          joinDate={new Date(viewedProfile.createdAt).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" })}
          onClose={() => setViewed(null)}
          onRemoveFriend={() => closeAfter(() => deleteFriendRelation(viewed.id))}
          onBlockFriend={() => closeAfter(() => blockFriendRelation(viewed.id))}
          onShowHistory={() => setShowFriendHistory(true)}
        />
      )}

      {viewed && showFriendHistory && (
        <MatchHistoryModal
          userId={viewed.userId}
          username={viewed.username}
          onClose={() => setShowFriendHistory(false)}
        />
      )}
    </div>
  )
}
