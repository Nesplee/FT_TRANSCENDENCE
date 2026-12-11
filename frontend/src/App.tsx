import { useRef, useState, useEffect, useCallback } from "react"
import { setClickMuted, getMusicVolume } from "./lib/audio"
import { Home } from "./screens/Home"
import { Login } from "./screens/Login"
import { Lobby } from "./screens/Lobby"
import { Privacy } from "./screens/Privacy"
import { Terms } from "./screens/Terms"
import { socketManager } from "./game/network/SocketManager"
import { inviteStore } from "./lib/inviteStore"
import { chatStore } from "./game/network/chatStore"
import { ModalEscapeContext } from "./components/ui/ModalEscapeContext"
import { SessionReplaced } from "./components/SessionReplaced"
import { newId } from "./lib/id"
import { PARTY_CODE_KEY, GAME_SESSION_KEY, RETURN_TO_LOBBY_KEY } from "./lib/storageKeys"
import { requestMe, logout, type Me } from "./lib/me"

type Screen = "home" | "login" | "party" | "privacy" | "terms"

const PRIVACY_HASH = "#privacy"
const TERMS_HASH = "#terms"

const SCREEN_KEY = "screen"

export default function App() {
  const [muted, setMuted] = useState(true)
  const [replaced, setReplaced] = useState(false)
  const [screen, setScreen] = useState<Screen>(() => {
    const wantsLobby = sessionStorage.getItem(RETURN_TO_LOBBY_KEY)
    if (wantsLobby) sessionStorage.removeItem(RETURN_TO_LOBBY_KEY)
    if (wantsLobby) return "party"
    if (window.location.hash === PRIVACY_HASH) return "privacy"
    if (window.location.hash === TERMS_HASH) return "terms"
    const saved = sessionStorage.getItem(SCREEN_KEY)
    if (saved === "party") return "party"
    if (saved === "login") return "login"
    return "home"
  })

  useEffect(() => {
    const onHashChange = () => {
      const hash = window.location.hash
      setScreen(s => {
        if (hash === PRIVACY_HASH) return "privacy"
        if (hash === TERMS_HASH) return "terms"
        if (s === "privacy" || s === "terms") return "home"
        return s
      })
    }
    window.addEventListener("hashchange", onHashChange)
    return () => window.removeEventListener("hashchange", onHashChange)
  }, [])

  const leaveLegalPage = () => {
    history.replaceState(null, "", window.location.pathname + window.location.search)
    setScreen("home")
  }
  const [me, setMe] = useState<Me | null>(null)
  const audioRef = useRef<HTMLAudioElement>(null)

  useEffect(() => {
    if (audioRef.current)
      audioRef.current.volume = getMusicVolume()
  }, [])

  useEffect(() => {
    sessionStorage.removeItem(GAME_SESSION_KEY)
  }, [])

  useEffect(() => {
    sessionStorage.setItem(SCREEN_KEY, screen)
  }, [screen])

  const toggleMute = () => {
    if (!audioRef.current) return
    const next = !muted
    audioRef.current.muted = next
    if (!next) audioRef.current.play().catch(() => {})
    setClickMuted(next)
    setMuted(next)
  }

  const handleLogout = useCallback(() => {
    logout()
    sessionStorage.removeItem(PARTY_CODE_KEY)
    sessionStorage.removeItem(GAME_SESSION_KEY)
    inviteStore.clear()
    chatStore.reset()
    setMe(null)
    setScreen(s => (s === "party" ? "home" : s))
  }, [])

  const loadMe = useCallback(() => {
    requestMe()
      .then(res => {
        if (res.status === 401 || res.status === 404) handleLogout()
        else if (res.ok) res.json().then(setMe)
      })
      .catch(() => {})
  }, [handleLogout])

  useEffect(() => { loadMe() }, [loadMe])

  const handleLogin = () => {
    loadMe()
    setScreen("party")
  }

  const myId = me?.id ?? null

  useEffect(() => {
    if (myId === null) {
      socketManager.disconnect()
      return
    }
    const socket = socketManager.connect()
    inviteStore.bind(myId)
    socket.on("session_revoked", handleLogout)
    const onReplaced = () => setReplaced(true)
    socket.on("session_replaced", onReplaced)
    return () => {
      socket.off("session_revoked", handleLogout)
      socket.off("session_replaced", onReplaced)
    }
  }, [myId, handleLogout])

  const handleUserUpdate = useCallback((patch: Partial<Me>) => {
    setMe(m => m && { ...m, ...patch })
  }, [])

  const handleGameStart = useCallback(() => {
    sessionStorage.setItem(GAME_SESSION_KEY, newId())
    window.location.href = "/game.html"
  }, [])

  return (
    <ModalEscapeContext value={true}>
      <audio ref={audioRef} src="/music.m4a" autoPlay loop muted />
      {replaced && <SessionReplaced />}

      <video className="fixed inset-0 z-0 h-[100cqh] w-[100cqw] object-cover" autoPlay muted loop playsInline>
        <source src="/background.mp4" type="video/mp4" />
      </video>

      {screen === "home" && (
        <Home
          me={me}
          onPlay={() => setScreen(me ? "party" : "login")}
          onLogin={() => setScreen("login")}
          onLogout={handleLogout}
          muted={muted}
          toggleMute={toggleMute}
        />
      )}

      {screen === "privacy" && (
        <Privacy
          onBack={leaveLegalPage}
          muted={muted}
          toggleMute={toggleMute}
        />
      )}

      {screen === "terms" && (
        <Terms
          onBack={leaveLegalPage}
          muted={muted}
          toggleMute={toggleMute}
        />
      )}

      {screen === "login" && (
        <Login
          onLogin={handleLogin}
          onBack={() => setScreen("home")}
          audioRef={audioRef}
          muted={muted}
          toggleMute={toggleMute}
        />
      )}

      {screen === "party" && me && (
        <Lobby
          user={me}
          onHome={() => setScreen("home")}
          onLogout={handleLogout}
          onGameStart={handleGameStart}
          onUserUpdate={handleUserUpdate}
          audioRef={audioRef}
          muted={muted}
          toggleMute={toggleMute}
        />
      )}
    </ModalEscapeContext>
  )
}
