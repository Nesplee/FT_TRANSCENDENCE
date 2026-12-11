// Page de jeu (game.html), séparée du menu et rechargée de zéro à chaque F5 :
// tout ce fichier doit pouvoir se réexécuter et se reconnecter à la party.

import Phaser      from 'phaser'
import { createRoot } from 'react-dom/client'
import { gameConfig, SCENES, SCENES_BY_KEY } from './game/config'
import { BaseScene } from './game/scenes/BaseScene'
import { MinimapCanvas } from './components/MinimapCanvas'
import { LeaderboardModal } from './modals/LeaderboardModal'
import { ChatPanel } from './components/ChatPanel'
import { GameSidePanel } from './components/GameSidePanel'
import { ConfirmModal } from './modals/ConfirmModal'
import { Modal } from './components/ui/Modal'
import { RpgButton } from './components/ui/RpgButton'
import { SessionReplaced } from './components/SessionReplaced'
import { TouchControls } from './components/TouchControls'
import { chatStore } from './game/network/chatStore'
import { leaveParty, returnToLobby, enableLeaveWarning, disableLeaveWarning } from './game/network/leaveParty'
import { socketManager } from './game/network/SocketManager'
import { playerState } from './game/PlayerState'
import { characterOrDefault } from './game/characters/characters'
import { PARTY_CODE_KEY, GAME_SESSION_KEY, SELECTED_SPRITE_KEY } from './lib/storageKeys'
import { fetchMe } from './lib/me'
import type { SpriteKey } from './types'
import type { PartyPlayer, PlayersUpdatedPayload, PlayerLeftPayload, KeyStatePayload, SceneReadyProgressPayload } from './game/network/types'

// !1. Check au chargement si on a bien un token avec les
// !   differente action possible

//** Auth guard. location.replace() n'arrête pas le script :
//** location.replace() n'arrête pas le script :
//*  `redirecting` empêche la suite du fichier de tourner.*/
let redirecting = false

if (!sessionStorage.getItem(GAME_SESSION_KEY)) {
  window.location.replace('/')
  redirecting = true
}

//** Avertissement avant de quitter.*/
if (!redirecting) {
  enableLeaveWarning()
}

//!2. Lecture du personnage choisi (une valeur inconnue ou périmée devient DEFAULT_CHARACTER, voir characters.ts)
const sprite = characterOrDefault(localStorage.getItem(SELECTED_SPRITE_KEY)) as SpriteKey

const partyCode = sessionStorage.getItem(PARTY_CODE_KEY)

let gameInstance: Phaser.Game | undefined

//!3. Lancement de Phaser

type PartyStart = { players: PartyPlayer[]; selfSocketId: string; currentZone?: string }

//** Phaser lance la PREMIÈRE scène de la liste : après un F5, c'est la salle où se trouve la party.*/
function scenesStartingAt(zone?: string) {
  const first = zone ? SCENES_BY_KEY[zone] : undefined
  if (!first)
    return SCENES
  return [first, ...SCENES.filter(s => s !== first)]
}

//** Skin du joueur : celui enregistré par le serveur, sinon celui choisi au menu (localStorage).*/
function ownSkin(party: PartyStart): string {
  const me = party.players.find(p => p.socketId === party.selfSocketId)
  return me?.sprite || sprite
}

//** Crée le jeu Phaser et lui passe la party : les scènes la lisent dans game.registry.*/
function startPhaser(party: PartyStart): Phaser.Game {
  const game = new Phaser.Game({ ...gameConfig, scene: scenesStartingAt(party.currentZone) })
  game.registry.set('sprite', ownSkin(party))
  game.registry.set('multiplayer', party)
  return game
}

//** Sert pour phaser à savoir si il faut defocus le keyboard du jeu pour le chat.
//*  Même si une touche reste enfoncée, elle est relâchée (reset).*/
function setPhaserKeyboard(game: Phaser.Game, enabled: boolean): void {

  const manager = (game.input as unknown as { keyboard?: { enabled: boolean } }).keyboard
  if (manager)
    manager.enabled = enabled

  game.scene.getScenes(true).forEach(scene => {
    const kb = scene.input?.keyboard
    if (!kb)
      return
    if (!enabled)
      kb.resetKeys()
    kb.enabled = enabled
  })
}

//!4. Écran d'attente (connexion, puis attente de toute la party)

