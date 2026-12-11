import { CHARACTERS } from "../game/characters/data"
import { CHAR_SCALE } from "../game/constants"
import { CHARACTER_SPRITE_URLS } from "../game/assets/players/characterSprites"
import type { SpriteKey } from "../types"
import { cn } from "../lib/cn"

// Hauteur apparente commune à tous les personnages en jeu (voir characters.ts :
// chaque `scale` ramène le dessin à CHAR_SCALE * 22 px de haut).
const BODY_H = CHAR_SCALE * 22
// Cadre commun : un peu d'air au-dessus de la tête et sur les côtés. Comme tous
// les portraits partagent ce cadre, ils ont la même taille à l'écran.
const BOX_W = BODY_H * 1.25
const BOX_H = BODY_H * 1.3

// Première image "idle" du personnage (de face, sinon de profil), pieds en bas, centrée.
// Le <svg> intérieur découpe l'image dans la bande de sprites, l'extérieur l'ajuste au parent.
export function CharacterPortrait({ sprite, className }: { sprite: SpriteKey; className?: string }) {
  const frame = frameOf(sprite)
  if (!frame) return null
  const w = frame.w * frame.scale
  const h = frame.h * frame.scale
  return (
    <svg
      viewBox={`0 0 ${BOX_W} ${BOX_H}`}
      preserveAspectRatio="xMidYMax meet"
      aria-hidden="true"
      className={cn("block size-full drop-shadow-[0_3px_0_rgb(0_0_0/0.55)]", className)}
    >
      <svg
        x={BOX_W / 2 - frame.centerX * frame.scale}
        y={BOX_H - (frame.h - frame.feetInset) * frame.scale}
        width={w}
        height={h}
        viewBox={`0 0 ${frame.w} ${frame.h}`}
      >
        <image
          href={frame.url}
          height={frame.h}
          style={{ imageRendering: frame.smooth ? "auto" : "pixelated" }}
        />
      </svg>
    </svg>
  )
}

type Frame = {
  url: string
  w: number
  h: number
  scale: number
  // Milieu du corps sur l'image (pixels de la planche), pour centrer le dessin.
  centerX: number
  feetInset: number
  smooth: boolean
}

function frameOf(sprite: SpriteKey): Frame | null {
  const config = CHARACTERS[sprite]
  if (!config) return null
  const face = config.frameSize.front ? "front" : config.frameSize.right ? "right" : null
  const size = face && config.frameSize[face]
  const url = face && CHARACTER_SPRITE_URLS[`${sprite}-idle-${face}`]
  if (!size || !url) return null
  const offset = config.bodyOffset[face === "front" ? "down" : "right"]
  // Bandes d'une seule rangée : la hauteur de la planche est celle d'une image (h).
  return {
    url,
    w: size.w,
    h: size.h,
    scale: config.scale,
    centerX: offset.x + config.bodySize.w / 2,
    feetInset: config.feetInset ?? 0,
    smooth: !!config.smooth,
  }
}
