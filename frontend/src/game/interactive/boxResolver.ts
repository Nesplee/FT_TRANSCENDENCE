/**
 * Role: résout la collision joueur <-> caisse poussable, sans les collisions automatiques d'Arcade Physics.
 *
 * Pourquoi : laisser Phaser gérer les caisses (3 essais) donnait des joueurs qui traversent les caisses, des caisses qui
 * tremblent et un joueur poussé à travers un mur. La caisse a donc `body.moves = false` (voir Box.ts) et ce module,
 * appelé une fois par step physique, est le SEUL à décider de son déplacement. Fonctions pures, sans Phaser.
 *
 * Deux règles le rendent sûr :
 *   - le joueur n'est jamais déplacé au-delà de sa propre trajectoire de cette frame (resolvePlayerVsBox) ;
 *   - la caisse s'arrête net devant le premier obstacle : mur, ennemi, joueur, autre caisse (sweepBox).
 */

export interface Rect {
    x: number; // coin haut-gauche
    y: number;
    w: number;
    h: number;
}

function right(r: Rect):  number { return r.x + r.w; }
function bottom(r: Rect): number { return r.y + r.h; }

// Tolérance (px) contre le bruit des calculs flottants : sans elle, un joueur posé pile contre la caisse passait pour
// « dedans » et s'y enfonçait petit à petit.
const EPS = 0.01;

/** Recouvrement (>EPS chacun) sur x et y entre deux rectangles, ou null si aucun. */
function overlapXY(a: Rect, b: Rect): { ox: number; oy: number } | null {
    const ox = Math.min(right(a), right(b)) - Math.max(a.x, b.x);
    const oy = Math.min(bottom(a), bottom(b)) - Math.max(a.y, b.y);
    if (ox <= EPS || oy <= EPS)
        return null;
    return { ox, oy };
}

/**
 * Distance que `box` peut parcourir (au plus `want` px) le long de `axis`, dans le sens `dir` (+1 ou -1), avant le
 * premier obstacle de `blockers` sur son chemin. Ne modifie rien ; 0 si un obstacle est déjà collé.
 */
function sweepBox(box: Rect, axis: "x" | "y", dir: 1 | -1, want: number, blockers: Rect[]): number {
    if (want <= 0)
        return 0;
    let allowed = want;

    for (const b of blockers) {
        // L'obstacle doit chevaucher la caisse sur l'AUTRE axe pour être sur son chemin. EPS : un mur qui touche juste le bord
        // ne doit pas empêcher la caisse de glisser le long de lui.
        const otherOverlaps = axis === "x"
            ? (box.y < bottom(b) - EPS && bottom(box) > b.y + EPS)
            : (box.x < right(b) - EPS  && right(box)  > b.x + EPS);
        if (!otherOverlaps)
            continue;

        // L'obstacle doit être DEVANT la caisse dans le sens de la poussée : sinon un mur derrière elle bloquait toute une
        // direction de poussée.
        const ahead = axis === "x"
            ? (dir > 0 ? right(b) > right(box) : b.x < box.x)
            : (dir > 0 ? bottom(b) > bottom(box) : b.y < box.y);
        if (!ahead)
            continue;

        const gap = axis === "x"
            ? (dir > 0 ? b.x - right(box) : box.x - right(b))
            : (dir > 0 ? b.y - bottom(box) : box.y - bottom(b));

        // gap < 0 : déjà en contact/chevauchement avec cet obstacle sur cet
        // axe, la caisse ne peut pas avancer du tout dans cette direction.
        if (gap < allowed)
            allowed = Math.max(0, gap);
    }

    return allowed;
}

interface BoxResolution {
    /** Nouvelle position de la caisse (inchangée si non poussée/bloquée). */
    box: { x: number; y: number };
    /** Nouvelle position du joueur (jamais plus loin que sa trajectoire de cette frame). */
    player: { x: number; y: number };
    /** Axe sur lequel le joueur doit voir sa vitesse mise à zéro (contact bloquant), sinon aucun. */
    zeroVelocityAxis: "x" | "y" | null;
    /** Vrai si la caisse a réellement avancé ce step (à rediffuser côté réseau). */
    boxMoved: boolean;
}

/**
 * Résout une paire joueur/caisse pour CE step physique. `playerPrev` (rect AVANT le step) distingue « le joueur
 * marche dans la caisse » (on pousse) de « la caisse arrive sur lui » (réseau : le joueur ne bouge jamais).
 * `canPush` faux = un AUTRE client la pousse, elle se comporte comme un mur ; `pushBudget` = distance max (px)
 * par step ; `blockers` = tout ce qui arrête la caisse (murs, portes, ennemis, joueurs, autres caisses).
 */
