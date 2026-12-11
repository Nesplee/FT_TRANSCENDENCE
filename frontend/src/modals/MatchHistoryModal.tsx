import { useState } from "react"
import { RpgButton } from "../components/ui/RpgButton"
import { Modal } from "../components/ui/Modal"
import { Tabs } from "../components/ui/Tabs"
import { HistoryPanel } from "./LeaderboardModal"
import { MODES, MODE_SWITCH, type Mode } from "./statsModes"

/** Historique personnel des parties, par mode, sans classement ni leaderboard. */
export function MatchHistoryModal({ userId, username, onClose }: { userId?: number; username?: string; onClose: () => void }) {
  const [mode, setMode] = useState<Mode>("SOLO")

  return (
    <Modal onClose={onClose} title={username ? `${username}'s history` : "My history"} maxWidthPx={560}>
      <Tabs className={MODE_SWITCH} tabs={MODES} value={mode} onChange={setMode} inactiveVariant="default" />

      <HistoryPanel key={`history-${mode}`} mode={mode} userId={userId} />

      <RpgButton onClick={onClose}>Close</RpgButton>
    </Modal>
  )
}