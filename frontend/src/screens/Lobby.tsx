import { useCallback, useEffect, useState, useRef } from "react"
import { ProfileButton } from "../components/ProfileButton"
import { ProfileModal } from "../modals/ProfileModal"
import { RpgButton } from "../components/ui/RpgButton"
import { MuteButton } from "../components/ui/MuteButton"
import { Avatar } from "../components/ui/Avatar"
import { Icon } from "../components/ui/Icon"
import { OptionsModal } from "../modals/OptionsModal"
import { SpriteSelectModal } from "../modals/SpriteSelectModal"
import { FriendsPanel } from "../components/FriendsPanel"
import { LeaderboardModal } from "../modals/LeaderboardModal"
import { InvitePlayersModal } from "../modals/InvitePlayersModal"
import { chatStore } from "../game/network/chatStore"
import { socketManager } from "../game/network/SocketManager"
import { PARTY_CODE_KEY, PARTY_CLOSED_REASON_KEY, SELECTED_SPRITE_KEY } from "../lib/storageKeys"
import { requestMe, markTutorialDone, saveAvatar, uploadAvatar, saveBio, deleteAccount, type Me } from "../lib/me"
import { SPRITE_LABELS, type SpriteKey } from "../types"
import { ChatPanel } from "../components/ChatPanel"
import { LobbyTutorial } from "../components/LobbyTutorial"
import { CharacterPortrait } from "../components/CharacterPortrait"
import { RotateHint } from "../components/RotateHint"
import { useNoZoom } from "../lib/useNoZoom"
import { MatchHistoryModal } from "../modals/MatchHistoryModal"
import { cn } from "../lib/cn"
import type { PartyInviteDeclinedPayload } from "../lib/inviteStore"
import type { LobbySnapshot, GameStartPayload, PartyErrorPayload } from "../game/network/types"


const MAX_SLOTS = 4

const NOTICE_MS = 10_000

const SOCKET_RETRY_MS = 3000

const STATUS = "text-center font-pixel text-[clamp(8px,1cqmin,10px)]"
const SLOT_TEXT = "max-w-full text-center font-pixel wrap-anywhere"

