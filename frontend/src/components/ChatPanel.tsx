import { useEffect, useLayoutEffect, useRef, useState } from "react"
import { RpgButton } from "./ui/RpgButton"
import { Tabs } from "./ui/Tabs"
import { RpgInput } from "./ui/RpgInput"
import { chatStore, useChat } from "../game/network/chatStore"
import type { ChatEntry, ChatChannel } from "../game/network/types"
import { cn } from "../lib/cn"

const SMALL_TEXT = {
    game:  "text-[8px]",
    lobby: "text-[max(6px,calc(var(--side)*0.0267))]",
}

// Une entrée du fil, séparée de la suivante par un trait fin (divide-y sur la
// liste). overflow-wrap : un pseudo ou une URL sans espace ne doit pas
// élargir le panneau.
const LINE = "py-1.5 wrap-break-word"
// Ligne du haut d'une entrée : pseudo à gauche, heure à droite.
const HEAD = "flex items-baseline justify-between gap-2"

// Couleurs d'une ligne : pseudo des autres en or, le sien en menthe (comme dans le lobby),
// texte clair, heure en retrait.
const NAME_OTHER = "text-gold"
const NAME_SELF  = "text-mint"
const MESSAGE    = "text-gold-text"
const TIME       = "text-gold-text/35"

function timeLabel(ts: number): string {
    return new Date(ts).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
}

export function ChatPanel({ variant, selfUserId, hasParty }: {
    variant:     "game" | "lobby"
    selfUserId?: number
    hasParty:    boolean
}) {
    const state = useChat()
    const [draft,  setDraft]  = useState("")
    const listRef  = useRef<HTMLUListElement>(null)
    const inputRef = useRef<HTMLInputElement>(null)
    const rootRef  = useRef<HTMLDivElement>(null)

    useEffect(() => { chatStore.bind() }, [])

    useEffect(() => {
        if (!hasParty && state.channel === "party") chatStore.setChannel("global")
    }, [hasParty, state.channel])

    useEffect(() => {
        if (!state.rejected) return
        const timer = setTimeout(() => chatStore.clearRejected(), 2500)
        return () => clearTimeout(timer)
    }, [state.rejected])

    const entries = state.entries.filter(e => e.channel === state.channel)
    const lastId = entries[entries.length - 1]?.id

    useLayoutEffect(() => {
        const list = listRef.current
        if (!list) return
        list.scrollTop = list.scrollHeight
    }, [lastId, state.channel])

    useEffect(() => {
        let tabbed = false
        const onPointerDown = () => { tabbed = false }
        const onKey = (e: KeyboardEvent) => {
            if (e.key === "Tab") { tabbed = true; return }
            const tag = document.activeElement?.tagName
            const inField = tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT"
            const onControl = variant === "lobby" && tabbed && (tag === "BUTTON" || tag === "A")
            if (e.key === "Enter" && !inField && !onControl) {
                e.preventDefault()
                const modalOpen = variant === "lobby" && document.querySelector("[data-modal-overlay]") !== null
                if (!modalOpen) inputRef.current?.focus()
                return
            }
            if (e.key === "Escape" && chatStore.getSnapshot().typing) inputRef.current?.blur()
        }
        window.addEventListener("keydown", onKey)
        window.addEventListener("pointerdown", onPointerDown, true)
        return () => {
            window.removeEventListener("keydown", onKey)
            window.removeEventListener("pointerdown", onPointerDown, true)
        }
    }, [variant])

    useEffect(() => {
        if (variant !== "game") return
        const onPointerDown = (e: PointerEvent) => {
            if (rootRef.current?.contains(e.target as Node)) return
            inputRef.current?.blur()
        }
        window.addEventListener("pointerdown", onPointerDown)
        return () => window.removeEventListener("pointerdown", onPointerDown)
    }, [variant])

    const submit = (e: React.FormEvent) => {
        e.preventDefault()
        if (!draft.trim()) return
        chatStore.send(draft)
        setDraft("")
    }

    const setChannel = (c: ChatChannel) => {
        if (c === "party" && !hasParty) return
        chatStore.setChannel(c)
    }

    return (
        <div
            ref={rootRef}
            className={cn(
                "flex min-h-0 flex-col border-2 border-gold-dim bg-night font-pixel text-gold-text shadow-pixel",
                variant === "game"
                    ? "fixed top-2 right-[5px] bottom-[calc((max(0px,(100vw-133.33vh)/2)-10px)*0.75+6px)] z-998 w-[calc(max(0px,(100vw-133.33vh)/2)-10px)] pointer-coarse:top-3 pointer-coarse:right-auto pointer-coarse:bottom-auto pointer-coarse:left-1/2 pointer-coarse:h-[55dvh] pointer-coarse:w-[min(420px,60vw)] pointer-coarse:-translate-x-1/2"
                    : "size-full",
            )}
        >
            <div className="flex shrink-0 items-center justify-between gap-2 border-b-2 border-gold-dim px-2 py-1.5">
                <Tabs
                    className="flex flex-wrap gap-1"
                    size="xs"
                    tabs={[
                        { key: "global", label: "Global" },
                        { key: "party", label: "Party", disabled: !hasParty },
                    ]}
                    value={state.channel}
                    onChange={setChannel}
                />
            </div>

            <ul
                ref={listRef}
                className={cn(
                    "max-h-full min-h-0 flex-1 divide-y divide-gold-dim overflow-y-auto px-2 py-0.5 leading-[1.8]",
                    variant === "game" ? "text-[9px]" : "text-[max(6px,calc(var(--side)*0.03))]",
                )}
            >
                {entries.length === 0 && (
                    <li className="text-gold-text/40">No messages yet.</li>
                )}
                {entries.map(entry => (
                    <FeedLine key={entry.id} entry={entry} selfUserId={selfUserId} showTime={variant !== "game"} />
                ))}
            </ul>

            {state.rejected && (
                <p className={cn("shrink-0 px-2 py-0.5 text-danger", SMALL_TEXT[variant])}>{state.rejected}</p>
            )}

            <form className="flex shrink-0 items-stretch gap-1.5 border-t-2 border-gold-dim px-2 py-1.5" onSubmit={submit}>
                <RpgInput
                    ref={inputRef}
                    type="text"
                    name="chat-message"
                    value={draft}
                    onChange={e => setDraft(e.target.value)}
                    placeholder="[Enter]"
                    maxLength={200}
                    autoComplete="off"
                    onFocus={() => chatStore.setTyping(true)}
                    onBlur={() => chatStore.setTyping(false)}
                    className="min-w-0 flex-1"
                />
                <RpgButton type="submit" size="xs" disabled={!draft.trim()}>
                    Send
                </RpgButton>
            </form>
        </div>
    )
}

function FeedLine({ entry, selfUserId, showTime }: { entry: ChatEntry; selfUserId?: number; showTime: boolean }) {
    const time = showTime
        ? <span className={cn("shrink-0", TIME, SMALL_TEXT.lobby)}>{timeLabel(entry.ts)}</span>
        : null

    // Le pseudo sur sa ligne, le texte en dessous.
    const isSelf = selfUserId !== undefined && entry.userId === selfUserId
    return (
        <li className={LINE}>
            <div className={HEAD}>
                <span className={cn("min-w-0", isSelf ? NAME_SELF : NAME_OTHER)}>{entry.username}:</span>
                {time}
            </div>
            <p className={MESSAGE}>{entry.text}</p>
        </li>
    )
}