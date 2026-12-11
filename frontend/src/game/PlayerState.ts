/** État du joueur partagé entre les scènes ; reset() après un Game Over. */
export const PLAYER_MAX_HP = 6;   // en demi-cœurs ; ↔ serveur PLAYER_MAX_HP (sim/entities/players/player.ts)

export const playerState = {
    hp:    PLAYER_MAX_HP,
    maxHp: PLAYER_MAX_HP,
    coins: 0,
    keys:  0,

    // Clé du coffre doré de Dungeon10 prise ; remis à false à la mort et au retour au village.
    dungeon10Cleared: false,

    reset() {
        // maxHp avant hp : une barre agrandie ne survit pas à la run.
        this.maxHp = PLAYER_MAX_HP;
        this.hp    = this.maxHp;
        this.coins = 0;
        this.keys  = 0;
        this.dungeon10Cleared = false;
    },
};