//** Écran d'attente au lancement multijoueur*/
function showConnectOverlay(title: string): void {
  const el = document.getElementById('connect-overlay')
  if (!el) return
  const t = document.getElementById('connect-overlay-title')
  if (t) t.textContent = title
  el.hidden = false
}

//** Nombre de joueur prêts*/
function updateConnectOverlay(ready: number, total: number): void {
  const p = document.getElementById('connect-overlay-progress')
  if (p) p.textContent = `${ready} / ${total}`
}

function hideConnectOverlay(): void {
  const el = document.getElementById('connect-overlay')
  if (el) el.hidden = true
}

//!5. Interface autour du jeu : classement (L), commandes tactiles, quitter (Échap)

//**Key 'L' pour afficher le classement */
const ladderEl = document.getElementById('ladder-root')
const ladderRoot = ladderEl ? createRoot(ladderEl) : null
let ladderOpen = false

function renderLadder(): void {
  if (!ladderRoot) return
  if (!ladderOpen) {
    ladderRoot.render(null)
    return
  }
  ladderRoot.render(
    <LeaderboardModal onClose={closeLadder} />,
  )
}

function closeLadder(): void {
  ladderOpen = false
  renderLadder()
}

// Commandes tactiles (téléphone, tablette)
const touchEl = document.getElementById('touch-root')
if (touchEl && !redirecting) createRoot(touchEl).render(<TouchControls />)

//** Quitter la partie.*/
const dialogEl   = document.getElementById('dialog-root')
const dialogRoot = dialogEl ? createRoot(dialogEl) : null
let leaveAsked = false
let menuOpen = false
let isHost = false

function activeScene(): BaseScene | undefined {
  return gameInstance?.scene.getScenes(true).find((s): s is BaseScene => s instanceof BaseScene)
}

function closeMenu(): void {
  menuOpen = false
  renderLeaveDialog()
}

function openTutorial(): void {
  closeMenu()
  activeScene()?.showTutorial()
}

function askLeave(): void {
  menuOpen = false
  leaveAsked = true
  renderLeaveDialog()
}

function renderLeaveDialog(): void {
  if (!dialogRoot) return
  if (leaveAsked) {
    dialogRoot.render(
      <ConfirmModal
        title="Leave the game?"
        message={isHost
          ? "You are the host: leaving ends the run for everyone in the party. As the host, it will be considered as a defeat for you and others who died at least once."
          : "Your teammates will keep playing without you. If you died at least once, it will be considered as a defeat."}
        confirmLabel="Leave"
        onConfirm={() => { leaveAsked = false; renderLeaveDialog(); leaveParty() }}
        onClose={() => { leaveAsked = false; renderLeaveDialog() }}
      />,
    )
    return
  }
  if (menuOpen) {
    const multiplayer = !!gameInstance?.registry.get('multiplayer')
    dialogRoot.render(
      <Modal onClose={closeMenu} title="Menu" maxWidthPx={320}>
        <div className="mt-2 flex flex-col gap-3">
          <RpgButton onClick={openTutorial}>Tutorial</RpgButton>
          {multiplayer && <RpgButton variant="danger" onClick={askLeave}>Leave game</RpgButton>}
          <RpgButton onClick={closeMenu}>Resume</RpgButton>
        </div>
      </Modal>,
    )
    return
  }
  dialogRoot.render(null)
}

//**Écoute globale sur window : L et Échap doivent
//* marcher dans toutes les scènes. */
window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && ladderOpen) {
    closeLadder()
    return
  }

  if (e.key.toLowerCase() === 'l') {
    const tag = document.activeElement?.tagName
    if (tag === 'SELECT' || tag === 'INPUT' || tag === 'TEXTAREA')
      return
    ladderOpen = !ladderOpen
    renderLadder()
    return
  }

  if (e.key !== 'Escape')
    return

  if (chatStore.getSnapshot().typing)
    return

  const scene = activeScene()
  if (scene?.isTutorialOpen()) {
    scene.closeTutorial()
    return
  }

  if (leaveAsked) {
    leaveAsked = false
    renderLeaveDialog()
    return
  }

  menuOpen = !menuOpen
  renderLeaveDialog()
})

//!6. Reconnexion multijoueur

