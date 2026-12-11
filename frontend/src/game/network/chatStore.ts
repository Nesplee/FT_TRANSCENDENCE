import { useSyncExternalStore } from "react"
import type { Socket } from "socket.io-client"
import { socketManager } from "./SocketManager"
import { fetchFriends } from "../../lib/friends"
import type {
    ChatEntry,
    FeedHistoryPayload,
    ChatRejectedPayload,
    ChatChannel,
    ChatMessagePayload,
} from "./types"

const MAX_ENTRIES = 200

export interface ChatState {
    /** Fil affiché : les messages, sans ceux des joueurs bloqués. */
    entries: ChatEntry[]
    /** Motif ("Slow down.") */
    rejected: string | null
    /** Le champ de saisie a le focus : Phaser coupe alors son clavier. */
    typing: boolean
    /** Onglet ouvert, et canal où partent les messages envoyés. */
    channel: ChatChannel
}

class ChatStore {

    private state: ChatState = { entries: [], rejected: null, typing: false, channel: "global" }
    // Tout le fil reçu, joueurs bloqués compris : débloquer quelqu'un fait
    // réapparaître ses messages sans redemander l'historique au serveur.
    private raw: ChatEntry[] = []
    // Comptes que j'ai bloqués : leurs messages sont cachés.
    private blockedIds = new Set<number>()

    // --- Lien avec React

    private listeners = new Set<() => void>()

    // Fonctions fléchées et pas méthodes : React les appelle détachées de la boîte,
    // une méthode y perdrait son `this`.
    subscribe = (listener: () => void): (() => void) => {
        this.listeners.add(listener)
        return () => { this.listeners.delete(listener) }
    }

    //--- Retourne l'état acutel
    getSnapshot = (): ChatState => this.state

    // --- Listening.

    // Le socket écouté, et pas un simple booléen : après un logout puis un
    // relogin dans le même onglet, c'est un nouveau socket.
    private boundSocket: Socket | null = null

    bind(): void {
        const socket = socketManager.connect()
        if (this.boundSocket === socket) return
        this.boundSocket = socket

        //--- History received
        socket.on("feed_history", ({ entries }: FeedHistoryPayload) => {
            this.setRaw(entries.slice(-MAX_ENTRIES))
        })

        //--- New message; if already here ignored
        socket.on("feed_entry", (entry: ChatEntry) => {
            if (this.raw.some(e => e.id === entry.id)) return
            this.setRaw([...this.raw, entry].slice(-MAX_ENTRIES))
        })

        socket.on("chat_rejected", ({ reason }: ChatRejectedPayload) => {
            this.setState({ rejected: reason })
        })
    
        //--- Listening for the blocked list on update and on render;
        socket.on("friend_updated", () => this.refreshBlocked())
        this.refreshBlocked()
    }

    //--- Actions du panneau de ChatPannel

    // Envoie au back
    send(text: string): void {
        const clean = text.trim()
        if (!clean)
            return
        socketManager.socket.emit("chat_message", { text: clean, channel: this.state.channel } satisfies ChatMessagePayload)
    }

    setChannel(channel: ChatChannel): void {
        this.setState({ channel })
    }

    setTyping(typing: boolean): void {
        this.setState({ typing })
    }

    clearRejected(): void {
        this.setState({ rejected: null })
    }

    //Reset l'historique si une session differente se connecte.
    reset(): void {
        this.raw = []
        this.blockedIds = new Set()
        this.setState({ entries: [], rejected: null, typing: false, channel: "global" })
    }

    // --- Blocked User

    setBlocked(userIds: number[]): void {
        this.blockedIds = new Set(userIds)
        this.setState({ entries: this.visible(this.raw) })
    }

    refreshBlocked(): void {
        fetchFriends()
            .then(lists => this.setBlocked(lists.blocked.map(b => b.userId)))
            .catch(() => { /* offline keeping actual sessions */ })
    }

    //--- intern
    
    private visible(entries: ChatEntry[]): ChatEntry[] {
        if (this.blockedIds.size === 0) return entries
        return entries.filter(e => !this.blockedIds.has(e.userId))
    }

    private setRaw(entries: ChatEntry[]): void {
        this.raw = entries
        this.setState({ entries: this.visible(entries) })
    }

    /**Modifie l'état et appelle les abonné de la classe.*/
    private setState(patch: Partial<ChatState>): void {
        const keys = Object.keys(patch) as (keyof ChatState)[]
        if (keys.every(k => patch[k] === this.state[k])) return
        this.state = { ...this.state, ...patch }
        this.listeners.forEach(l => l())
    }
}

export const chatStore = new ChatStore()

/** External function used in react to apply changement on object change */
export function useChat(): ChatState {
    return useSyncExternalStore(chatStore.subscribe, chatStore.getSnapshot)
}
