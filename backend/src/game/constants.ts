//--- Chat

export const CHAT_MAX_LEN   = 200	// Len max
export const FEED_MAX       = 60	// Max Entries
export const CHAT_BURST     = 5		// Anti-Spam
export const CHAT_WINDOW_MS = 4_000 // Window anti spam

//--- Game

export const LEAVE_DELAY_MS = 8_000
export const LOBBY_LEAVE_DELAY_MS = 3_000
export const NON_STAT_ZONES = new Set(['MainScene', 'HouseScene'])
export const DROP_RATES = { heart: 0.30, coin: 0.35 }   // 35 % rien
export const REJOIN_GRACE_MS = 15_000
export const RESPAWN_DELAY_MS = 30_000	// client RESPAWN_DELAY_MS (scenes/BaseScene.ts)

//--- Anti-triche

export const SCORE_CAP_MULT  = 1.25
export const BOX_LEASE_MS = 300

//--- Sécurité

export const SOCKET_EVENTS_PER_SEC = 1500
export const MAX_RELAY_JSON = 512
export const MAX_TRACKED_OBJECTS = 500
