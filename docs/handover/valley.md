# Handover: the valley (2026-12-09)

Written by the valley lead session before Misa left the old laptop and Claude account. The plan and every decision are in `docs/design/valley/` and `docs/design/decisions/valley.md`. This note holds only what isn't written down elsewhere.

## Where it stands

- **All valley work is on `main`.** The last round shipped inside #170 (squash `de3c220c`, live in production 2026-12-07). Earlier rounds: #154, #157, #159, #162, #164.
- **What is live:** the code ships, but the valley is **off in production**. `VALLEY` and `VALLEY_SYSTEMS` are `"off"` in `apps/worker/wrangler.jsonc` and `"on"` in staging. `VALLEY_SYSTEMS` only counts when `VALLEY` and `COMBAT_V2` are also on.
- **Nothing is left unpushed.** This branch (`ccr-93a1de17-yutb1a`) holds the pre-squash commits of #169, merged up to `main`, plus this note. I checked every agent worktree from the session: each one's content is on `main`. The UX walker that was in a local checkout is on `main` too (`apps/activity/scripts/ux-walk*`, findings in `docs/design/ux-audit/`).

## The release PR (turning the valley on)

The coordinator owns it. The valley's part:

- Set `VALLEY` and `VALLEY_SYSTEMS` to `"on"` for production, together with `COMBAT_V2`.
- Update the tests that pin those flags off on purpose: `apps/worker/test/combat-v2.test.ts` (lines ~93 and ~123) and `apps/worker/test/valley-fresh.test.ts`.

Nothing in the valley blocks the release.

## Open questions for Misa (my pick in bold)

1. **The drawer slide (audit VL06, VW05).** On desktop, opening a drawer slides some places' scenes sideways: about 260 px at the Bonfire, 315 at the Paddock, 250 at the Market. You picked "pan" (VALLEY_PAN = A), and the audit still counts it as a fault. **Pick: re-compose the wide scenes so what you tap sits in the strip no drawer covers, and keep the slide only as a fallback.**
2. **The School with no teacher (VL11).** The lectern says "No teacher" but not when one comes. **Pick: add a "next teacher day" field to the server's School view and show it like the Visitor's "Back Thursday" plate.**
3. **The Signpost map on phones (VW01, VW02).** It crops and pans on a phone and sits pinned left on desktop. **Pick: one tall phone layout and one wide layout, centred.**
4. **The Forge on a phone (VW03).** All nine targets crowd the top half. **Pick: new phone coordinates in `forge-interior.ts`, room otherwise unchanged.**

## Next steps, in order

1. The release PR above (the coordinator).
2. The drawer slide (question 1). It changes the shared `useScenePan` in `valley/PlaceCanvas.tsx`, so it also touches the combat and House canvases. Tell those owners first.
3. The School re-layout (VL08): seats and teacher spaced out, and taps of 44 px or more. Scene data only.
4. The Signpost map layouts (VW01, VW02) in `SignpostMap` and `signpost-map.ts`.
5. The Forge phone layout (VW03).
6. The live-show stage size (VL03) in `GamesShow` and `ShowStage`.
7. Smaller cleanups listed in the decision "Valley UX audit rule findings, re-checked on current code":
   - VL13: "+25 XP" as a badge, and drop the "Still needed:" label.
   - VW09: Dot's plate and the Signpost banners.
   - VW10: the broker's rate sentence.
   - VW11: text rows that should have pictures.
   - VW04: the Paddock newcomers stacked in a column.
8. Re-run `pnpm ux:walk` after each step. The valley findings are the VL and VW ids in `docs/design/ux-audit/findings.json`.

## Things only the chat knew

- **Forge "pieces home" reveal (VW07)** works only in the browser (`valley/forge-home.ts`):
  - It keeps one number per player per device in localStorage: the newest `createdAt` of the floor pieces (`source: 'craft'`, `madeBy: null`).
  - Two traps, both fixed and tested:
    - A bag loaded before the Forge opened can be stale, so the Forge reloads the bag on opening and decides only from a bag asked for after it opened. That costs one gear view per Forge visit (a click, not a timer).
    - A sealed crate opened before that first look would show its pieces twice or skip older ones. The first look waits for the crate's answer and leaves the crate's pieces out.
- **The e2e at small sizes** (`pnpm --filter @creatures/activity e2e:valley`):
  - The full run fails early at 360x640 (the visitors' owner plates at the fire) and at 800x480 (the HUD covers the first crate card).
  - Both failures are on `main` too and were not caused by the last round. The Signpost project board at 800x480 also fails ("give step is covered").
  - Run scenario groups with `--only` until these are fixed. Set `CHROME=/opt/pw-browsers/chromium-1243/chrome-linux64/chrome` in a cloud session.
- **The House's two asks were not built.** A `visibility: hidden` variant of `.cv-plate[data-clipped]` isn't needed, because the House never sets `data-clipped`. A per-scene pan clamp isn't needed either: `pan={inRoom}` already stops the slide. If housing finds a concrete case, add a `panReach` option to `PlaceCanvas`.
- **Tap boxes.** The shared 44 px phone tap rule lives in `styles/base/utilities.css`, and `styles/tap-target.test.ts` guards it. Add a button's selector there instead of drawing it bigger. The Scoreboard fold head was reported at 44x40, but I couldn't reproduce it: the compact accordion head is already 2.75rem on a phone.
- **Process gotchas:**
  - Push the session branch before briefing an agent to `reset --hard origin/<branch>`. Otherwise the agent starts from an old head; this happened twice.
  - `pnpm format:check | tail -1` hides warnings, so grep its output for `warn`.
  - In tests, give a "fresh" timestamp far in the future (`Date.now() + 60_000`). A small offset made a test pass or fail depending on how fast the page drew.
  - A force-push to restart this branch on `main` was refused by the session's permission check, so the branch was merged up to `main` instead.

## Pages published from this chat

These pages belong to the old Claude account and may stop working when it closes.

- Forge Picks, https://claude.ai/artifact/3J7UbS9fnpRb1VRLADhNrh : pictures of the Market cart, the Forge being built and the Forge collect moment (A, B, C). Misa delegated the choice; A won each time.
- Valley Plan, https://claude.ai/artifact/LhzFbstKivpCJ4rk9t5Bqt : the valley plan's question rounds, made by the `valley-round` skill (an earlier session). The same content is in `docs/design/valley/questions.md`.
