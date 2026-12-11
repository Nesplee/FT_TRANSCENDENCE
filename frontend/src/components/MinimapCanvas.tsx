// Minimap pixel art sur un <canvas> HTML, hors Phaser : lit MinimapData à chaque frame
// (requestAnimationFrame) et dessine sol, murs, ennemis et joueurs.

import { useRef, useEffect } from "react";
import { getMinimapState } from "../game/ui/MinimapData";

// Résolution interne (petite = pixel art croustillant, CSS agrandit)
const MM_W = 150;
const MM_H = 112;

const C = {
    floorA:   "#4A2B20",
    floorB:   "#3D231B",
    wall:     "#170B0A",
    wallEdge: "#5A382C",
    player:   "#c6b252",
    enemy:    "#c73a44",
    remote:   "#338ea9",
} as const;

export function MinimapCanvas() {
    const canvasRef    = useRef<HTMLCanvasElement>(null);
    const bgRef        = useRef<HTMLCanvasElement | null>(null);
    const lastWallsRef = useRef<boolean[] | null>(null);

    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext("2d")!;
        let rafId: number;

        const buildBg = (wallData: boolean[], cols: number, rows: number) => {
            const bg    = document.createElement("canvas");
            bg.width    = MM_W;
            bg.height   = MM_H;
            const bx    = bg.getContext("2d")!;
            const tW    = MM_W / cols;
            const tH    = MM_H / rows;

            for (let r = 0; r < rows; r++) {
                for (let c = 0; c < cols; c++) {
                    bx.fillStyle = ((c + r) % 3 === 0) ? C.floorA : C.floorB;
                    bx.fillRect(c * tW, r * tH, tW + 0.5, tH + 0.5);
                }
            }

            wallData.forEach((isWall, idx) => {
                if (!isWall) return;

                const col = idx % cols;
                const row = Math.floor(idx / cols);
                const x = col * tW;
                const y = row * tH;
                const w = tW + 0.5;
                const h = tH + 0.5;

                bx.fillStyle = C.wall;
                bx.fillRect(x, y, w, h);
                const belowIdx = idx + cols;
                const hasWallBelow = row < rows - 1 && wallData[belowIdx];

                if (!hasWallBelow) {
                    bx.fillStyle = C.wallEdge;
                }
            });
            const vign = bx.createRadialGradient(
                MM_W / 2, MM_H / 2, MM_H * 0.2,
                MM_W / 2, MM_H / 2, MM_H * 0.85,
            );
            vign.addColorStop(0, "rgba(0,0,0,0)");
            vign.addColorStop(1, "rgba(0,0,0,0.3)");
            bx.fillStyle = vign;
            bx.fillRect(0, 0, MM_W, MM_H);

            bgRef.current = bg;
        };

        const draw = () => {
            const s = getMinimapState();

            if (!s.active) {
                ctx.clearRect(0, 0, MM_W, MM_H);
                rafId = requestAnimationFrame(draw);
                return;
            }

            // Rebuild on scene change 
            if (s.wallData !== lastWallsRef.current) {
                buildBg(s.wallData, s.gridCols, s.gridRows);
                lastWallsRef.current = s.wallData;
            }

            // Background; floor, walls;
            if (bgRef.current) 
                ctx.drawImage(bgRef.current, 0, 0);

            const sx = MM_W / s.mapW;
            const sy = MM_H / s.mapH;

            // Ennemy
            s.enemies.forEach(e => {
                const ex = Math.round(e.x * sx);
                const ey = Math.round(e.y * sy);
                //Losange
                ctx.fillStyle = C.enemy;
                ctx.fillRect(ex,     ey - 1, 1, 1);  // top
                ctx.fillRect(ex - 1, ey,     3, 1);  // mid
                ctx.fillRect(ex,     ey + 1, 1, 1);  // bottom
            });

            // Other player
            s.remotePlayers.forEach(p => {
                const rx = Math.round(p.x * sx);
                const ry = Math.round(p.y * sy);
                ctx.fillStyle = C.remote;
                ctx.fillRect(rx - 2, ry,     5, 1);
                ctx.fillRect(rx,     ry - 2, 1, 5);
            });

            // Player
            const px    = Math.round(s.playerX * sx);
            const py    = Math.round(s.playerY * sy);

            // Bras de la croix
            ctx.fillStyle = C.player;
            ctx.fillRect(px - 3, py,     7, 1);   // horizontal
            ctx.fillRect(px,     py - 3, 1, 7);   // vertical
            rafId = requestAnimationFrame(draw);
        };

        draw();
        return () => cancelAnimationFrame(rafId);
    }, []);

    return (
        <div
            id="minimap-wrapper"
            className="pointer-events-none fixed right-0 bottom-0 z-999 flex w-[max(0px,calc((100vw-133.33dvh)/2))] flex-col items-center justify-end"
        >
            <canvas
                ref={canvasRef}
                id="minimap-canvas"
                className="aspect-4/3 h-auto w-[calc(max(0px,(100vw-133.33dvh)/2)-10px)] [image-rendering:crisp-edges] shadow-[inset_0_0_0_1px_rgb(0_0_0/0.85),0_0_0_1px_#1c0c05,0_0_0_2px_#4a2010,0_0_0_3px_#1a0a04,0_0_0_4px_#0d0502,0_0_12px_rgb(180_80_20/0.2),0_8px_28px_rgb(0_0_0/0.95)]"
                width={MM_W}
                height={MM_H}
            />
        </div>
    );
}
