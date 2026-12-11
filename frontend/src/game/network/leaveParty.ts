/**
 * leaveParty.ts : la seule sortie de la page de jeu vers le menu (Échap, écran de fin, reconnexion abandonnée).
 * Toutes passent par ici pour prévenir le serveur ('leave_party') au lieu d'attendre son pingTimeout.
 */

import { socketManager } from "./SocketManager"
import { PARTY_CODE_KEY, GAME_SESSION_KEY, RETURN_TO_LOBBY_KEY, PARTY_CLOSED_REASON_KEY } from "../../lib/storageKeys"

let navigated = false

/**
 * Popup du navigateur avant de quitter (F5, onglet fermé, bouton précédent) : seul moyen de couvrir ces sorties.
 * Activé par game-main.tsx après les gardes d'auth (pas à l'import), retiré avant nos propres sorties.
 */
function confirmLeaveGame(e: BeforeUnloadEvent): void {
    e.preventDefault()
    e.returnValue = ""
}

/** À appeler une fois la partie réellement en cours (gardes d'auth/session de game-main.tsx passées). */
export function enableLeaveWarning(): void {
    window.addEventListener("beforeunload", confirmLeaveGame)
}

/** À appeler avant toute navigation volontaire hors de game.html qui ne passe pas par returnToLobby(). */
export function disableLeaveWarning(): void {
    window.removeEventListener("beforeunload", confirmLeaveGame)
}

/**
 * Retour au menu sans rien annoncer au serveur (party déjà dissoute, ou reconnexion abandonnée).
 * `message` est affiché par Lobby au rechargement. disconnect() explicite : sinon le serveur
 * n'apprend la coupure qu'après le pingTimeout (~20 s) et le fantôme reste chez les autres.
 */
export function returnToLobby(message?: string): void {
    if (navigated) return
    navigated = true
    disableLeaveWarning()

    sessionStorage.removeItem(PARTY_CODE_KEY)
    // Sans ça, précédent/suivant rouvrirait la partie quittée (garde de session dans game-main.tsx).
    sessionStorage.removeItem(GAME_SESSION_KEY)
    sessionStorage.setItem(RETURN_TO_LOBBY_KEY, "1")
    if (message) sessionStorage.setItem(PARTY_CLOSED_REASON_KEY, message)
    else         sessionStorage.removeItem(PARTY_CLOSED_REASON_KEY)

    socketManager.disconnect()
    window.location.href = "/"
}

/**
 * Départ VOLONTAIRE : 'leave_party' dit au serveur que ce n'est pas une coupure (pas de sursis de 15 s).
 * On attend sa réponse avant de quitter la page (sinon l'emit peut se perdre), 400 ms max.
 */
export function leaveParty(): void {
    if (navigated) return

    // Partie solo : aucune party à prévenir, on sort tout de suite.
    if (!sessionStorage.getItem(PARTY_CODE_KEY)) {
        returnToLobby()
        return
    }

    socketManager.connect().emit("leave_party", () => returnToLobby())
    setTimeout(() => returnToLobby(), 400)
}
