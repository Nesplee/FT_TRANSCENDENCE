/**
 * Role: interpolation réseau d'un coéquipier (voir RemotePlayer). Stocke les positions reçues du serveur (~20/s) et
 * calcule celle à afficher, avec un petit retard fixe pour toujours glisser entre deux positions déjà connues.
 */

import Phaser from "phaser";

// Le fantôme est affiché avec un retard fixe, entre deux positions déjà reçues, pour avancer à vitesse constante.
// 100 ms = 2 intervalles d'émission (voir GameSync) : il y a presque toujours une position "d'après" en stock.
const INTERP_DELAY_MS = 100;
// Au-delà de cette distance entre deux positions, c'est une téléportation (respawn, porte...) : saut direct.
const TELEPORT_DIST = 64;
// Nombre max de positions gardées en mémoire, ~1 s à 20 envois/s.
const MAX_SNAPSHOTS = 20;

interface Snapshot { t: number; x: number; y: number }

export class SnapshotBuffer {
    // Positions reçues, triées par heure (horloge LOCALE, voir push).
    private snapshots: Snapshot[] = [];
    // Écart estimé entre l'horloge de l'émetteur et la nôtre (voir push).
    private clockOffset: number | null = null;

    /**
     * Ajoute une position reçue. sentAt = heure d'envoi chez l'émetteur : plus régulière que l'heure d'arrivée (le réseau
     * livre parfois 2 paquets d'un coup). Pour passer de son horloge à la nôtre, on garde le plus petit écart
     * arrivée - envoi jamais vu, celui du paquet le plus rapide.
     */
    push(x: number, y: number, sentAt?: number): void {
        const now = performance.now();
        const offset = sentAt === undefined ? 0 : now - sentAt;
        if (this.clockOffset === null || offset < this.clockOffset)
            this.clockOffset = offset;
        const t = sentAt === undefined ? now : sentAt + this.clockOffset;

        // Paquet plus vieux que le dernier reçu (arrivé dans le désordre) : ignoré.
        const last = this.latest;
        if (last && t <= last.t)
            return;
        this.snapshots.push({ t, x, y });
        if (this.snapshots.length > MAX_SNAPSHOTS)
            this.snapshots.shift();
    }

    /** Dernière position reçue (la plus proche de la réalité), undefined si rien reçu. */
    get latest(): Snapshot | undefined {
        return this.snapshots[this.snapshots.length - 1];
    }

    /** Position à afficher maintenant : celle d'il y a INTERP_DELAY_MS, interpolée. null si rien reçu. */
    displayPosition(): { x: number; y: number } | null {
        return this.sampleAt(performance.now() - INTERP_DELAY_MS);
    }

    /** Position interpolée à l'instant `t` (horloge locale), ou null si rien reçu. */
    private sampleAt(t: number): { x: number; y: number } | null {
        const snaps = this.snapshots;
        if (snaps.length === 0)
            return null;

        // On jette les positions trop vieilles, en gardant celle qui précède `t` (point de départ de l'interpolation).
        while (snaps.length >= 2 && snaps[1].t <= t)
            snaps.shift();

        const a = snaps[0];
        const b = snaps[1];
        // Pas encore de point "après" (réseau en retard) : on reste sur place.
        if (!b || t <= a.t)
            return a;
        if (Phaser.Math.Distance.Between(a.x, a.y, b.x, b.y) > TELEPORT_DIST)
            return b;

        // k = pourcentage du trajet de a vers b (0 = a, 1 = b).
        const k = (t - a.t) / (b.t - a.t);
        return { x: Phaser.Math.Linear(a.x, b.x, k), y: Phaser.Math.Linear(a.y, b.y, k) };
    }
}
