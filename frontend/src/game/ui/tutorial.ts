import type { ParchmentPage } from "./ParchmentBox";

const VIDEOS = import.meta.glob("../assets/ui/tutorial/*.mp4", { eager: true, query: "?url", import: "default" }) as Record<string, string>;

const video = (name: string): string | undefined => VIDEOS[`../assets/ui/tutorial/${name}.mp4`];

const KEYBOARD_CONTROLS: ParchmentPage = {
    title: "Welcome, hero!",
    lines: [
        "Move with WASD or the arrow keys.",
        "Press Space to attack.",
        "Press E to open chests, pull levers and turn these pages.",
        "H shows the match stats.",
        "L shows the leaderboard and statistics.",
        "Esc opens the menu.",
    ],
    video: video("Attack"),
};

const TOUCH_CONTROLS: ParchmentPage = {
    title: "Welcome, hero!",
    lines: [
        "Move with the pad on the left.",
        "Tap ATK to attack.",
        "Tap USE to open chests, pull levers and turn these pages.",
        "STATS shows the match stats and MENU opens the menu.",
    ],
    video: video("Attack"),
};

const QUEST: ParchmentPage = {
    title: "Your quest",
    lines: [
        "North-east of the village, the cave entrance leads to the first dungeon.",
        "Far to the west, another passage leads deeper into the dungeons.",
        "Clear the dungeons, defeat the bosses and rescue the princesses!",
    ],
    video: video("Explore"),
};

const WIN_OR_LOSE: ParchmentPage = {
    title: "Win or lose",
    lines: [
        "Goal: reach first place on the leaderboard by scoring as many points as you can.",
        "Victory: defeat a boss and rescue the princess waiting behind it.",
        "Defeat: leave the dungeon after dying at least once.",
        "Fall while a teammate still stands, and you come back next to them after 30 seconds.",
        "If the whole party falls, Restart resumes the dungeon and keeps your score.",
    ],
};

export function tutorialPages(touch: boolean): ParchmentPage[] {
    return [touch ? TOUCH_CONTROLS : KEYBOARD_CONTROLS, QUEST, WIN_OR_LOSE];
}

export function tutorialHintKey(touch: boolean): string {
    return touch ? "USE" : "E";
}
