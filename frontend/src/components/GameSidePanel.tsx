// Bande de GAUCHE en jeu : la liste d'amis (la droite porte le chat et la minimap).
// Interroge le serveur à intervalle régulier : la présence (lib/presence.ts) n'est pas diffusée.

import { useEffect, useState } from "react"
import { SectionTitle } from "./ui/SectionTitle"
import { StatusDot } from "./ui/StatusDot"
import { fetchFriends } from "../lib/friends"
import type { FriendEntry } from "../types"

// Un ami « en jeu » est aussi connecté : seul "offline" compte comme hors ligne.
const isOnline = (f: FriendEntry) => f.presenceStatus !== "offline"

const FRIENDS_REFRESH_MS = 20_000

export function GameSidePanel() {
    return (
        <div className="fixed top-2 bottom-2 left-[5px] z-998 flex w-[calc(max(0px,(100vw-133.33vh)/2)-10px)] flex-col gap-2 pointer-coarse:top-3 pointer-coarse:bottom-auto pointer-coarse:left-1/2 pointer-coarse:h-[55dvh] pointer-coarse:w-[min(320px,50vw)] pointer-coarse:-translate-x-1/2">
            <FriendsMini />
        </div>
    )
}

// ── Liste d'amis, version compacte ───────────────────────────────────────────

// En lecture seule, contrairement au FriendsPanel du menu : on ne gère pas de
// demandes d'amis en plein donjon. Ce qui compte ici, c'est de voir qui est
// connecté.
function FriendsMini() {
    const [friends, setFriends] = useState<FriendEntry[]>([])
    const [failed, setFailed]   = useState(false)

    useEffect(() => {
        let cancelled = false
        const load = async () => {
            try {
                const lists = await fetchFriends()
                if (cancelled) return
                // Les amis en ligne d'abord : c'est la seule information
                // actionnable de ce bloc.
                setFriends([...lists.friends].sort(
                    (a, b) => Number(isOnline(b)) - Number(isOnline(a)) || a.username.localeCompare(b.username),
                ))
                setFailed(false)
            } catch {
                if (!cancelled) setFailed(true)
            }
        }
        load()
        const timer = setInterval(load, FRIENDS_REFRESH_MS)
        return () => { cancelled = true; clearInterval(timer) }
    }, [])

    return (
        <div className="flex min-h-0 flex-1 flex-col border-2 border-gold-dim bg-night font-pixel text-gold-text shadow-pixel">
            <SectionTitle className="shrink-0 border-b-2 border-gold-dim px-2 py-1.5 text-[9px] text-gold-bright">
                Friends
            </SectionTitle>
            <ul className="min-h-0 flex-1 overflow-y-auto px-2 py-1.5 text-[9px] leading-[1.7]">
                {failed && <li className="text-[8px] text-danger">Offline</li>}
                {!failed && friends.length === 0 && <li className="text-gold-text/40">No friends yet</li>}
                {friends.map(f => (
                    <li key={f.id} className="flex items-center gap-1.5">
                        <StatusDot status={isOnline(f) ? "online" : "offline"} className={isOnline(f) ? undefined : "bg-offline"} />
                        <span className={`min-w-0 flex-1 truncate ${isOnline(f) ? "" : "text-gold-text/45"}`}>{f.username}</span>
                    </li>
                ))}
            </ul>
        </div>
    )
}