export function resolvePlayerVsBox(
    player:     Rect,
    playerPrev: Rect,
    box:        Rect,
    canPush:    boolean,
    pushBudget: number,
    blockers:   Rect[],
): BoxResolution | null {
    const ov = overlapXY(player, box);
    if (!ov)
        return null;

    const wasOverlapping = overlapXY(playerPrev, box) !== null;

    if (wasOverlapping) {
        // La caisse était déjà sur le joueur (arrivée par le réseau) : on ne bouge jamais le joueur, on recule la
        // CAISSE hors de lui, comme contre un mur (même si un autre client la pousse, voir Box.isRemoteOwned).
        const axis: "x" | "y" = ov.ox < ov.oy ? "x" : "y";
        // Joueur à gauche / au-dessus de la caisse : elle recule vers la droite / le bas (dir = +1), et inversement. Un signe
        // inversé la faisait foncer dans le joueur.
        const away: 1 | -1 = axis === "x"
            ? ((player.x + player.w / 2) < (box.x + box.w / 2) ? 1 : -1)
            : ((player.y + player.h / 2) < (box.y + box.h / 2) ? 1 : -1);
        // Recul borné par pushBudget, comme une poussée : reculer tout le recouvrement d'un coup faisait sauter la caisse.
        // Une caisse coincée entre le joueur et un mur est couverte par le garde-fou ci-dessous.
        const want  = Math.min(axis === "x" ? ov.ox : ov.oy, pushBudget);
        const moved = sweepBox(box, axis, away, want, blockers);
        const newBox: Rect = axis === "x" ? { ...box, x: box.x + away * moved } : { ...box, y: box.y + away * moved };

        // Garde-fou : si la caisse n'a pas pu assez reculer (coincée) et que le recouvrement grandit, le joueur revient à sa
        // position précédente sur cet axe, sinon il s'enfonçait dans la caisse. Sans effet quand il en ressort.
        let px = player.x, py = player.y;
        let zeroAxis: "x" | "y" | null = null;
        const afterOv  = overlapXY(player, newBox);
        const beforeOv = overlapXY(playerPrev, newBox);
        if (afterOv) {
            const beforeOx = beforeOv?.ox ?? 0;
            const beforeOy = beforeOv?.oy ?? 0;
            if (afterOv.ox > beforeOx) { px = playerPrev.x; zeroAxis = "x"; }
            if (afterOv.oy > beforeOy) { py = playerPrev.y; zeroAxis = zeroAxis ?? "y"; }
        }

        return { box: { x: newBox.x, y: newBox.y }, player: { x: px, y: py }, zeroVelocityAxis: zeroAxis, boxMoved: moved > 0 };
    }

    // Contact causé par le joueur CE step : si un seul axe était séparé juste avant, c'est lui ;
    // sinon (coin) on prend le plus petit recouvrement, comme une résolution AABB classique.
    const sepXPrev = playerPrev.x >= right(box) - EPS || right(playerPrev) <= box.x + EPS;
    const sepYPrev = playerPrev.y >= bottom(box) - EPS || bottom(playerPrev) <= box.y + EPS;
    const axis: "x" | "y" = sepXPrev && !sepYPrev ? "x" : sepYPrev && !sepXPrev ? "y" : (ov.ox < ov.oy ? "x" : "y");

    let newBox: Rect = { ...box };
    let boxMoved = false;

    if (axis === "x") {
        const dir: 1 | -1 = (player.x - playerPrev.x) >= 0 ? 1 : -1;
        if (canPush) {
            const want   = Math.min(ov.ox, pushBudget);
            const others = blockers; // déjà exclut cette caisse et ce joueur côté appelant
            const moved  = sweepBox(box, "x", dir, want, others);
            if (moved > 0) { newBox = { ...box, x: box.x + dir * moved }; boxMoved = true; }
        }
        const px = dir > 0 ? newBox.x - player.w : right(newBox);
        return { box: { x: newBox.x, y: newBox.y }, player: { x: px, y: player.y }, zeroVelocityAxis: "x", boxMoved };
    } else {
        const dir: 1 | -1 = (player.y - playerPrev.y) >= 0 ? 1 : -1;
        if (canPush) {
            const want  = Math.min(ov.oy, pushBudget);
            const moved = sweepBox(box, "y", dir, want, blockers);
            if (moved > 0) { newBox = { ...box, y: box.y + dir * moved }; boxMoved = true; }
        }
        const py = dir > 0 ? newBox.y - player.h : bottom(newBox);
        return { box: { x: newBox.x, y: newBox.y }, player: { x: player.x, y: py }, zeroVelocityAxis: "y", boxMoved };
    }
}
