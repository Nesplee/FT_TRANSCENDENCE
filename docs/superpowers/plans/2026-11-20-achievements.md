# Achievements Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Show cumulative achievements (dungeons cleared, enemies killed) in the Statistics modal, and an in-game toast at the end-of-run recap when a tier is crossed.

**Architecture:** No new table. A pure function derives reached tiers from totals already in the DB (`SUM(MatchStat.enemiesKilled)` excluding `contextOnly`, `SUM(Stat.wins)` over both modes). `recordMatch` reads totals before/after its transaction writes and returns the tiers crossed per player; `lifecycle.ts` keeps them on the party; `request_run_recap` adds only the asking player's tiers to the recap. Phaser draws the toast, React draws the panel.

**Tech Stack:** Express + Prisma (backend), React + Tailwind (modal), Phaser (recap/toast), TypeScript.

**Spec:** `docs/superpowers/specs/2026-11-20-achievements-design.md`

## Global Constraints
- Tiers, dungeons: `1,3,5,10,20,50,100`. Tiers, enemies: `3,5,10,20,50,100,500,1000`.
- Totals cumulative Solo + Multi. No Prisma migration, no new table.
- All player-facing text in English: `ENEMIES KILLED`, `DUNGEONS CLEARED`, `ACHIEVEMENT UNLOCKED`, toast body `Enemies killed: 20` / `Dungeons cleared: 3`.
- Toast: fixed size, 4 s, one per family (highest tier crossed), max two stacked, bottom-right of the recap, only on a CLEARED recap.
- Each player receives only their own tiers (never another player's).
- Commits: plain messages, NO Claude trailer, no spec/plan docs committed (`docs/superpowers/` is excluded locally). The user opens the PR; never self-merge.
- Work on branch `feat/achievements`, created from `main`.
- No test framework exists in the repo: unit test uses `node:test` run by the installed `ts-node` (no new dependency).

## Review Focus
- A total exactly on a tier (50 kills) counts as reached; 49 does not.
- Zero totals: nothing reached, `next` = first tier.
- Total above the last tier (1200 kills): `next = null`, bar full, no crash.
- One run crossing several tiers of one family (2 -> 6 kills): toast shows the highest (5) only.
- Run that crosses nothing (before = after tiers): no toast, empty `unlocked`.
- A teammate whose account was deleted mid-run (`alive` filter in `recordMatch`): no crash, other players unaffected.
- Client claims the recap before the DB write finished: recap shown without toast, no error.

---

### Task 0: Branch
- [ ] **Step 1:** `git checkout -b feat/achievements` from `main` (working tree only has untracked `TODO.md`, `transcendence.pdf`; leave them).
- [ ] **Step 2:** `git branch --show-current` prints `feat/achievements`.

### Task 1: Tier logic (pure, tested)

**Files:**
- Create: `backend/src/api/stats/achievements.ts`
- Test: `backend/src/api/stats/achievements.test.ts`

**Interfaces:**
- Produces:
  - `type Family = 'kills' | 'dungeons'`
  - `const TIERS: Record<Family, number[]>`
  - `interface Totals { kills: number; dungeons: number }`
  - `interface FamilyProgress { family: Family; total: number; reached: number[]; next: number | null }`
  - `interface Unlocked { family: Family; tier: number }`
  - `function progress(totals: Totals): FamilyProgress[]` (order: `kills`, `dungeons`)
  - `function newlyUnlocked(before: Totals, after: Totals): Unlocked[]` (at most one entry per family: the highest tier with `before < tier <= after`)

- [ ] **Step 1: Write the failing tests** (`node:test` + `node:assert/strict`):
  - `progress({kills:37,dungeons:0})` -> kills `reached=[3,5,10,20]`, `next=50`; dungeons `reached=[]`, `next=1`.
  - `progress({kills:50,dungeons:0})` kills `reached` ends with `50`, `next=100`; `kills:49` does not include 50.
  - `progress({kills:1200,dungeons:100})` -> both `next=null`.
  - `newlyUnlocked({kills:2,dungeons:0},{kills:6,dungeons:0})` -> `[{family:'kills',tier:5}]`.
  - `newlyUnlocked({kills:5,dungeons:2},{kills:5,dungeons:2})` -> `[]`.
  - `newlyUnlocked({kills:0,dungeons:0},{kills:3,dungeons:1})` -> both families, order kills then dungeons.
- [ ] **Step 2:** Run `cd backend && node_modules/.bin/ts-node --transpile-only src/api/stats/achievements.test.ts`; expect failure (module missing).
- [ ] **Step 3:** Implement the signatures above in `achievements.ts`.
- [ ] **Step 4:** Same command; expect all tests pass.
- [ ] **Step 5:** Commit `feat(stats): achievement tiers and progress calculation`.

### Task 2: Totals + unlocked tiers from `recordMatch`

**Files:**
- Modify: `backend/src/api/stats/match.service.ts` (`recordMatch`, new `getTotals`)

**Interfaces:**
- Consumes: `Totals`, `Unlocked`, `newlyUnlocked` (Task 1).
- Produces:
  - `async function getTotals(db: Prisma.TransactionClient | typeof prisma, userId: number): Promise<Totals>` — `kills` = `SUM(MatchStat.enemiesKilled)` where `userId` and `contextOnly = false`; `dungeons` = `SUM(Stat.wins)` over all modes. Null sums -> 0.
  - `recordMatch(...)` now resolves to `{ match, unlocked: Map<number, Unlocked[]> }` (userId -> tiers crossed by THIS write).

- [ ] **Step 1:** Grep every caller of `recordMatch` and of its resolved value (`lifecycle.ts`: `recordRun`, `recordLeaver`, close/host-left paths); list them; none may break on the new return shape.
- [ ] **Step 2:** Inside `write()`: for each alive participant, `before = getTotals(tx, id)` before `tx.match.create`; `after = getTotals(tx, id)` after the `bumpModeStat` loop; `unlocked.set(id, newlyUnlocked(before, after))`. Return `{ match, unlocked }`. The FK-retry path (`write()` called twice) must return the value of the successful call.
- [ ] **Step 3:** Update the callers found in Step 1 so they still compile (callers that ignore the value need no change).
- [ ] **Step 4:** `cd backend && node_modules/.bin/tsc --noEmit`; expect no errors.
- [ ] **Step 5:** Commit `feat(stats): recordMatch returns the achievement tiers it crossed`.

### Task 3: Achievements endpoint

**Files:**
- Modify: `backend/src/api/stats/match.service.ts`, `backend/src/api/stats/stats.controller.ts`, `backend/src/api/stats/stats.ts`

**Interfaces:**
- Consumes: `getTotals`, `progress` (Tasks 1-2).
- Produces: `getAchievements(userId: number): Promise<FamilyProgress[]>`; handler `achievements(req, res)` -> `res.json(FamilyProgress[])`; route `GET /api/stats/achievements` behind `authMiddleware`.

- [ ] **Step 1:** Add `getAchievements` (= `progress(await getTotals(prisma, userId))`) next to `getStatSummary`.
- [ ] **Step 2:** Add handler in `stats.controller.ts` modelled on `statSummary` (uses `req.userId!`); register `router.get('/achievements', authMiddleware, achievements)` in `stats.ts`.
- [ ] **Step 3:** Run the backend (`npm run dev`) and call `GET /api/stats/achievements` with a valid token; expect a 2-element array (`kills`, `dungeons`); without token expect 401.
- [ ] **Step 4:** Commit `feat(stats): GET /stats/achievements`.

### Task 4: Deliver tiers through the recap

**Files:**
- Modify: `backend/src/game/types.ts` (`Party`), `backend/src/game/lifecycle.ts`, `backend/src/game/handlers/stats.ts`

**Interfaces:**
- Consumes: `recordMatch` resolved value (Task 2), `Unlocked`.
- Produces: `Party.pendingUnlocks?: Map<number, Unlocked[]>`; recap event `match_stats` gains optional `unlocked?: Unlocked[]` (this player's only).

- [ ] **Step 1:** In `types.ts` add `pendingUnlocks?` next to `pendingRecap`, same comment style.
- [ ] **Step 2:** `recordRun` must resolve to the `recordMatch` result (keep its `.catch` logging; on error resolve `undefined`). In `finishMatch` CLEARED: `recordRun(party,'CLEARED').then(r => { if (r) party.pendingUnlocks = r.unlocked }).finally(...)`. Clear `pendingUnlocks` wherever `pendingRecap` is cleared (grep `pendingRecap`).
- [ ] **Step 3:** In `request_run_recap` handler: `socket.emit('match_stats', { ...party.pendingRecap, unlocked: party.pendingUnlocks?.get(<this socket's userId>) ?? [] })`. Use the same userId lookup the handler file already uses.
- [ ] **Step 4:** `tsc --noEmit`; expect no errors.
- [ ] **Step 5:** Commit `feat(game): send each player's unlocked tiers with the run recap`.

### Task 5: Shared pixel icons (front)

**Files:**
- Create: `frontend/src/lib/achievementIcons.ts`

**Interfaces:**
- Produces: `type Tier = 'bronze'|'silver'|'gold'|'diamond'`; `tierColor(index: number, count: number): Tier` (same split as the mockup: bronze 3, silver 2, gold 2, diamond for the last of 8; mapping `["bronze","bronze","bronze","silver","silver","gold","gold","diamond"][round(i*7/(count-1))]`); `ICON_BITMAPS: Record<'kills'|'dungeons', string[]>` (8x8, sword and door bitmaps from the mockup); `iconRects(family, tier): { x:number; y:number; color:string }[]` (one entry per filled pixel) — used by both React (SVG) and Phaser (Graphics).
- [ ] **Step 1:** Port the bitmaps and palettes from `scratchpad/achievements-preview.html` (the mockup).
- [ ] **Step 2:** `cd frontend && npx tsc --noEmit`; no errors.
- [ ] **Step 3:** Commit `feat(ui): shared pixel-art achievement icons`.

### Task 6: Statistics panel (front)

**Files:**
- Create: `frontend/src/components/AchievementsPanel.tsx`
- Modify: `frontend/src/modals/LeaderboardModal.tsx` (mount above `MODE_SWITCH`)

**Interfaces:**
- Consumes: `GET /api/stats/achievements` (Task 3), `iconRects`, `tierColor` (Task 5).
- Produces: `function AchievementsPanel({ token }: { token: string }): JSX.Element` — fetch with `Authorization: Bearer`, same pattern as `SummaryLine`. Per family: heading (`ENEMIES KILLED` / `DUNGEONS CLEARED`), one icon per tier (unreached = greyed), tier number under each, bar, `total / next` (or just `total` when `next` is null). Loading/error render nothing, like `SummaryLine` (`if (!summary) return null`).
- [ ] **Step 1:** Implement per the mockup (`scratchpad/achievements-preview.html`), reusing the modal's gold/dark Tailwind tokens.
- [ ] **Step 2:** Mount `<AchievementsPanel token={token} />` as the first child of the modal body.
- [ ] **Step 3:** Run the app, open Statistics: both families visible, interrupteur SOLO/MULTI does not change them.
- [ ] **Step 4:** `npx tsc --noEmit` + lint if configured; commit `feat(ui): achievements in the Statistics modal`.

### Task 7: Toast in the recap (front)

**Files:**
- Create: `frontend/src/game/ui/AchievementToast.ts`
- Modify: `frontend/src/game/network/types.ts` (`MatchStatsPayload.unlocked?: { family: 'kills'|'dungeons'; tier: number }[]`), `frontend/src/game/ui/MatchStatsScreen.ts` (`showMatchStats`)

**Interfaces:**
- Consumes: `iconRects`, `tierColor` (Task 5).
- Produces: `AchievementToast.show(scene: Phaser.Scene, unlocked: Unlocked[]): void` — one toast per family, fixed width/height (250 x 52 in the mockup, scaled to the canvas), stacked bottom-right, `ACHIEVEMENT UNLOCKED` + `Enemies killed: N` / `Dungeons cleared: N`, removed after 4 s, no input. Depth above the recap panel.
- [ ] **Step 1:** In `showMatchStats`, after the panel is created and only when `isFinal && stats.result === "CLEARED"` and `stats.unlocked?.length`, call `AchievementToast.show`.
- [ ] **Step 2:** Implement the toast (Graphics rectangles from `iconRects`, text styled like other `game/ui` elements).
- [ ] **Step 3:** `npx tsc --noEmit`; commit `feat(game): achievement toast on the run recap`.

### Task 8: Verification before merge (manual, no framework)

- [ ] `tsc --noEmit` in `backend` and `frontend`; the Task 1 test passes.
- [ ] Solo: clear a dungeon with a fresh account: toasts for `Dungeons cleared: 1` and the highest enemy tier crossed; panel shows them lit.
- [ ] Multi (2 accounts with different totals): each sees only their own toast; panels consistent with each account.
- [ ] A player leaves mid-run: no crash; their totals still include kills in Statistics.
- [ ] Wipe then Restart (not cleared): no toast; kills counted only at the real end.
- [ ] Clear a run that crosses nothing: no toast.
- [ ] Recap requested immediately: no error even if no toast.
- [ ] No regression: ranking, history, leaderboard and win rate unchanged (compare before/after for the same account).
- [ ] Hand off to the user: PR from `feat/achievements`, listing files per owner (see spec changelog) so the back and front colleagues review their parts. Do not merge.

## Self-review
- Spec coverage: panel (T6), toast (T7), per-player delivery (T4), no table (T1-3), English text (constraints, T6-7), tests (T1, T8), changelog = file lists per task, plus the new shared file `frontend/src/lib/achievementIcons.ts` (added to the changelog: front colleague).
- Types match across tasks: `Totals`, `Unlocked`, `FamilyProgress`, `getTotals`, `iconRects`.
