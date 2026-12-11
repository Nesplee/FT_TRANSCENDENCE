// Fichier à part : un module de composants React ne doit exporter que des composants (hot reload).
export type Mode = "SOLO" | "MULTI"

export const MODE_SWITCH = "mb-2 grid grid-cols-2 gap-2"

export const MODES: { key: Mode; label: string }[] = [
  { key: "SOLO",  label: "Solo"  },
  { key: "MULTI", label: "Multi" },
]
