# Handover: player housing (the House)

Written 2026-12-09 by the housing session, for whoever picks this up next. Short on purpose; the design is in `docs/design/housing.md` (start with 4.5 for the screen), the House row of `docs/design/ux-patterns.md`, and `pnpm decisions search -i house`.

## Where it stands

- **Everything is on `main`** (last House work in #170, `de3c220`). No House PR is open. Nothing is waiting on a branch or in a worktree (see "Not on main").
- **The flag `HOUSING` is on locally and on staging, off in production.** The release coordinator's rule: it stays off for the combat and valley release unless Misa says otherwise. Turning it on is Misa's call, nothing else is needed (migration 68 is released; no server change since #158).
- **Nobody has play-tested it in Discord.** Misa said he probably won't and will "yolo release this at some point". All checking so far is tests, the e2e walk and screenshots.

Merged, in order: #133 (housing), #150 (the House as a canvas), #158 (onto the valley's shared canvas), #161 (rebuilt on the valley's drawers, footers and tray), #165 (plates and scene keep clear of drawers), #170 (looks settled, old page and `overview` switch removed).

## Not on main

Nothing that matters. This branch (`ccr-fd78f187-exje5j`) is `main` plus an empty merge commit and this file.

Eight local `worktree-agent-*` branches exist only in the session's container and are **not pushed**. They are the implementers' own commits from the rounds above, dated 2026-12-02 to 2026-12-06; each round's result was reviewed, merged into the session branch and squash-merged to `main` through the PRs listed. I checked dates and subjects against those PRs, not every diff line by line. They die with the container; that is fine.

## Open questions for Misa (my pick first)

None blocks the release. The looks are settled (see Decisions below).

1. **Turn housing on in production?** Pick: after the combat and valley release, on its own, so a problem is easy to trace. One flag.
2. **Scout blueprint chance, 2% → 4%?** Pick: yes, 4%. At 2% a full estate takes about 33 weeks, which Misa accepted, but early weeks feel empty.
3. **Stormglass and Fenkeeper walls are low contrast against their furniture.** Pick: darken the two wallpapers one step; no piece redraws.
4. **Fenkeeper cupboard reads as a crate.** Pick: redraw with the `furniture-set` skill's form variants when someone next touches that set.
5. **Empty sky above the house on big screens.** Pick: leave it until there is new art (clouds, birds, a far hill); stretching the house was tried and looked worse.
6. **Journal and Stats full-screen on a phone** (asked before #158, never answered). Pick: yes, as the other long lists do.
7. The five game-feel questions in `docs/design/housing.md` section 8 (gifts, bonfire, raid placement, trophy hall) each still carry a pick and no answer. The picks are what is built.

## Next steps, in order

1. Play-test on staging in Discord with housing on (phone and laptop): place and send home a housemate, build a room, change a look, visit, stamp, gift. This is the largest unknown.
2. Fix what that finds, then flip `HOUSING` in production when Misa says.
3. Small known leftovers, only if they show up for real players:
   - a house that fits the window but has its mailbox under the drawer shifts a little when the drawer opens;
   - on a short laptop window the roof tip touches the top of the scene box.
4. More sets with the `furniture-set` skill (Fairground and Schoolhouse were the next themes named).
5. Sky art for big screens (question 5).

## Things only this chat knew

- **Valley off is a dev-only case.** With the valley flag off, the House tab in a 600×400 pop-out scrolls and its box runs under the dock. The e2e excuses only the case where the box's 24 rem floor is taller than the window. Production runs with the valley on, so this was left.
- **The cutaway scrolls itself; the valley canvas does not pan it.** The House passes `pan={inRoom}` to `PlaceCanvas` and moves with `housing/plate-nudge.ts` (`scrollToClear`, `bringIntoSight`). Reason: under a drawer the shared pan left name plates half cut. Plates that would be cut are hidden whole (`data-out`, `visibility: hidden`), never clipped.
- **Asked of the valley lead and declined:** a shared `visibility:hidden` variant for clipped `.cv-plate`s, and a `panReach` clamp on the canvas. They will add `panReach` if shown a concrete case. A shared helper for three-slice floor marks was wished for and not built; the House's own is `housing/house-marks.ts`.
- **`ui/CreatureFigure` got `hold`** (the sleeper's shut eyes) with the valley lead's agreement. Shared valley files are theirs: agree before editing.
- **Dead ends:** a scale-1 "overview" of the whole house (unreadable on a phone, removed); twilight wall variants (three looks compared, the plain one kept, `house-light-looks.ts` removed); a private picked ring and a private sleeper panel (both replaced by the shared `--ring-picked` and `CreatureDrawer`); a "Hide" fold and custom footers (replaced by `ui/Alert` and `WizardFooter`).
- **e2e gotchas** (`apps/activity/scripts/e2e-valley.mjs`, `--only House --width W --height H`): every `scenario(` call needs `await` or it races the next step; never wait a fixed time after a drawer opens, use the `scrollSettled` helper; after scrolling the scene by script, dispatch a `scroll` event or the pan hint stays stale.
- **Merge gotchas:** `docs/design/ux-patterns.md` conflicts on almost every merge of `main`; take main's file and re-apply the one `| A player's house` row, then run prettier. `ui/creature-figure.test.tsx` conflicts keep both sides' tests.
- **Branch gotcha:** force push is denied by settings. When a PR was closed and folded into another (#167 into #170), the branch was brought level with `main` by `git merge -s ours` and a normal push.
- **Screenshots are gone with the session.** The before/after pictures lived in the container's scratch folder. Re-make any with the e2e walk.

## Decisions to know

- `2026-12-06-house-looks-readable-cutaway-that-pans` (`docs/design/decisions/ui.md`): a readable cutaway that pans on a phone, rooms that zoom, two drawers on a laptop. The release coordinator's pick, delegated by Misa ("Sounds good Let's do it"), so it carries no [Misa] tag.
- Also settled the same way: twilight walls stay as shipped; the Catalogue tool shows a dot and a count for new blueprints; Books is one tool.

## Published pages

- **House Picks**: https://claude.ai/artifact/F42pgki7TXLzi61pfC2PE4 — the three look choices as A/B pictures (all settled as A) and the before/after of #165's drawer behaviour. It is private to the Claude account it was made on, so it goes away with that account; nothing on it is still open.
