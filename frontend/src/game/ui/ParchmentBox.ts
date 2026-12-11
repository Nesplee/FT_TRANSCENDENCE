import Phaser from "phaser";

const SCREEN_W = 400;
const SCREEN_H = 300;

const BOX_W = 300;
const BOX_H = 272;
const PAD_X = 32;
const PAD_Y = 22;
const VIDEO_H = 96;
const VIDEO_W = Math.round(VIDEO_H * 1560 / 1080);

const FONT = "'Press Start 2P', monospace";

const parchmentUrl = Object.values(
    import.meta.glob("../assets/ui/parchment.png", { eager: true, query: "?url", import: "default" }),
)[0] as string | undefined;

const u = (n: number) => `calc(var(--u) * ${n})`;

export type ParchmentPage = { title: string; lines: string[]; video?: string };

export class ParchmentBox {

    private scene:   Phaser.Scene;
    private shade:   Phaser.GameObjects.Rectangle;
    private root?:   HTMLDivElement;
    private content?: HTMLDivElement;
    private counter?: HTMLDivElement;
    private hint?:   HTMLDivElement;
    private pages:   ParchmentPage[] = [];
    private page     = 0;
    private hintKey  = "E";
    private open     = false;

    constructor(scene: Phaser.Scene) {
        this.scene = scene;
        this.shade = scene.add.rectangle(SCREEN_W / 2, SCREEN_H / 2, SCREEN_W, SCREEN_H, 0x000000, 0.45)
            .setScrollFactor(0)
            .setDepth(500)
            .setVisible(false);
        scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.removeRoot());
    }

    show(pages: ParchmentPage[], hintKey: string): void {
        if (pages.length === 0)
            return;
        this.pages   = pages;
        this.page    = 0;
        this.hintKey = hintKey;

        const root = document.createElement("div");
        Object.assign(root.style, {
            position:       "absolute",
            zIndex:         "1000",
            width:          u(BOX_W),
            height:         u(BOX_H),
            boxSizing:      "border-box",
            padding:        `${u(PAD_Y)} ${u(PAD_X)}`,
            display:        "flex",
            flexDirection:  "column",
            fontFamily:     FONT,
            color:          "#3b2a14",
            pointerEvents:  "none",
            userSelect:     "none",
            opacity:        "0",
            transition:     "opacity 0.3s",
        });
        if (parchmentUrl) {
            Object.assign(root.style, {
                backgroundImage: `url("${parchmentUrl}")`,
                backgroundSize:  "100% 100%",
            });
        } else {
            Object.assign(root.style, {
                background: "#e8d5a3",
                border:     "2px solid #8b5a2b",
            });
        }

        const content = document.createElement("div");
        Object.assign(content.style, {
            flex:          "1 1 auto",
            minHeight:     "0",
            display:       "flex",
            flexDirection: "column",
        });
        root.appendChild(content);

        const footer = document.createElement("div");
        Object.assign(footer.style, {
            marginTop:      u(4),
            display:        "flex",
            justifyContent: "space-between",
            alignItems:     "center",
            color:          "#5a3a1a",
        });

        const counter = document.createElement("div");
        Object.assign(counter.style, { fontSize: u(6), lineHeight: "1", opacity: "0.7" });
        footer.appendChild(counter);

        const hint = document.createElement("div");
        Object.assign(hint.style, {
            fontSize:   u(7),
            lineHeight: "1",
            display:    "flex",
            alignItems: "center",
            gap:        u(3),
        });
        footer.appendChild(hint);
        hint.animate([{ opacity: 1 }, { opacity: 0.2 }], {
            duration:   500,
            iterations: Infinity,
            direction:  "alternate",
        });

        root.appendChild(footer);

        this.root    = root;
        this.content = content;
        this.counter = counter;
        this.hint    = hint;
        this.renderPage();

        document.body.appendChild(root);
        this.layout();
        window.addEventListener("resize", this.layout);
        this.scene.scale.on(Phaser.Scale.Events.RESIZE, this.layout);
        requestAnimationFrame(() => { root.style.opacity = "1"; });

        this.shade.setAlpha(0).setVisible(true);
        this.scene.tweens.add({ targets: this.shade, alpha: 1, duration: 300 });
        this.open = true;
    }

    isOpen(): boolean { return this.open; }

    advance(): void {
        if (!this.open)
            return;
        if (this.page < this.pages.length - 1) {
            this.page++;
            this.renderPage();
            return;
        }
        this.close();
    }

    close(): void {
        if (!this.open)
            return;
        this.open = false;
        if (this.root)
            this.root.style.opacity = "0";
        this.scene.tweens.add({
            targets:    this.shade,
            alpha:      0,
            duration:   300,
            onComplete: () => {
                this.shade.destroy();
                this.removeRoot();
            },
        });
    }

    private renderPage(): void {
        if (!this.content || !this.counter || !this.hint)
            return;
        const { title, lines, video } = this.pages[this.page];
        const last = this.page === this.pages.length - 1;

        this.content.replaceChildren();

        const titleEl = document.createElement("div");
        titleEl.textContent = title;
        Object.assign(titleEl.style, {
            fontSize:     u(9),
            textAlign:    "center",
            color:        "#4a2c10",
            marginBottom: u(12),
        });
        this.content.appendChild(titleEl);

        lines.forEach(line => {
            const p = document.createElement("p");
            p.textContent = line;
            Object.assign(p.style, {
                margin:     `0 0 ${u(4)} 0`,
                fontSize:   u(6),
                lineHeight: "1.8",
            });
            this.content!.appendChild(p);
        });

        if (video) {
            const frame = document.createElement("div");
            Object.assign(frame.style, {
                flex:           "1 1 auto",
                display:        "flex",
                alignItems:     "center",
                justifyContent: "center",
            });
            frame.appendChild(this.createVideo(video));
            this.content.appendChild(frame);
        }

        this.counter.textContent = this.pages.length > 1 ? `${this.page + 1} / ${this.pages.length}` : "";
        const key = document.createElement("span");
        key.textContent = this.hintKey;
        this.hint.replaceChildren(key);
        if (!last) {
            const arrow = document.createElement("span");
            Object.assign(arrow.style, {
                width:        "0",
                height:       "0",
                borderTop:    `${u(3)} solid transparent`,
                borderBottom: `${u(3)} solid transparent`,
                borderLeft:   `${u(4)} solid currentColor`,
            });
            this.hint.appendChild(arrow);
        }
    }

    private createVideo(src: string): HTMLVideoElement {
        const el = document.createElement("video");
        el.muted       = true;
        el.loop        = true;
        el.autoplay    = true;
        el.playsInline = true;
        el.setAttribute("muted", "");
        el.setAttribute("playsinline", "");
        el.src = src;
        Object.assign(el.style, {
            flex:      "none",
            width:     u(VIDEO_W),
            height:    u(VIDEO_H),
            objectFit: "contain",
        });
        el.play().catch(() => null);
        return el;
    }

    private layout = (): void => {
        if (!this.root)
            return;
        const rect = this.scene.game.canvas.getBoundingClientRect();
        const k    = rect.width / SCREEN_W;
        this.root.style.setProperty("--u", `${k}px`);
        this.root.style.left = `${rect.left + window.scrollX + (SCREEN_W - BOX_W) / 2 * k}px`;
        this.root.style.top  = `${rect.top  + window.scrollY + (SCREEN_H - BOX_H) / 2 * k}px`;
    };

    private removeRoot(): void {
        window.removeEventListener("resize", this.layout);
        this.scene.scale.off(Phaser.Scale.Events.RESIZE, this.layout);
        this.root?.remove();
        this.root    = undefined;
        this.content = undefined;
        this.counter = undefined;
        this.hint    = undefined;
    }
}
