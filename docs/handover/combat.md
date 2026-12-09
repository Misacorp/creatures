# Handover: combat screens (UX)

Written 2026-12-09 by the combat UX lead session, before the chat history is lost. Scope: the combat screens' UI on combat v2. That means the raid and Cave canvases, the result card, seats, the creature page, the pickers and shiny creatures in fights. The combat v2 engine, the `COMBAT_V2` flag, the content gate and the reset belong to other areas.

## Where it stands

- **Everything is on `main`.** It merged in #155, #156, #160 and #163, and the final round (the PR that would have been #168) went in through #170.
- No session branch or worktree holds unmerged work. Old branches such as `ux-combat-1130`, `ux-combat-1202`, `ux-combat-1203` and `ux-combat-1206` are merged and safe to delete. #168 was closed unmerged on purpose, because its commits are in #170.
- **The taste choices are settled** (decisions in `ui.md`, `raids.md` and `dungeon.md`, dated 2026-12-06; Misa delegated them to the coordinator):
  - Cave tray folds to a handle: B.
  - Fewer seat cues: B (raid only; the Cave keeps its seats).
  - One result card: B.
  - Fight scale, creature page layout, slot shape and the gear-on moment: A.
  - The losing variants and their switches are deleted.
- The UX audit's rule findings for combat are fixed or explained in the decisions. What is left is below.

## Open questions for Misa (with my pick)

1. **Empty space in the 800x480 pop-out.** The raid and Cave scenes are 43–71 % flat colour. Pick: fill it with backdrop art, such as floor and wall tiles. Do not scale the fight up, because "bigger fight" (B) lost.
2. **The replay scene grows from 500 to 596 px tall** compared with the between-stages scene, at 360 and in the pop-out. Pick: give between-stages the replay's height, so nothing jumps.
3. **The Cave mouth sits off-centre in the pop-out** (before-run and the map). Pick: centre the mouth and the map as one cluster.
4. **The Cave's map nodes and standing creatures are tappable with no name plate** (the walker's one-cue rule). Pick: accept them as an exception, because a map node has its name under it.
5. **The gear picker's empty line says "Craft one at the Workshop."** With the valley on, crafting is the Forge. Pick: when the valley ships, name the place the player can use ("Order one at the Forge.").
6. **The Cave team picker has no element or role chips.** Pick: keep it that way, since the team is small.

## Next steps, in order

1. **Playtest a real weekend** after the release: Saturday's stages, then Sunday's live finale reveal and the replay with several players polling. This has only been seen on staging and in walker fixtures.
2. **Look at three states that no screenshot has reached:**
   - the gear picker's empty state (unit-tested only);
   - `item/own-page` on desktop and HD;
   - Cave team drag at 360 (the walker finds no creature to drag).
3. Fix questions 1–4 above once Misa answers.
4. **Small:** give 44 px tap boxes on phones (`tap-44`) to the 44x40 buttons outside combat: How to play Close, settings, school, the bag's Select all, and the raid result's Scoreboard fold head.

## Things only the chat knew

- **The UX walker** (`apps/activity/scripts/ux-walk.mjs`, on main since #170) has known false positives:
  - `tap-size` reads the element's own box and misses the invisible `tap-32` and `tap-44` boxes. Check a real hit box with an `elementFromPoint` probe before "fixing" one.
  - `centred` fails on stage states (they draw `.rc-stage`, not the board and boss).
  - `no-focus-ring` flags the picked and drop-valid rings, which `art-focus.css` leaves out on purpose.
  - Text cuts on the walker's `fight-*` and `live-*` states come from the standalone workbench `StageV2` page, which has no fit. They are not in the real scenes.
  - A state the walker cannot reach passes silently. Check that the picture shows the state.
- **The Cave scene shares `.rc-scene` with the raid.** Raid-only looks hang on `.raid-scene`, so they don't leak into the Cave.
- **The Cave's plate row** (`.cave-scene > .rc-top`) stacks at `z-index: 3` so the map does not cut its tap boxes. It cannot cover drawers: `.pc-main` has a transform, so it is its own stacking context.
- **Chip rows in wrapping rows are capped at 36 px**, not 44, so a box never covers its neighbour's centre (`ui.md`, CG10). Don't "fix" them to 44.
- **Retro lesson:** saving an interrupted agent's unfinished work once committed an emptied `bulk-bar.css`, and the bag shipped unstyled. `styles/stylesheets.test.ts` now fails on an empty stylesheet. Before committing someone else's unfinished work, check for emptied or shrunken files.
- **This cloud environment refuses force pushes.** After a squash merge, start a new branch name instead of restarting the old one. It also refuses to start a vite dev server from the lead session; implementer agents take the screenshots.
- **`ux-patterns.md` merge conflicts:** resolve them row by row (base, ours and theirs from the merge base), never by the first cell. Then check that no row from either side was lost.

## Artifact pages (claude.ai, private to Misa's account, will be lost with it)

The decisions and docs hold the content. These pages only add pictures.

- Combat UX Round 2: https://claude.ai/artifact/AZ7K6hcwAsxCgQ19uAqRwW. Before and after pictures of the audit fixes, plus the taste variants Misa chose between.
- Combat UX Before and After: https://claude.ai/artifact/GWqerrKioWehq44zxVh8Rc. The first unification round (#156), screen by screen.
- Raid Screen Review: https://claude.ai/artifact/QtsZ4ZTtRFnqSd1rP1vegi. The raid screen playtest fixes (#155) and the review of the raid canvas.
- Cave Build Review: https://claude.ai/artifact/Vbh3WbgQ6WsdBdjGY9pxvV. The Cave canvas as first built.
- Cave Concepts: https://claude.ai/artifact/VXcPgVExpDtYP7u3hxVyWt. The Cave layout concepts before the build.
