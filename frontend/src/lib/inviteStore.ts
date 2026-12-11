import type { Socket } from "socket.io-client"
import { socketManager } from "../game/network/SocketManager"
import type { PartyInvitePayload } from "../game/network/types"

export interface PartyInviteDeclinedPayload {
    byUsername: string
    code:       string
}

interface StoredInvite extends PartyInvitePayload {
    receivedAt: number
}

const NONE: StoredInvite[] = []

const STORAGE_KEY = "party-invites"

const INVITE_TTL_MS = 10 * 60_000

function isStoredInvite(value: unknown): value is StoredInvite {
    if (typeof value !== "object" || value === null) return false
    const v = value as Record<string, unknown>
    return typeof v.code === "string"
        && typeof v.fromUserId === "number"
        && typeof v.fromUsername === "string"
        && typeof v.receivedAt === "number"
}

function loadInvites(userId: number | null): StoredInvite[] {
    if (userId === null) return NONE
    try {
        const raw = sessionStorage.getItem(STORAGE_KEY)
        if (!raw) return NONE
        const saved = JSON.parse(raw) as { userId?: unknown; invites?: unknown }
        if (saved.userId !== userId || !Array.isArray(saved.invites)) return NONE
        const now = Date.now()
        const valid = saved.invites.filter(
            (i): i is StoredInvite => isStoredInvite(i) && now - i.receivedAt < INVITE_TTL_MS,
        )
        return valid.length > 0 ? valid : NONE
    } catch {
        return NONE
    }
}

function saveInvites(userId: number | null, invites: StoredInvite[]): void {
    try {
        if (userId === null || invites.length === 0) sessionStorage.removeItem(STORAGE_KEY)
        else sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ userId, invites }))
    } catch {/** */}
}

class InviteStore {
    private invites: StoredInvite[] = NONE
    private userId: number | null = null
    private listeners = new Set<() => void>()
    private boundSocket: Socket | null = null

    bind(userId: number): void {
        const socket = socketManager.connect()
        if (this.boundSocket === socket) return
        this.boundSocket = socket
        this.userId = userId
        this.set(loadInvites(this.userId))

        socket.on("party_invite", (invite: PartyInvitePayload) => {
            this.set([
                ...this.invites.filter(i => i.code !== invite.code),
                { ...invite, receivedAt: Date.now() },
            ])
        })
    }

    subscribe = (listener: () => void): (() => void) => {
        this.listeners.add(listener)
        return () => { this.listeners.delete(listener) }
    }

    getSnapshot = (): PartyInvitePayload[] => this.invites

    remove(code: string): void {
        if (!this.invites.some(i => i.code === code)) return
        this.set(this.invites.filter(i => i.code !== code))
    }

    clear(): void {
        this.set(NONE)
        this.userId = null
        saveInvites(null, NONE)
    }

    private set(next: StoredInvite[]): void {
        saveInvites(this.userId, next)
        if (next === this.invites) return
        this.invites = next
        this.listeners.forEach(l => l())
    }
}

export const inviteStore = new InviteStore()
