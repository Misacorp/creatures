# Handover: art

Written 2026-12-09 by the art session, for whoever picks up art direction next. Start with `docs/design/art-studio.md`, `docs/design/art-levels.md` and the catalogue `docs/art/README.md`.

## Where it stands on main

- Everything the art session drew is on main (last: #157, #158, #159, #170). That covers the five valley building levels with one shared look per level (`valley-tiers`, `valley-levels-*`), the Forge inside and its crate, the Builders' corner, place props, the Fairground stalls and props, the Cave canvas, Market dressing, the Forge being built, and shared marks (work-site ground, creature, seat and anvil spots, shadows, furniture slots).
- Main has newer versions than any art branch. The valley session settled picks and removed variants that were not chosen, for example the Market cart and the Forge being built (decision 2026-12-06, valley.md).
- Wired into the game: shared marks (`valley/place-markers.tsx`, housing `RoomFocus.tsx` for furniture slots), the Cave mouth (C), Market dressing, the Forge being built, and the place props.
- No branch or worktree holds art that is missing from main. The old `claude/valley-*`, `claude/cave-canvas-art` and `claude/art-review-zoom` branches are all merged or superseded and can be deleted.

## Picks still open (drafts, my pick written in each sprite's note)

Misa handed open art picks to the coordinator on 2026-12-06. The ones left as drafts on main:

1. Fairground awning: A. Grandstand: A. Loungers: keep as drawn.
2. Forge crate: B (chest). Forge door: C. Finished crate: C. Forge cat: B.
3. Graduation banner: B. Market building: B. Gate sign: C.
4. Builders' table: A.
5. Empty creature spot: A (ghost in a ring). Furniture slot: A (corner brackets).

When a pick is settled, set the chosen sprite's status to `liked`, delete the other variants and run `pnpm art library`.

## Next steps, in order

1. Settle the picks above and archive sets that are fully used (`status: 'archived'`), so the review page only asks about new work.
2. Give the valley one shared horizon height, using the Bonfire's and School's height as a single layout constant. This is valley code, not art.
3. The sleeping pose is code, not art: draw housemates in bed with `blinkSprite` (`sprites/creature-life.ts`, shut eyes for any species) and a slower bob. Don't draw a sprite per species.
4. Level 2 to 5 art exists for the Bonfire, Forge, Signpost, Paddock and School. Any new building follows `docs/design/art-levels.md` (one canvas, one base row, the tier palette).

## Only this chat knew

- **Building the review page.** Run `pnpm art review --out <file>.html`, then publish the file. Verdicts live in the page's database (collection `reviews`, docs `{piece, verdict, note, updatedAt}`). All saved verdicts (the last on 2026-11-15) are already applied in the concept files. To show sets from several branches, build from a temporary worktree that merges them.
- **Art for the valley went straight onto the valley branch** (Misa, 2026-11-03). Use a new branch per request, cut from the valley branch, which the valley session merges. Force pushes are refused, so use a new branch name instead.
- **Never chain a commit after a check** (`check && commit` or `;`). Twice a broken file was pushed that way. Run each check, read its output, then commit.
- **Screenshots.** `apps/activity/scripts/e2e-valley.mjs` runs with combat v2 off. For Cave, raid and House views use the UX walker (`pnpm ux:walk --screen house,cave,raid --size phone-412,desktop`).
- **Shared usage limit.** Run one drawing agent at a time. The limit was hit twice in parallel runs, and one agent died mid-set.
- **Rarity colours in art** are common #a8a8b8, rare #4da3ff and epic #ff6fbf, the same as the game's.

## Artifact pages (go with the old Claude account)

- Art review page, `https://claude.ai/artifact/36APiGzTDAhvx359SHVkyX`: every draft set as tappable pictures with a verdict per piece. Rebuild it on the new account from `pnpm art review`; nothing on it is missing from the repo.
