// Singleton partagé : Phaser y écrit les positions à chaque frame, MinimapCanvas (React)
// les lit via requestAnimationFrame. Aucun lien direct entre les deux.

interface MinimapEnemy {
    x: number;
    y: number;
}

interface MinimapPlayer {
    x: number;
    y: number;
}

interface MinimapState {
    active:        boolean;
    playerX:       number;        // coordonnées monde
    playerY:       number;
    mapW:          number;        // largeur monde en pixels
    mapH:          number;        // hauteur monde en pixels
    gridCols:      number;        // nombre de colonnes de tuiles
    gridRows:      number;        // nombre de lignes de tuiles
    wallData:      boolean[];     // grille plate : true = mur
    enemies:       MinimapEnemy[];
    remotePlayers: MinimapPlayer[]; // autres joueurs de la party (multijoueur)
}

const _state: MinimapState = {
    active:        false,
    playerX:       0,
    playerY:       0,
    mapW:          800,
    mapH:          600,
    gridCols:      30,
    gridRows:      20,
    wallData:      [],
    enemies:       [],
    remotePlayers: [],
};

/** Lecture seule pour le composant React */
export function getMinimapState(): Readonly<MinimapState> {
    return _state;
}

/**
 * Appelé une fois par scène (dans create/buildWalls) pour initialiser
 */
export function minimapInit(
    mapW:     number,
    mapH:     number,
    cols:     number,
    rows:     number,
    rawTiles: number[],
): void {
    _state.mapW     = mapW;
    _state.mapH     = mapH;
    _state.gridCols = cols;
    _state.gridRows = rows;
    _state.wallData = rawTiles.map(v => v !== 0);
    _state.enemies  = [];
    _state.active   = true;
}

// Appelé à chaque frame : position du joueur et ennemis vivants.
export function minimapUpdate(
    playerX: number,
    playerY: number,
    enemies: MinimapEnemy[],
    remotePlayers: MinimapPlayer[] = [],
): void {
    _state.playerX      = playerX;
    _state.playerY      = playerY;
    _state.enemies      = enemies;
    _state.remotePlayers = remotePlayers;
}