export function Lobby({
  user,
  onHome,
  onLogout,
  onGameStart,
  onUserUpdate,
  audioRef,
  muted,
  toggleMute,
}: {
  user:        Me
  onHome:      () => void
  onLogout:    () => void
  onGameStart: () => void
  onUserUpdate: (patch: Partial<Me>) => void
  audioRef:    React.RefObject<HTMLAudioElement | null>
  muted:       boolean
  toggleMute:  () => void
}) {
  useNoZoom()
  const [lobby,      setLobby]      = useState<LobbySnapshot | null>(null)
  const [error,      setError]      = useState("")
  const [notice, setNotice] = useState(() => sessionStorage.getItem(PARTY_CLOSED_REASON_KEY) ?? "")
  const [inviteNotice, setInviteNotice] = useState("")
  const [connected,  setConnected]  = useState(socketManager.isConnected)
  const [showChar,   setShowChar]   = useState(false)
  const [showOptions, setShowOptions] = useState(false)
  const [showProfile, setShowProfile] = useState(false)
  const [showLeaderboard, setShowLeaderboard] = useState(false)
  const [showInvite, setShowInvite] = useState(false)
  const [showHistory, setShowHistory] = useState(false)
  const [showTutorial, setShowTutorial] = useState(!user.tutorialDone)

  const finishTutorial = useCallback(() => {
    setShowTutorial(false)
    if (user.tutorialDone) return
    markTutorialDone()
    onUserUpdate({ tutorialDone: true })
  }, [user.tutorialDone, onUserUpdate])

  // Le joueur connecté, déjà demandé à /api/auth/session par App.tsx.
  const account  = user.username ?? user.email ?? "Unknown"
  const avatarUrl = user.avatar ?? "/avatars/avatar1.png"
  const bio       = user.bio ?? ""
  const joinDate  = user.createdAt
    ? new Date(user.createdAt).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" })
    : ""

  const socket      = socketManager.connect()
  const mySocketId  = socketManager.id
  const isOwner     = lobby !== null && lobby.ownerId === mySocketId
  const me          = lobby?.players.find(p => p.socketId === mySocketId)
  const mySprite    = (me?.sprite ?? null) as SpriteKey | null
  const allReady    = lobby !== null && lobby.players.every(p => p.ready)
  const soloOnly    = lobby === null || lobby.players.length === 1

  useEffect(() => { chatStore.bind() }, [])

  // Nouvel onglet ou nouvelle party : le serveur recrée le joueur sans personnage.
  // On lui renvoie le dernier choisi, s'il existe encore.
  const needsSprite = me !== undefined && !me.sprite
  useEffect(() => {
    if (!needsSprite) return
    const saved = localStorage.getItem(SELECTED_SPRITE_KEY)
    if (saved && saved in SPRITE_LABELS) socket.emit("select_character", { sprite: saved })
  }, [needsSprite, socket])

  useEffect(() => { sessionStorage.removeItem(PARTY_CLOSED_REASON_KEY) }, [])

  useEffect(() => {
    if (!notice) return
    const timer = setTimeout(() => setNotice(""), NOTICE_MS)
    return () => clearTimeout(timer)
  }, [notice])

  useEffect(() => {
    if (!inviteNotice) return
    const timer = setTimeout(() => setInviteNotice(""), 6000)
    return () => clearTimeout(timer)
  }, [inviteNotice])

  const lobbyCodeRef = useRef<string | null>(sessionStorage.getItem(PARTY_CODE_KEY))
  useEffect(() => {
    if (!lobby) return
    lobbyCodeRef.current = lobby.code
    sessionStorage.setItem(PARTY_CODE_KEY, lobby.code)
  }, [lobby])

  const rejoiningRef = useRef(false)
  const initialCreateSentRef = useRef(false)

  useEffect(() => {
    const onConnect = () => {
      setConnected(true)
      setError("")
      if (lobbyCodeRef.current) {
        rejoiningRef.current = true
        socket.emit("join_party", { code: lobbyCodeRef.current })
      }
      else
        socket.emit("create_party")
    }
    const onConnectError   = (err: Error)                     => { setConnected(false); setError(`Connection failed: ${err.message}`) }
    const onPartyCreated   = ()                                => setError("")
    const onLobbyUpdate    = (snapshot: LobbySnapshot) => {
      rejoiningRef.current = false
      setLobby(snapshot); setError("")
    }
    const onPartyError     = ({ message }: PartyErrorPayload)  => {
      if (message === "The game has already started." && sessionStorage.getItem(PARTY_CODE_KEY)) {
        onGameStart()
        return
      }
      if (rejoiningRef.current) {
        rejoiningRef.current = false
        lobbyCodeRef.current = null
        sessionStorage.removeItem(PARTY_CODE_KEY)
        socket.emit("create_party")
        return
      }
      setError(message)
    }
    const onInviteDeclined = ({ byUsername }: PartyInviteDeclinedPayload) => {
      setInviteNotice(`${byUsername} declined your invitation.`)
    }
    const onGameStartEvent = (gsPayload: GameStartPayload) => {
      sessionStorage.setItem(PARTY_CODE_KEY, gsPayload.code)
      const mine = gsPayload.players.find(p => p.socketId === socketManager.id)?.sprite
      if (mine) localStorage.setItem(SELECTED_SPRITE_KEY, mine)
      onGameStart()
    }

    socket.on("connect",       onConnect)
    socket.on("connect_error", onConnectError)
    socket.on("party_created", onPartyCreated)
    socket.on("lobby_update",  onLobbyUpdate)
    socket.on("party_error",   onPartyError)
    socket.on("game_start",    onGameStartEvent)
    socket.on("party_invite_declined", onInviteDeclined)

    if (socket.connected && !initialCreateSentRef.current) {
      initialCreateSentRef.current = true
      onConnect()
    }

    return () => {
      socket.off("connect",       onConnect)
      socket.off("connect_error", onConnectError)
      socket.off("party_created", onPartyCreated)
      socket.off("lobby_update",  onLobbyUpdate)
      socket.off("party_error",   onPartyError)
      socket.off("game_start",    onGameStartEvent)
      socket.off("party_invite_declined", onInviteDeclined)
    }
  }, [socket, onGameStart])

  useEffect(() => {
    let cancelled = false
    let timer: ReturnType<typeof setTimeout> | undefined
    const retryLater = () => {
      timer = setTimeout(() => { if (!cancelled && !socket.connected) socket.connect() }, SOCKET_RETRY_MS)
    }
    const onRefused = () => {
      if (socket.active) return
      clearTimeout(timer)
      requestMe()
        .then(res => {
          if (cancelled) return
          if (res.status === 401 || res.status === 404) onLogout()
          else retryLater()
        })
        .catch(() => { if (!cancelled) retryLater() })
    }
    socket.on("connect_error", onRefused)
    if (!socket.connected && !socket.active) socket.connect()

    return () => {
      cancelled = true
      clearTimeout(timer)
      socket.off("connect_error", onRefused)
    }
  }, [socket, onLogout])

  const toggleReady     = () => socket.emit("player_ready", { ready: !me?.ready })
  const startGame       = () => socket.emit("start_game")
  const selectCharacter = (sprite: SpriteKey) => {
    localStorage.setItem(SELECTED_SPRITE_KEY, sprite)
    socket.emit("select_character", { sprite })
  }

  const slots = Array.from({ length: MAX_SLOTS }, (_, i) => lobby?.players[i] ?? null)

  const handleAvatarChange = async (url: string): Promise<void> => {
    await saveAvatar(url)
    onUserUpdate({ avatar: url })
    socket.emit("update_avatar", { avatar: url })
  }

  const handleAvatarUpload = async (file: File): Promise<string> => {
    const avatar = await uploadAvatar(file)
    onUserUpdate({ avatar })
    socket.emit("update_avatar", {})
    return avatar
  }

  const handleBioChange = async (newBio: string): Promise<void> => {
    await saveBio(newBio)
    onUserUpdate({ bio: newBio })
  }

  const handleDeleteAccount = async (): Promise<void> => {
    await deleteAccount()
    onLogout()
  }

  const leaveLobby = () => {
    socket.emit("leave_lobby")
    socket.emit("create_party")
  }

  const goHome = () => {
    sessionStorage.removeItem(PARTY_CODE_KEY)
    socket.emit("leave_lobby")
    onHome()
  }

  return (
    <div className="contents">
      <div className="relative grid h-[100cqh] w-[100cqw] grid-cols-[var(--side)_minmax(0,1fr)_var(--side)] grid-rows-[minmax(0,1fr)] items-stretch justify-center gap-x-[2cqw] overflow-hidden [--side:min(300px,22cqw)]">

        <div data-tour="menu" className="absolute top-[2cqh] right-[2cqw] z-20 flex items-center gap-2">
          <RpgButton variant="dim" size="xs" onClick={() => setShowLeaderboard(true)}> Leaderboard</RpgButton>
          <RpgButton variant="dim" size="xs" onClick={goHome}>Home</RpgButton>
          <RpgButton variant="dim" size="xs" onClick={() => setShowOptions(true)}>Options</RpgButton>
          <RpgButton variant="dim" size="xs" onClick={() => setShowTutorial(true)}>Help</RpgButton>
          <MuteButton muted={muted} toggleMute={toggleMute} />
        </div>

        <FriendsPanel />
        

        <div data-tour="profile" className="absolute right-[2cqw] bottom-[2cqh] z-10 flex flex-col items-end gap-[clamp(6px,1cqh,10px)]">
          <ProfileButton avatarUrl={avatarUrl} onClick={() => setShowProfile(true)} />
          <p className="text-center font-pixel text-[clamp(8px,1.1cqmin,10px)] text-gold/55">
            Connected as <span className="text-gold-bright text-shadow-glow-gold">{account}</span>
          </p>
          <RpgButton variant="dim" className="" onClick={onLogout}>Logout</RpgButton>
        </div>

        <div className="col-start-2 mx-auto flex w-full max-w-[920px] min-w-0 flex-col items-center justify-center gap-[clamp(14px,2.2cqh,28px)] py-[2cqh]">
          <h2 className="font-pixel text-[clamp(16px,2.6cqh,26px)] tracking-[3px] text-gold-bright uppercase text-shadow-[0_0_20px_rgb(200_170_80/0.5)]">Lobby</h2>

          {!connected && (
            <p className={cn(STATUS, "text-warn")}>{error || "Connecting…"}</p>
          )}

          <div data-tour="party" className="mx-auto grid w-full max-w-[1280px] grid-cols-4 gap-[clamp(10px,1.8cqw,24px)]">
            {slots.map((p, i) => (
              <div
                key={i}
                className={cn(
                  "flex aspect-5/9 min-h-0 min-w-0 flex-col items-center justify-center gap-[clamp(4px,0.8cqh,10px)] border-2 border-gold-dim bg-night p-[clamp(4px,1.2cqmin,18px)] shadow-pixel",
                  !p && "border-gold/14 shadow-none",
                  p?.socketId === mySocketId && "border-mint shadow-[2px_2px_0_rgb(0_0_0/0.9),0_0_14px_rgb(127_216_196/0.3)]",
                )}
              >
                {p ? (
                  <>
                    <div className="flex w-full flex-col items-center gap-[clamp(4px,0.8cqh,10px)]">
                      {p.avatar && (
                        <div className="relative aspect-square w-[min(45%,clamp(36px,7cqh,64px))]">
                          <Avatar src={p.avatar} alt={p.username} pixelated className={cn("size-full", p.socketId === mySocketId && "border-mint")} />
                          {p.socketId === lobby?.ownerId && (
                            <Icon name="crown" alt="Host" className="pointer-events-none absolute -top-[15%] left-1/2 h-auto w-2/5 -translate-x-1/2 -rotate-37 drop-shadow-[0_2px_2px_rgb(0_0_0/0.5)]" />
                          )}
                        </div>
                      )}
                      <span className={cn(SLOT_TEXT, "text-[max(6px,min(clamp(7px,0.9cqmin,9px),1.1cqw))] tracking-[1px] text-gold-text uppercase")}>
                        {p.sprite ? SPRITE_LABELS[p.sprite as SpriteKey] : "\u00a0"}
                      </span>
                      <span className={cn(SLOT_TEXT, "text-[max(6px,min(clamp(9px,0.9cqmin,12px),1.3cqw))] text-gold-bright text-shadow-glow-gold")}>
                        {p.username}{p.socketId === mySocketId ? " (You)" : ""}
                      </span>
                      {!soloOnly && (
                        <span className={cn(SLOT_TEXT, "text-[clamp(6px,0.8cqmin,8px)] tracking-[1px] uppercase", p.ready ? "text-success" : "text-danger")}>
                          {p.ready ? "Ready" : "Not Ready"}
                        </span>
                      )}
                    </div>
                    <div className="flex h-[min(35%,clamp(40px,13cqh,150px))] min-h-0 w-full items-end justify-center">
                      {p.sprite && <CharacterPortrait sprite={p.sprite as SpriteKey} />}
                    </div>
                  </>
                ) : (
                  <span className="font-pixel text-[8px] text-gold-text/30"></span>
                )}
              </div>
            ))}
          </div>

          {!soloOnly && (
            <div>
              <RpgButton type="button" variant="dim" onClick={leaveLobby}>Leave Party</RpgButton>
            </div>
          )

          }
          {notice && <p className={cn(STATUS, "text-warn")}>{notice}</p>}
          {inviteNotice && <p className={cn(STATUS, "text-warn")}>{inviteNotice}</p>}
          {connected && error && <p className={cn(STATUS, "text-danger text-shadow-glow-error")}>{error}</p>}

          <div data-tour="party" className="flex w-full flex-wrap items-center justify-center gap-[clamp(8px,1.4cqw,14px)] *:w-auto! *:flex-none">
            <RpgButton onClick={() => setShowChar(true)} disabled={!lobby}>
              {mySprite ? `Character : ${SPRITE_LABELS[mySprite]}` : "Choose a Character"}
            </RpgButton>

            <RpgButton onClick={() => setShowInvite(true)} disabled={!lobby}>Invite Players</RpgButton>

            {!soloOnly && (
              <RpgButton onClick={toggleReady} disabled={!mySprite}>
                {me?.ready ? "Cancel" : "Ready"}
              </RpgButton>
            )}
            {isOwner && (
              <RpgButton onClick={startGame} disabled={soloOnly ? !mySprite : !allReady}>
                {soloOnly ? "Play" : "Start the game"}
              </RpgButton>
            )}
          </div>
        </div>

        <div data-tour="chat" className="z-8 col-start-3 mt-[18cqh] mb-[max(20cqh,92px)] min-h-0 min-w-0">
          <ChatPanel variant="lobby" selfUserId={user.id} hasParty={true} />
        </div>
      </div> 

      <div className="hidden pointer-coarse:block">
        <RotateHint />
      </div>

      {showOptions && (
        <OptionsModal onClose={() => setShowOptions(false)} audioRef={audioRef} />
      )}

      {showProfile && (
        <ProfileModal
          currentAvatar={avatarUrl}
          currentBio={bio}
          joinDate={joinDate}
          onClose={() => setShowProfile(false)}
          onAvatarChange={handleAvatarChange}
          onAvatarUpload={handleAvatarUpload}
          onBioChange={handleBioChange}
          onDeleteAccount={handleDeleteAccount}
          onShowHistory={() => { setShowProfile(false); setShowHistory(true) }}
        />
      )}

      {showHistory && (
        <MatchHistoryModal onClose={() => { setShowHistory(false); setShowProfile(true) }} />
      )}

      {showChar && lobby && (
        <SpriteSelectModal
          value={mySprite}
          onChange={selectCharacter}
          onClose={() => setShowChar(false)}
        />
      )}

      {showLeaderboard && (
        <LeaderboardModal
          onClose={() => setShowLeaderboard(false)}
        />
      )}

      {showInvite && (
        <InvitePlayersModal
          myUsername={user.username}
          onClose={() => setShowInvite(false)}
        />
      )}

      {showTutorial && <LobbyTutorial onFinish={finishTutorial} />}
    </div>
  )
}