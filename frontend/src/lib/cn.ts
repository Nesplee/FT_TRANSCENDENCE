import { extendTailwindMerge } from "tailwind-merge"

export const cn = extendTailwindMerge({
  extend: {
    theme: {
      color: [
        "gold", "gold-dim", "gold-bright", "gold-text", "gold-hover", "gold-active",
        "night", "abyss", "error", "danger", "danger-bright", "danger-line", "danger-line-hover",
        "success", "warn", "mint", "online", "offline", "muted",
      ],
      font: ["pixel", "serif", "sans"],
      shadow: ["pixel-sm", "pixel", "pixel-lg", "pixel-hover-sm", "pixel-hover", "pixel-hover-lg", "panel"],
      "text-shadow": ["glow-error", "glow-gold", "glow-gold-strong"],
      animate: ["glow-pulse", "shimmer", "dot-pulse"],
    },
  },
  override: {
    conflictingClassGroups: { "font-size": [] },
  },
})
