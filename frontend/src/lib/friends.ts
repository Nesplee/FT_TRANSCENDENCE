
import type { FriendEntry } from "../types"

export interface FriendLists {
    friends: FriendEntry[]
    pending: FriendEntry[]
    blocked: FriendEntry[]
}

async function call<T>(path: string, init: RequestInit = {}): Promise<T> {
    // Pas d'Authorization : le navigateur ajoute le cookie httpOnly tout seul.
    const res = await fetch(`/api/friends${path}`, {
        ...init,
        headers: {
            ...(init.body ? { "Content-Type": "application/json" } : {}),
            ...init.headers,
        },
    })

    if (!res.ok) {
        const message = await res.json()
            .then((body: { error?: string }) => body.error)
            .catch(() => undefined)
        throw new Error(message ?? "Request failed.")
    }

    // 204 sur les suppressions : pas de corps à parser.
    if (res.status === 204) return undefined as T
    const body = await res.json()
    // Refus prévu (pseudo inconnu, déjà amis...) : le serveur répond 200 avec
    // un champ `error` plutôt qu'un 4xx affiché en rouge dans la console (voir
    // friends.controller.ts). Une réponse réussie n'a jamais ce champ.
    if (body && typeof body === "object" && typeof body.error === "string")
        throw new Error(body.error)
    return body as T
}

export const fetchFriends = () =>
    call<FriendLists>("")

export const sendFriendRequest = (username: string) =>
    call<FriendEntry>("/request", { method: "POST", body: JSON.stringify({ username }) })

export const acceptFriendRequest = (relationId: number) =>
    call<FriendEntry>(`/${relationId}/accept`, { method: "POST" })

/** Sert aussi à refuser une demande reçue ou annuler une demande envoyée. */
export const deleteFriendRelation = (relationId: number) =>
    call<void>(`/${relationId}`, { method: "DELETE" })

export const blockFriendRelation = (relationId: number) =>
    call<FriendEntry>(`/${relationId}/block`, { method: "POST" })

export const unblockFriendRelation = (relationId: number) =>
    call<void>(`/${relationId}/unblock`, { method: "POST" })