//** Reconnexion multijoueur.*/
if (partyCode) {

  // Texte de l'écran d'attente pendant la reconnexion.
  showConnectOverlay('CONNECTING PLAYERS')

  const socket = socketManager.connect()

  // temps d'attente avant d'abandonner la reconnexion
  const REJOIN_TIMEOUT_MS = 8_000

  // Passe à true dès la première réponse 'game_rejoined', le garde-fou
  // ci-dessous s'en sert pour savoir s'il doit abandonner ou non.
  // Remis à false à chaque coupure, pour réarmer ce garde-fou.
  let rejoined = false
  let giveUpTimer: ReturnType<typeof setTimeout> | undefined

  // bind() ici, avant React : 'feed_history' arrive juste après 'game_rejoined'.
  chatStore.bind()

  // Posés avant 'game_rejoined' : la party peut être fermée, ou la session
  // révoquée, pendant le chargement de la page.

  // si Bob recoit party closed, il doit ecouter papa et retourner au lobby.
  // backend/src/game/handlers/connection.ts:157
  socket.on('party_closed', () => {
    returnToLobby('The host left, the party was closed.')
  })

  socket.on('session_revoked', () => {
    disableLeaveWarning()
    sessionStorage.removeItem(PARTY_CODE_KEY)
    sessionStorage.removeItem(GAME_SESSION_KEY)
    window.location.replace('/')
  })

  // Le même compte s'est connecté dans un autre onglet (voir backend
  // index.ts) : on reste sur place avec un message. Surtout pas de retour au
  // menu : il rouvrirait un socket et couperait l'autre onglet à son tour.
  socket.on('session_replaced', () => {
    disableLeaveWarning()
    // Son propre conteneur : #dialog-root a déjà sa racine React (dialogRoot).
    const el = document.createElement('div')
    document.body.appendChild(el)
    createRoot(el).render(<SessionReplaced />)
  })

  // Sinon on rejoint
  const onConnect = () => {
    socket.emit('rejoin_game', { code: partyCode })
  }

  const armGiveUpTimer = () => {
    if (giveUpTimer)
      clearTimeout(giveUpTimer)
    giveUpTimer = setTimeout(() => {
      if (rejoined)
        return
      socket.off('connect', onConnect)
      socket.off('game_rejoined', onGameRejoined)
      returnToLobby('That party is no longer available.')
    }, REJOIN_TIMEOUT_MS)
  }

  socket.on('disconnect', () => {
    rejoined = false
    showConnectOverlay('CONNECTION LOST. RECONNECTING...')
    armGiveUpTimer()
  })

  socket.on('connect_error', () => {
    showConnectOverlay('CONNECTION LOST. RECONNECTING...')
  })

  // 'game_rejoined' revient à chaque reconnexion : Phaser ne démarre qu'une fois.
  let phaserStarted = false

  const onGameRejoined = (data: {
    players: PartyPlayer[]; selfSocketId: string; roster?: PartyPlayer[];
    isHost?: boolean; currentZone?: string;
    gameOver?: boolean; dead?: boolean; respawnInMs?: number
  }) => {
    rejoined = true
    if (giveUpTimer) {
      clearTimeout(giveUpTimer)
      giveUpTimer = undefined
    }

    // Relu à chaque reconnexion : si l'hôte part cela dissout la party.
    isHost = data.isHost === true
    // Lu par l'écran de défaite (BaseScene.showGameOverScreen) pour prévenir l'hôte.
    gameInstance?.registry.set('isHost', isHost)

    // Reconnexion : le jeu tourne déjà, mais le serveur vient de nous
    // attribuer un NOUVEAU socketId et de nous remettre dans la room.
    if (phaserStarted) {
      hideConnectOverlay()
      gameInstance?.registry.set('multiplayer', {
        players:      data.players,
        selfSocketId: data.selfSocketId,
        roster:       data.roster,
      })
      return
    }
    phaserStarted = true

    const { roster } = data
    const game = startPhaser(data)
    gameInstance = game
    game.registry.set('isHost', isHost)

    // Minimap (composant React), dessinée par-dessus le jeu.
    const minimapEl = document.getElementById('minimap-root')
    if (minimapEl) createRoot(minimapEl).render(<MinimapCanvas />)

    // Jeu figé derrière l'écran d'attente tant que toute la party n'est pas prête.
    const ALL_READY_TIMEOUT_MS = 12_000
    game.pause()
    setPhaserKeyboard(game, false)

    let allPlayersReady = false
    const onSceneReadyProgress = ({ ready, total }: SceneReadyProgressPayload) => {
      updateConnectOverlay(ready, total)
    }

    // Tout le monde est prêt : on relance le jeu et le clavier.
    const onAllPlayersReady = () => {
      if (allPlayersReady)
        return
      allPlayersReady = true
      socket.off('scene_ready_progress', onSceneReadyProgress)
      socket.off('all_players_ready',    onAllPlayersReady)
      hideConnectOverlay()
      game.resume()
      setPhaserKeyboard(game, true)
    }
    socket.on('scene_ready_progress', onSceneReadyProgress)
    socket.on('all_players_ready',    onAllPlayersReady)
    socket.emit('scene_ready')

    // Repli : un coéquipier qui ne charge jamais ne bloque pas les autres,
    // le jeu démarre quand même au bout de 12 s.
    setTimeout(onAllPlayersReady, ALL_READY_TIMEOUT_MS)

    // F5 pendant un Game over ou en étant mort : la scène doit réafficher cet état.
    if (data.gameOver)
      game.registry.set('rejoinGameOver', true)

    if (data.dead)
      game.registry.set('rejoinDead', data.respawnInMs ?? 0)

    // Chat seulement en multijoueur.
    const chatEl = document.getElementById('chat-root')
    // Le token est dans un cookie httpOnly, illisible ici : on demande au
    // serveur qui on est (voir App.tsx loadMe).
    if (chatEl) {
      fetchMe().then(user => {
        createRoot(chatEl).render(<ChatPanel variant="game" selfUserId={user?.id} hasParty={true}/>)
      })
    }

    // Bande gauche : liste d'amis.
    const sideEl = document.getElementById('side-root')
    if (sideEl) createRoot(sideEl).render(<GameSidePanel />)

    // Le clavier de Phaser suit le focus du champ du chat (voir setPhaserKeyboard).
    chatStore.subscribe(() => {
      setPhaserKeyboard(game, !chatStore.getSnapshot().typing)
    })

    // Écoute globale, indépendante de toute scène Phaser.
    socket.on('players_updated', ({ players }: PlayersUpdatedPayload) => {
      // Repart de l'existant au lieu d'un objet neuf (comme player_left juste en dessous).
      const current = game.registry.get('multiplayer') as Record<string, unknown> | undefined
      game.registry.set('multiplayer', { ...current, players, selfSocketId: socket.id, roster })
    })
    // L'état « à terre » vit aussi dans ce registre (PartyPlayer.down), relu par chaque nouvelle scène :
    // sans cette mise à jour, un coéquipier relevé resterait masqué dans les scènes suivantes.
    const setDownFlag = (socketId: string, down: boolean) => {
      const current = game.registry.get('multiplayer') as { players: PartyPlayer[]; selfSocketId: string } | undefined
      if (!current)
        return
      game.registry.set('multiplayer', { ...current, players: current.players.map(p => p.socketId === socketId ? { ...p, down } : p), roster })
    }
    socket.on('player_down',    ({ socketId }: { socketId: string }) => setDownFlag(socketId, true))
    socket.on('player_respawn', ({ socketId }: { socketId: string }) => setDownFlag(socketId, false))
    // Game over : le serveur remet tout le monde vivant SANS émettre de 'player_respawn'. (voir finishMatch)
    socket.on('game_over_all', () => {
      const current = game.registry.get('multiplayer') as { players: PartyPlayer[]; selfSocketId: string } | undefined
      if (!current) return
      game.registry.set('multiplayer', { ...current, players: current.players.map(p => ({ ...p, down: false })), roster })
    })
    socket.on('player_left', ({ socketId }: PlayerLeftPayload) => {
      const current = game.registry.get('multiplayer') as { players: PartyPlayer[]; selfSocketId: string } | undefined
      if (!current) return
      game.registry.set('multiplayer', { ...current, players: current.players.filter(p => p.socketId !== socketId), roster })
    })

    // Clé partagée entre tous les joueurs
    socket.on('key_state', ({ hasKey }: KeyStatePayload) => {
      playerState.keys = hasKey ? 1 : 0
      // Reste à true pour que la porte ne se referme pas au changement de scène
      if (hasKey)
        playerState.dungeon10Cleared = true
    })
  }

  //listeners
  socket.on('connect', onConnect)
  socket.on('game_rejoined', onGameRejoined)

  // Déjà connecté : 'connect' ne se redéclenchera pas, on rejoint tout de suite.
  if (socket.connected)
    onConnect()
  armGiveUpTimer()
}
// Pas de code de party : rien à rejoindre, retour au lobby.
else if (!redirecting) {
  returnToLobby()
}
