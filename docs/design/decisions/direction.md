# Direction and process

Roadmap calls, Misa's standing direction, naming and tone, content policy, how agents and Misa work.

<!-- Maintained with `pnpm decisions`; see README.md. Newest first. -->

## 2026-11-22: Agents commit as the owner **[Misa]**

ID: `2026-11-22-agents-commit-as-the-owner` · Status: current · Amends: `2026-11-22-squash-merges-only-the-pr-title`

**Decision.** Agents' commits are authored as the owner: a SessionStart hook (`.claude/hooks/git-identity.mjs`) sets the checkout's repository-local `author.name` and `author.email` to the owner's GitHub login and no-reply address (`.claude/owner.json`). The committer stays the session's own identity: a cloud session signs its commits only for that identity, and a commit committed as the owner shows as Unverified on GitHub. GitHub's squash co-author lines follow the authors, so the owner as author is enough (this repo's one change from behemoth-road, which sets `user.*`). Commit messages and PR descriptions carry no `Co-Authored-By:` or other trailers. Worktrees share the setting, because it is written to the common git config. Adopted from `Misacorp/behemoth-road` at Misa's request.

**Reasoning.** GitHub adds a `Co-authored-by:` line to a squash commit for every branch commit author other than the person merging and for every co-author trailer, and no setting turns that off. Misa wants the history on `main` to be the PR title and description only, and accepts that commits no longer show which were agent-made.

## 2026-11-22: Squash merges only: the PR title and description are the commit **[Misa]**

ID: `2026-11-22-squash-merges-only-the-pr-title` · Status: current, amended by `2026-11-22-agents-commit-as-the-owner`

**Decision.** The repository allows only squash merges (already set in GitHub), and a squash takes the PR title as the commit title and the PR description as the commit body. So agents write the title and description as a commit message for history: what changed and why, as short as the change allows, with no test steps, check reports, review notes, generated-by footers or `Co-Authored-By:` trailers. Anything only needed before the merge goes to Misa in chat, or in a PR comment. The `pr-description` workflow strips footers that tools append to a description. Adopted from `Misacorp/behemoth-road` at Misa's request; it replaces the old "Squash merge message" section in PR descriptions.

**Reasoning.** Misa merges agents' PRs but already knows what was done from the session, so long descriptions went unread, and GitHub's default squash message lists every branch commit. One concise commit per PR keeps `git log` on `main` readable as a list of features and fixes.

## 2026-11-15: The reset: the goodbye DM is an embed, the new-valley card is look B **[Misa]**

ID: `2026-11-15-the-reset-the-goodbye-dm-is` · Status: current

**Decision.** The goodbye DM is one Discord embed, not a wall of text: title "You were one of the first settlers", the plan's intro as the description, the game's gold, a short-named field per feat (empty ones skipped, inline when short) and a last "Your creatures" field cut to Discord's field limit with "and N more". All embed limits are enforced and tested; no `content` text; `allowed_mentions: { parse: [] }` and escaping kept. The body has the shape of a stored post so the release's sender takes it as is. The "A new valley" card keeps only look B (the level reset's card with the quiet bonfire above the words); A and C are removed.

**Reasoning.** Misa (2026-11-15): "I agree with your picks though the DM needs to be an embed since it's just a massive unorganized wall of text right now." The embed groups the same content by feat. Look B was the lead's pick, which he agreed with.

## 2026-11-15: Art glows use the game's rarity colours

ID: `2026-11-15-art-glows-use-the-game-s` · Status: current

**Decision.** Art that shows a rarity (the sealed gear crate's seam glow, its open light column, the reveal bursts in `valley-forge-crate`) uses the game's own rarity colours: common `#a8a8b8`, rare `#4da3ff`, epic `#ff6fbf` (with their lighter text tints), so the epic glow is the game's pink-violet, not a plain purple.

**Reasoning.** The valley request said "purple" for epic, but players already read rarity from the labels' colours; one colour per rarity across the game keeps the reveal readable. The valley session agreed (2026-11-14).

## 2026-11-15: [Misa] The Forge interior keeps one look for now

ID: `2026-11-15-the-forge-interior-keeps-one-look` · Status: current

**Decision.** The Forge's interior (`valley-forge-interior`) has one look, the level-3 sandstone and timber, at every Forge level for now. A per-level interior, following the five shared looks in `docs/design/art-levels.md`, comes later.

**Reasoning.** Misa took the suggested pick on the release board (2026-11-14, relayed by the release coordination session): ship one interior first and grow it with the levels later.

## 2026-11-14: [Misa] One coordination session, one release board, one merge queue

ID: `2026-11-14-one-coordination-session-one-release-board` · Status: current

**Decision.** One session, "Game feature release coordination", coordinates the combat, valley, housing and art sessions. It writes no features. It keeps the release board for Misa (`https://claude.ai/artifact/MHj3WxFCUVv6jT71xDGsHW`: what needs him across all sessions, the merge queue, the road to release, one block per stream) and republishes it when something changes. It runs a merge queue: combat's playtest polish (#136), then one valley PR, then housing (#133); after each merge the next session merges `main` and resolves its conflicts before Misa sees its PR. Sessions report to the coordinator by cross-session message and open small PRs often. Housing merges switched off and stays off for the combat and valley release. The road to release is: empty the queue, the valley UI must-fix list (Misa's gripes with the Expedition and Forge screens), a staging playtest with both reworks on, the reset, the switches on.

**Reasoning.** Misa had lost track of what four long sessions were doing and which PR to merge next. Most of both reworks was already on `main` behind switches, but there was no shared picture (`docs/progress.md` described 2026-11-06, each session kept its own list for him) and the three open branches no longer merged cleanly with each other (combat and valley 5 files, valley and housing 9 including the migrations, combat and housing 3). One board and a fixed merge order fix both.

## 2026-11-14: [Misa] One coordination session, one release board, one merge queue

ID: `2026-11-14-one-coordination-session-one-release-board` · Status: current

**Decision.** One session, "Game feature release coordination", coordinates the combat, valley, housing and art sessions. It writes no features. It keeps the release board for Misa (`https://claude.ai/artifact/MHj3WxFCUVv6jT71xDGsHW`: what needs him across all sessions, the merge queue, the road to release, one block per stream) and republishes it when something changes. It runs a merge queue: combat's playtest polish (#136), then one valley PR, then housing (#133); after each merge the next session merges `main` and resolves its conflicts before Misa sees its PR. Sessions report to the coordinator by cross-session message and batch work into as few PRs as the queue allows. Housing merges switched off and stays off for the combat and valley release. The road to release is: empty the queue, the valley UI must-fix list (Misa's gripes with the Expedition and Forge screens), a staging playtest with both reworks on, the reset, the switches on.

**Reasoning.** Misa had lost track of what four long sessions were doing and which PR to merge next. Most of both reworks was already on `main` behind switches, but there was no shared picture (`docs/progress.md` described 2026-11-06, each session kept its own list for him) and the three open branches no longer merged cleanly with each other (combat and valley 5 files, valley and housing 9 including the migrations, combat and housing 3). One board and a fixed merge order fix both.

## 2026-11-09: [Misa] Valley building levels share one look per level

ID: `2026-11-09-valley-building-levels-share-one-look` · Status: current · Supersedes: `2026-11-09-building-level-art-keeps-its-level`

**Decision.** Every valley building goes through the same five levels: Humble (raw logs, rope, packed earth), Settled (planks, red-brown shingles), Stone (cut stone, slate, black iron), Valley (teal-and-cream banners, brass lamps) and Crystal (glowing valley crystal, gold trim). Each level's materials come from one shared palette, `concepts/valley-tiers.ts`, so a level looks the same on every building, and level 1 is humbler than the old glow art. Each building keeps one canvas for all five levels (Bonfire 64x56, Forge 56x60, Signpost 64x56, Paddock 64x64, School 64x64), with the art on one base row. The rules are in `docs/design/art-levels.md`.

**Reasoning.** Misa (2026-11-09): buildings should get "better, not just more decorative", may change material as they level, and need "a common motif between buildings of the same level", like "how Clash of Clans brings a new look with each new town hall level"; he agreed to the Paddock's taller canvas. One canvas per building means one map footprint and one scene placement for all its levels.

## 2026-11-06: The reset: no warning post, the wipe runs when Misa asks, no server rank or bosses in the record [Misa]

ID: `2026-11-06-the-reset-no-warning-post-the` · Status: current · Amends: `2026-11-06-the-reset-settlers-appear-on-every`

**Decision.** Misa accepted the reset plan (`docs/design/reset.md`) with the lead's picks, and three changes:

- **No warning post from the game.** Misa tells players himself, then asks an agent to do the wipe; the agent opens the PR that turns the switch on and Misa merges it.
- **The record keeps nothing per server**: no Boss Rank, no bosses beaten.
- **The one-time card in the game stays**, for players who open it without knowing what happened. There is no Discord post.

The lead's picks that stand: the wipe waits at most 24 hours for the goodbye DMs; the name kept is the display name on the switch day; a Monday is the best switch day; and the earlier technical calls (record in the live game only, private notes left out, no double leet pay, save before wipe, DM to everyone once, a name check before cross-server use, anonymous usage counts kept).

**Reasoning.** Misa, 2026-11-06: "Let's go with your recommendation but not have any warning. I'll just communicate it myself and ask you to do the wipe. Combat is getting reworked so no need to store the server rank or boss info. 13 I suppose it's good to have that kind of a message if players open the game but don't know what's up."

## 2026-11-06: The settlers' record keeps eight feats; firsts on the server are read by catch date [Misa]

ID: `2026-11-06-the-settlers-record-keeps-eight-feats` · Status: current · Amends: `2026-11-06-the-reset-settlers-appear-on-every`

**Decision.** The settlers' record keeps each player's creatures (species, nickname, level, shiny, catch day, quirk) and exactly eight feats: deepest dungeon depth cleared, the creature lines they were first on the server to catch, blueprints owned, creatures owned, highest level creature (with its name), total creature levels, best Crafting level (with the creature's name) and best Explorer rank (with the creature's name). "First on the server" is read from catch dates, not `server_firsts`: per line, the creature with the earliest `caught_at` (starters and dev-tool creatures excluded) credits its owner, named by the line's first form. Details in `docs/design/reset.md` section 1.

**Reasoning.** Misa, 2026-11-06: "Let's only keep a handful", listing these eight, and "check this by catch date because some of them show weird due to evolutions". Creatures are never deleted outside the staging dev tools, so every catch date is still there. Deepest depth comes from cleared runs because `dungeon_progress.depth` holds the next depth unlocked.

## 2026-11-06: The reset: settlers appear on every server, each player gets their record by DM, and a hidden trace of who was there is kept [Misa]

ID: `2026-11-06-the-reset-settlers-appear-on-every` · Status: current, amended by `2026-11-06-the-reset-no-warning-post-the`, `2026-11-06-the-settlers-record-keeps-eight-feats` · Amends: `2026-11-06-the-settlers-record-lives-in-a`

**Decision.** Misa's answers on the reset plan (`docs/design/reset.md`):

1. **Settlers can appear on every server**, not only their own (Misa: "nice lore, though whatever is technically the easiest would be best"; one archive for all servers makes this no harder). Before settler names and nicknames are used anywhere, an agent reads the list once and Misa can strike any name.
2. **Each player gets their record as one Discord DM, not in the game.** Sent on the switch day from the same snapshot that is archived, so the DM says exactly what is kept. It goes to every player once, also to those with reminder DMs off: it is a one-off goodbye Misa asked for, not a reminder kind. A player whose DMs are closed simply does not get it. The DM keeps to Discord's 2,000-character limit (feats and the most notable creatures, then "and N more"), escapes markdown and sends `allowed_mentions: { parse: [] }`. The server wipes once its DMs are sent or after a time limit, so a stuck DM never blocks the reset.
3. **A trace of which player was there is kept but shown to no one.** The record keeps a keyed hash (HMAC) of each Discord ID, never the ID. Later, when players get an identity in the game, a returning settler can be matched to get a pioneer tag, and the record can grant a future house decoration. The HMAC key is a Worker secret that must never be lost or rotated, or the link breaks.

**Reasoning.** Misa, 2026-11-06: "1 B since it's nice lore", "DM it to each player on Discord but not in game", "Let's keep a trace that which player was there but we don't have to show it to anyone. Later, when we give players themselves an identity, we can attach a pioneer tag to them or something. It can also grant a future house decoration." The name check covers the one new risk of option 1: text typed for friends reaching strangers.

## 2026-11-06: Overnight sessions: quiet until news, then one message with every open question [Misa]

ID: `2026-11-06-overnight-sessions-quiet-until-news-then` · Status: current

**Decision.** In overnight or unattended sessions, agents send no message for a CI check or a routine notification; they write only when there is news. When every background job has finished and nothing is left but waiting, they send one message that repeats every open question, numbered, each with a line of context and the agent's pick. The questions go in the message itself, not only in `for-misa.md`. The retro's other five proposals were also accepted: a port check for v1 content, `pnpm scalars` in the implementer's finish list, both sides' rows when merging date-keyed tables, GitHub REST instead of GraphQL in cloud sessions, and a test from old state for dev tools (`docs/retros/2026-11-06-combat-v2-phase4-5.md`).

**Reasoning.** Misa, 2026-11-06: "remember that I can't open files from my phone. In overnight sessions, repeat all open questions when all background processes have finished and you have nothing to do but wait. It's also not necessary to notify me every time you check CI in an overnight session." On 11-06 he had to ask for the open questions again, because they were spread over several messages and lists.

## 2026-11-05: [Misa] Working rules: scalars best-guess and ask later, invent content for misses, fewer decisions for Misa

ID: `2026-11-05-working-rules-scalars-best-guess-and` · Status: current

**Decision.** Agents move forward on their own and keep Misa's decisions to the large direction.

- **Scalars:** when unsure about a number, take the best pick and ask Misa later whether it is good. Every scalar lives in one place (`RULES`, a data file, `targets.ts`), never copied, so a change he wants in the morning is one edit.
- **Balance misses:** an agent may invent new Knacks, talents and gear lines to work around a miss. Each must add or change a game mechanic or chain off an existing one, not just boost a number, and a review panel judges whether it is fun before it is measured and applied.
- **Direction stays Misa's:** a boss's identity, a new system, or a rule players must learn is a question before acting; everything else is decided, recorded, and listed for him to glance at (`docs/design/combat/for-misa.md`).
- **Procedures are kept as skills** so they are not reinvented: the `balance-miss` skill (`.claude/skills/balance-miss/SKILL.md`) holds this one.

**Reasoning.** Misa (2026-11-05): "if you're unsure about some scalar, just take your best pick and ask me later if it's good. A scalar variable is easier to change if it lives in a single place so if I wake up in the morning and don't like something, there's a good chance we can tweak by changing scalars. … I'm really looking forward to just seeing everything in here making it to the main game so the less decisions I have to make the better, but I do want to control the larger direction. As a tool to work around any misses in balance, you can always invent new knacks, talents and gear lines. Ask a review panel if they seem like fun (add or change a game mechanic or chain off an existing one, not just provide number boosts). … Maintain your own skills or procedures for this type of work so you don't have to reinvent it every time."

## 2026-11-05: [Misa] CI runs the full check; agents push after quick local checks

ID: `2026-11-05-ci-runs-the-full-check-agents` · Status: current

**Decision.** An agent pushes its branch after the quick local checks for what it changed (`pnpm format:check`, `pnpm decisions check`, and the lint, typecheck and tests of the touched package), and lets CI run the full `pnpm check` on the pushed commit. It no longer waits on a 15-minute local `pnpm check` before every push. A red CI run is fixed on the branch before Misa is told a PR is ready.

**Reasoning.** Misa (2026-11-05): "Remember that CI does checks so you don't have to." Local full checks before every push cost a quarter of an hour per small UI round and held pushes back; CI runs the same `pnpm check` on every PR head anyway. This amends the CLAUDE.md line "Push after the checks pass" for the push itself; nothing reaches `main` without CI green, since Misa merges only green PRs.

## 2026-11-03: [Misa] Valley art goes straight onto the valley branch, not through main

ID: `2026-11-03-valley-art-goes-straight-onto-the` · Status: current

**Decision.** Art for the valley prototype goes on the branch `claude/valley-art`, cut from the valley branch (`ccr-93a1de17-yutb1a`), and the valley session merges it in. It is not opened as a PR to `main`; it reaches `main` with the valley's own PR. The art session never pushes to the valley branch itself, and keeps the art library rules (sets in `concepts/`, `pnpm art library`, the review page).

**Reasoning.** Misa (2026-11-03): "Let's try to get stuff into the valley branch under the radar, without having to make merges into main in between." Three art PRs in one day (#120, #122, #123) each waited on a merge to `main` before the valley could use them, and #122 was merged while more work was being added to its branch.

## 2026-11-03: Sprites up to 128 wide; free backdrop art may have no outline

ID: `2026-11-03-sprites-up-to-128-wide-free` · Status: current

**Decision.** Sprite data may be up to 128 pixels wide (still at most 64 tall; `MAX_WIDTH` and `MAX_HEIGHT` in `sprite-data.ts`). Free art with no `k` key in its palette skips the lint's outline rule, so a sky or other backdrop needs no ink pixels; any sprite that has `k` must use the shared ink, and every other kind still needs it. The valley sky strip (`valley-sky`) is 128 x 40 and tiles sideways; its `seam` variants show the join inside 64 pixels.

**Reasoning.** The valley session asked for a sky strip that runs edge to edge without a visible repeat (Q50). 64 pixels repeats twice across a phone at 3x and shows the same hills; 128 does not. The 64 cap was only a sanity guard on data size, and one 128 x 40 strip costs nothing to draw. The outline rule forced 7 stray black dots into the first sky; a backdrop has no outline to draw.

## 2026-11-01: [Misa] Retro 2026-11-01: group behaviours before naming, a name-blind parity digest, and agent workflow fixes

ID: `2026-11-01-retro-2026-11-01-group-behaviours` · Status: current

**Decision.** From the retro of combat v2 phase 3 (`docs/retros/2026-11-01-combat-v2-phase3.md`), Misa accepted:

- **Proposal 2, group by behaviour, always** (Misa: "we should constantly keep identifying similar behaviours and grouping them together; two or more effects can be pretty different in power if we tweak a few parameters"): `grammar.md` "Naming" makes it the rule before any naming and for every new piece of content, and the lab report gains a "Similar behaviours" section that lists the groups each run.
- **Proposal 6:** the lab's parity digest ignores display names, so a rename never moves it.
- **Agent workflow fixes** ("anything that was a problem with working with agents should also be fixed"): briefs and `.claude/agents/implementer.md` say to run `pnpm check:changed` as a background job and wait on its log, to work only inside the worktree, never to use a bare `git stash`, to commit only on the worktree branch, and to stop rather than loosen a threshold (the agent file said "never commit", against every brief); `CLAUDE.md` says to run `pnpm decisions fix` after editing a topic file outside the Edit tool (proposal 5); `pnpm worktrees:clean` gets an option to unlock and remove finished agents' worktrees (proposal 8).

Not taken: proposal 7 (icon briefs; Misa: "just iterative"). Proposals 1 and 3 were not named.

**Reasoning.** Each change removes a cause of rework seen in that session.

## 2026-10-31: [Misa] Valley places: glow on the ground, day and night; posters for each place's own screen

ID: `2026-10-31-valley-places-glow-on-the-ground` · Status: current · Amends: `2026-10-31-the-lead-agent-owns-art-direction`

**Decision.** Of the three directions for the bonfire, the School, the weekly visitor and the Market (map landmarks, posters, night glow), Misa loved the night glow's style but asked for a version that stands on the valley's tiled ground and a daytime version of the same assets. That version (`valley-glow` in the art library) is the direction for places in the valley (2026-10-31): each place is a standalone sprite with a transparent background, its light falls on the surrounding tiles as stepped rings, and one drawing carries two palettes, night (main) and `day` (the same pixels recoloured, lights out and the spill rings mapped to grass). The poster style (`valley-posters`, 64x24 banners) heads each place's own screen, as banners head expedition destinations. The map-landmark set stays in the library for reference.

**Reasoning.** Misa: "I love the style of night glow but I'm not sure if its emphasis on a night sky will work when these sprites will be essentially sitting on a tiled backdrop where the background is... ground." Standing the places on the ground keeps the glow and fits the valley's tiles; one drawing with two palettes gives the valley a day and night look for no extra art.

## 2026-10-31: [Misa] The lead agent owns art direction; the valley moves toward the expedition map's art

ID: `2026-10-31-the-lead-agent-owns-art-direction` · Status: current, amended by `2026-10-31-valley-places-glow-on-the-ground`

**Decision.** Misa (2026-10-31): "You are now in charge of our art direction and that it looks awesome." The lead agent decides the look of new art and keeps it consistent: it briefs the drawing agents, reviews every piece in the art studio (`docs/design/art-studio.md`) before Misa sees it, sends back what does not read, and brings Misa real choices (variations side by side) rather than single drafts where the direction is open. Misa's verdicts on the art review page are final for each piece. On the valley (the prototype's map art is a placeholder): "I'd like to go more in the direction of our existing artwork in the expedition map, the expedition 'posters' and the expedition destination map markers. Don't feel the need to mimic a style: be brave and try some variations and ask me which one I like best." The first round draws the bonfire, the School, the weekly visitor and the Market in three directions (map landmarks, posters, night glow) for Misa to choose from.

**Reasoning.** Misa reviews art rather than drawing it; one owner who checks every piece against the same standard keeps the game looking like one game, and choices side by side are quicker for him to answer than a single draft followed by rounds of notes.

## 2026-10-31: After the combat and valley reworks the game resets; today's players become the pioneering first settlers **[Misa]**

ID: `2026-10-31-after-the-combat-and-valley-reworks` · Status: current

**Decision (Misa, 2026-10-31).** When the combat rework (combat v2) and the valley rework are both done, the game resets. Before the reset, each player's accomplishments and creatures are recorded and kept, and they become content later: today's players are the mystical pioneering first settlers. This answers the migration questions: no server keeps its Boss Rank (every server starts the track at slot 1), and existing gear is not converted or rerolled (it goes with the reset).

**Reasoning.** Misa's plan: "I plan on recording each player's current accomplishments and creatures down somewhere, using them as fuel for content later on (they are the mystical pioneering first settlers) and resetting the game." A reset spares combat v2's phase 6 a migration of ranks and gear lines priced for the old rules, and turns the old world into lore instead of a balance problem.

## 2026-10-30: Decisions live in topic files, kept in step by pnpm decisions

ID: `2026-10-30-decisions-live-in-topic-files-kept` · Status: current

**Decision.** The single `docs/design/decisions.md` (3,511 lines, 334 entries, about 870 KB) is split into one file per topic under `docs/design/decisions/` (`topics.json` lists them), with a generated `README.md` index of the entries in force. Every entry has a stable ID; a newer entry names what it `Supersedes:` or `Amends:`, and the tool derives the old entry's status and moves superseded entries to the bottom of their file. `pnpm decisions` (`scripts/decisions.mjs`, no dependencies) lists, searches, shows, adds (`new`), repairs (`fix`) and checks (`check`, in CI and `pnpm check`). A PostToolUse hook runs `fix` after every edit in the folder; a Stop hook asks once when a branch changes code without recording a decision or progress. The old file is a fixed stub; `pnpm decisions migrate` moves entries a branch added there before the split (it reads the branch's side during a merge conflict, asks for a topic per new entry, applies edits to old entries unless both sides changed them, and restores the stub). `legacy.json` freezes the hashes of the 334 migrated entries so migrate can tell an untouched entry from an edited one.

**Reasoning.** The file had outgrown any agent's read: the file reader stops at 2,000 lines, so "start with decisions.md" gave the oldest entries, and nothing told a reader which of them had been replaced. Topic files keep a task's reading to one area; the index (about 27 KB, titles only, no links or IDs) is the map. Deriving IDs, statuses, order and the index makes the format impossible to drift, and CI turns the convention into a check. A database was considered and rejected: decisions must travel with the code in the same PR, unmerged branches must not leak decisions, and a hosted store would add a service and a credential. Old citations ("decisions.md 2026-10-24, <title>") are left in place; `pnpm decisions show "<title>"` resolves them.

## 2026-10-28: Content changes are not held back by existing rolls; modifiers, luck and fading debuffs

ID: `2026-10-28-content-changes-are-not-held-back` · Status: current

**Decision (Misa).**

- **Change freely.** Misa may change, remove or add any content at any time. A removed or changed modifier line on an existing item or creature is replaced by a fresh random roll; a new line just enters future rolls. Players expect changes; be fair, but don't let old rolls slow progress. (Also a standing rule in `CLAUDE.md`.)
- **Luck is welcome.** Chance-based modifiers stay, and most effects may be luck-based; deterministic rhythms are an option. P-04 still keeps a creature's main job certain.
- **Debuffs fade over time** (Mired loses stacks), and bosses may cleanse them, announced at round start, so a debuff creature has to keep working and its effect does not last the whole fight.
- **Same effect, same name** also between talents and gear lines (a gear line is one modifier on an item); a talent and a gear line of the same name add up.
- **Build a first batch** of the modifier and talent library (`docs/design/combat/modifiers.md`) into the lab and the wiki; Misa filters later.
- **New ideas:** Cull (a hit that leaves a foe below a small share of its HP defeats it) and killing-blow triggers (for example more loot for the raid). Cover gets a cap (an intercepted hit needs none, since the Guard still takes it).

## 2026-10-18: Part 2 meets the dungeon paths (merging main #32 into #35)

ID: `2026-10-18-part-2-meets-the-dungeon-paths` · Status: current

The dungeon paths (PR #32) were merged to `main` first; this is how part 2's work was carried into them so nothing either side meant is lost.

- **Weather in every room.** The map run's base input carries Kind Rain, Morning Haze and Bramble Season (`skyRunFields`), so every room built from it (`buildRoomInput`) heals, hazes the leftmost creature and reflects as part 2 built them. A row reordered at the camp hazes its new leftmost creature.
- **Position lines and sets in the run's row, kept after the camp.** The run state gains `seats` (by creature id: the slot before its place and the weather are known, and its gear fold's kit, frozen when it joined). The row is folded with its places at the start (`seatedRow`: `placeSlots(..., 'line')`, then the weather), and again at the end of every camp act, after a swap or a reorder (`reseat`), so the position lines and gear sets see the new neighbours. Gear stays frozen from the start, as the paths decided: the kits are the gear the creature wore then. Only a creature whose max HP the new place changes (a Lantern bearer's gift, Heart of the row) gets a new max, and its carried HP is capped at it; the others keep the max of their last fight. A run stored before seats keeps every slot as it was (the camp only reorders). Tests: `apps/worker/test/dungeon-camp-seats.test.ts`.
- **XP bars.** Main's "just gained" highlight and part 2's kinds live together: the gained part is the kind's bright colour, the part before it the kind's shade (`--xp-<kind>-shade` in `tokens.css`).
- **Fixtures.** The dungeon fixtures were re-captured from the server (part 2's new abilities are in every reply's ability names); the capture's random creature ids were mapped back to the ones the client tests name.
- **Sim.** The legacy digest was re-pinned (see `legacy-unchanged.test.ts`): Bait earned and raids won are the same. The gear share study's test now measures three servers, not one: with one, a lone min-maxer's share swung with whichever creatures stood in its top three (61% at week 20, 20% at week 30 for the test's seed), which the merge's different dice exposed.

## 2026-10-16: Misa's answers to the review page's last questions

ID: `2026-10-16-misa-s-answers-to-the-review` · Status: current · Amends: `2026-10-16-misa-s-second-round-on-the`

- **Dismantling takes a little time** (Commons in bundles of up to 5 in 15 minutes, a Rare 1 hour, an Epic 2 hours; may grow longer later) and gives both Crafting XP and creature experience, like any Workshop job: downtime work for idle creatures. The **refund does not depend on the dismantler's Crafting level**, so one master crafter is not the only creature worth using; the "Tinker's eye" gear line is dropped for the same reason.
- **Treats stay simple:** no treat item to stockpile or spoil. When sending a creature on a trip, into the dungeon team or onto a Workshop job, one toggle "Pack a treat (N Bait)" doubles the experience that activity gives that creature. Raids take no treats. Nothing to hoard, nothing to expire, one line of UI.
- **Wild Omens: yes**, from Boss Rank 10, one a week, shown a day ahead, never in a Festival week.
- **Workshop odds: numbers up front** (they depend on the blueprint, its well-thumbed marks, the crafter's Crafting level and the Reach chosen; the server sends the final numbers).

## 2026-10-16: roll out fast, balance at the end; slot ladder, golden talents, the weather calendar

ID: `2026-10-16-roll-out-fast-balance-at-the` · Status: current

- **Rollout:** the revamp ships in quick succession (several PRs within about a day), not as long-lived releases. Interim states that feel off between two steps are acceptable; balance passes for raids and dungeons happen once the systems are in place, aimed at the final state.
- **Gear beyond percentages:** yes. The first gear release includes one position-based line (for example "stronger when a Guard stands beside it") as well as the characterful lines (Hunter, Unbothered, Lingering).
- **Weather forecast:** today's and tomorrow's Boon and Omen are shown. In the living room they live on a clickable wall calendar or weather window that pops out of the background, animates and reacts to hover or tap, and now and then shows a speech bubble like the creatures do, as a quick glance at the game's state.
- **Golden talents (1 in 20):** a golden talent is about 1.5 times a normal one (roughly a tier III gear line, a few percent of power). Every later duplicate of the line rolls a new talent and can Teach it, so any creature can still reach a golden talent; nobody restarts a creature for it.
- **Unlock ladder:** Scarf at creature level 7, Charm at 13 (evolution stays at 15), talent slot 3 at 25, so a creature has something to look forward to every few levels (`gear-and-creatures-v2.md` 9.3a).

## 2026-10-16: Misa's second round on the revamps: weighted slot pools, training by activity, Boons and Omens

ID: `2026-10-16-misa-s-second-round-on-the` · Status: current, amended by `2026-10-16-misa-s-answers-to-the-review` · Amends: `2026-10-16-misa-s-answers-to-the-systems`

1. **Slots: Hat, Scarf, Charm** (Cape kept as a possible future slot). Slots are **not** locked to one kind of stat: each slot's roll pool is **weighted** toward its theme (Hats lean to attack, and so on) and may roll other lines too. A few lines are **exclusive** to one or two slots (Path of Exile style: only boots, rings and amulets roll movement speed), so players know where to hunt for them. Charms are **not** role-locked as a rule; role-locked items may exist, but the interesting choice is finding the item with the right lines for a particular creature.
2. **Gear upgrades (+1 to +5) go away.** An item's level is fixed when it drops or is crafted.
3. **Items remember who crafted them and when** (creature and date), for the "this item is mine" feeling and any future gifting.
4. **Dismantling** may have a small random range, improved by the creature's Crafting level, and may take time. Workshop odds need not be fully shown; showing them is fine.
5. **Training by activity:** creatures gain experience from expeditions, the dungeon and raids, with limited activity slots making the player choose who goes where; Bait becomes treats that speed it up. Every 10 levels there is a gate, but not one that demands a deep dungeon from a low-level creature: materials at least.
6. **Both branches of a line can be owned:** keeping a duplicate is a fourth duplicate choice when the player does not yet have that line's other branch.
7. **Boons and Omens:** positive effects are Boons, negative ones Omens. They change at the **daily reset**, so a well-planned raid can hit bad weather part way through the weekend and players adapt. They may also touch expeditions and the dungeon, and grow stronger at high raid ranks.
8. **Process:** Misa reviews the gear modifier list and creature talents and choices (all modifiers, example talents, and why each choice is meaningful) as an artifact before they are built. Gear and creatures are the foundation; raids and dungeons are rebalanced around them afterwards with the curve scalars.
9. **A reference-games log** records what we draw inspiration from, what we looked into, and what works for this game and what does not (`docs/research/reference-games.md`). The Bazaar is added as a key reference.

## 2026-10-16: Misa's answers to the systems review (they replace parts of its proposals)

ID: `2026-10-16-misa-s-answers-to-the-systems` · Status: current, amended by `2026-10-16-misa-s-second-round-on-the`

Answers to the ten questions in `docs/design/systems-review.md`. Where they differ from the review's proposals, these win.

1. **Three gear slots**, each with its own job and roll pool (not three generic slots).
2. **Gear's share of power depends on the stage of the journey:** early power comes mostly from creatures; as creature growth slows or caps, gear becomes the way to grow. No single target share.
3. **Fight-triggered modifiers come later.** Ideas for that design space: modifiers that depend on or are boosted by the creatures next to the wearer, its row, its distance from the edge; set bonuses; chance-based effects whose chances grow with item level and rarity (Path of Exile and ARPGs as references).
4. **No rerolls, and nothing that only improves an item without risk, for now** (future design space). The crafting loop: find or craft an item with rolled modifiers; a bad one is dismantled in the Workshop for a fraction of its cost, shown up front as a range (for example 2–4 scrap). Dismantling gives the creature Crafting XP and a small chance to learn the item's blueprint; extra finds of the same blueprint stack a small chance of crafting a higher-rarity version. Higher-rarity crafting is gated by Crafting level. **Enchanting is dropped** until the crafting loop is settled.
5. **Existing gear is converted, not necessarily 100% fairly;** refunding it as scrap and other materials is fine.
6. **Duplicates become a choice:** teach a talent (or a meaningful skill), fuse, or release. Release pays something other than Bait if it fits better (lead's call).
7. **Evolution:** no de-evolve or re-evolve; evolved forms are rare or absent in the wild; two sequential evolutions (base, first, final) are welcome for depth. Training should become more than "spend Bait, level up at once", and fusion must stay meaningful.
8. **Weekly boss rules: yes**, as weather, omens or boons, with plenty of variety, allowed to be extreme at high raid ranks, and possibly affecting dungeons and expeditions too.
9. **Spare Essence goes into advanced features**, not training: gear crafting, and later dungeon choice rooms ("spend 20 Essence to enter this room").
10. **No levels past 30** for now.

Also asked: whether using a supply is loosely net positive (not every time; randomness is fine).

## 2026-10-16: Misa's direction after the raid retune: supplies now, a systems review, then gear and creature revamps

ID: `2026-10-16-misa-s-direction-after-the-raid` · Status: current, amended by `2026-11-04-a-depth-choice-before-a-run`

Misa's answers on the progression overview (the forecast page for PR #24), recorded as decisions:

1. **The week-2 wall for casual-heavy servers stays** (about 39% finale wins in week 2, about 50% in weeks 2–5, then 60–70%).
2. **Ranks 10 and up are checked only in long simulations**; that is enough, because the game will change a lot in the coming weeks.
3. **A dungeon depth picker** (choose the depth, with a likelihood-of-success hint like the raid's) comes later, after the reworks.
4. **Supplies:** no more buying them with Bait. They come as rewards instead (a guaranteed one from the daily dungeon, better tiers deeper), and crafting them in the workshop should be a real, interesting option, with more scrap to make it possible.
5. **Gear rework, genuinely exciting:** gear levels that raise stat caps; modifiers, more of them on higher rarities; every piece rolls differently, so there is a reason to chase the perfect roll; "gear identities", where the pool of possible rolls is limited by something such as the gear's element, slot or the role that can wear it.
6. **Currency sinks belong in the crafting and gear rework:** spending spare currency on crafting should feel like a lottery worth joining because the rewards are exciting.
7. **Collection pacing gets a plan:** are new catches too fast now; what design space new creatures have; what makes a player with a working max-level trio collect and level more.
8. **Step back before the revamps:** review every system, its currencies, rewards and interactions, what each system is for and whether that identity is good, and learn from games with similar systems. "Let's not be afraid of tearing down what we've built in order to make something better." This is `docs/design/systems-review.md`; Misa reviews it before anything is built.
9. **Priority:** the gear and creature revamps come first, after the systems review.

## 2026-10-13: Compendium contradictions resolved

ID: `2026-10-13-compendium-contradictions-resolved` · Status: current

The compendium author listed twelve places where content, glossary and design docs disagree (`docs/compendium/README.md`, "Known contradictions"). Fixed now, with the code as the judge:

- **Ember burrow page** (`journal.json` `ember-ash-burrow`) said "the next day". The mechanic, Warm Glow, is an in-fight boost for a few rounds, so the page now says that, with no numbers.
- **Daily dungeon design** said "Thorns: guards reflect" and "3 and 7 days in a row". Thorns makes the foe turn the first reaction of each round back on the team (as `room-modifiers.json` has it), and the streak pays on the 3rd and 7th day of each 7-day cycle (`RULES.dungeon.streak`). The doc now says both.
- **Gear design** said about 12 bases and 8 enchants (shipped: 19 and 9), and listed raids, the dungeon and Festivals as blueprint sources. The code (`gear-grants.ts`, `rollBlueprint`) grants blueprints only from expedition claims, expedition push-on rewards and the welcome kit. The doc now says so. Side effect found: the glossary says Festival gear is "crafted only from Festival blueprints", but nothing grants one yet. Left for Misa to decide.
- **Storm Ridge odds:** the schema falls back to `RULES.expeditions.defaultOddsBp` when a place has no block, so behaviour was always defined and the sim was tuned with it. Nothing records an intent to omit it, so the place now has an explicit block with the default values. No behaviour change.
- "Row" against "zone" in raids is not a contradiction: zones are rows.
- Still open: 3 (Festival residents text), 4 (night hours), 6 ("Very risky" wording), 12 (enchant costs).

A new test, `packages/game/test/compendium.test.ts`, fails when shipped content has no compendium entry.

## 2026-10-13: Expeditions v2 merged into the daily dungeon branch

ID: `2026-10-13-expeditions-v2-merged-into-the-daily` · Status: current

Both branches started from the same base, so the merge kept the work of both (rules, glossary, analytics events, sim modules and targets, tests). Nothing was re-tuned: a combined balance pass comes later.

- **Migrations.** 18 is the daily dungeon's (the expeditions branch had an empty placeholder there) and 19 is expeditions v2. The latest schema version is 19 (`LATEST_SCHEMA_VERSION` in `apps/worker/test/helpers.ts` is the one pin). A database at 17 runs 18 then 19; staging, which already has 18, runs only 19 (the migrations touch different tables, so order does not matter for the data). `undoExpeditionsMigration` removes only version 19 and `undoDungeonMigration` only version 18; `undoGearMigration` runs both. `dungeon.test.ts` has a test for both paths.
- **Analytics.** Every event kind of both sides is kept (the dungeon's `dungeon_run` and `dungeon_reward`, the expeditions' push-on, journal, explorer rank, familiarity and slot events). `props_json` stays capped at 1536 characters.
- **Weekly special.** `weeklySpecialFor` uses `weekIdFor`, so it turns over at the raid week start (Monday 13:37 guild time), not at midnight; a test pins the minute. Expeditions has no daily keys, so `gameDay` was not needed there (the Moonlit Reef's night window is a time of day, not a day key).
- **Dungeon on expeditions.** Dungeon parts and gear still go through `grantOnce` (the expeditions change only added supplies to a grant, which a dungeon grant leaves empty). A creature that is away on an expedition may still run the dungeon; the test now sends a v2 trip.
- **Sim.** One run models both: the economy plays trips (with supplies and push-on choices) and the dungeon day. 47 targets (33 base, 4 dungeon, 10 expeditions). On the full run (seed `leet`) 44 pass and 3 fail: setup credit share 13.9% (needs 15%; it already failed on the expeditions branch), the lowest creature's share of contribution 0.598 (needs 0.60) and Crafting level at day 30 of 7 (needs 4 to 6; the dungeon's scrap adds to what trips already brought). The sim test timeout is 120 s because a tiny run now plays 60-week sims with both models.
- **Client stopgaps (until the UI task).** `startExpedition` sends the v2 body (the Tidepools; "basic" supplies mean none, "good" and "great" buy that tier of Lure). The gear view parser leaves supply craft jobs out of the Workshop list, and accepts the `dungeon` grant source (a dungeon drop would otherwise have made the whole gear view fail to parse). No new screens.

## 2026-10-13: Roadmap reorder, crafting direction, production may change freely (Misa)

ID: `2026-10-13-roadmap-reorder-crafting-direction-production-may` · Status: current · Amends: `2026-10-13-roadmap-after-m6`

- **Order:** how to play, then gear and crafting, then expeditions v2, then the daily dungeon, then analytics reports. The analytics **event log** ships with how to play so data builds up early; the reports and the `OPS_TOKEN` secret come later.
- **Gear becomes crafting:** dismantle into parts, upgrade, improve, craft from blueprint drops, enchant. Creatures get long **downtime jobs** and crafting skills that level very slowly, for the idle RPG pillar. Slow gear at first is fine. Sketch in `design/gear.md`.
- **Production:** players know the game is in development and progress may be wiped. Ship features when ready, including before the weekend raid test. Agents still never wipe data on their own; that is Misa's call.
- **Beta badge:** a small "beta" superscript on the Leet Creatures title.
- **Expeditions v2 review** happens in a shared, commentable doc; the repo copy is updated from it when Misa is done.

## 2026-10-13: Roadmap after M6 (Misa)

ID: `2026-10-13-roadmap-after-m6` · Status: current, amended by `2026-10-13-roadmap-reorder-crafting-direction-production-may`

Misa set the forward plan, recorded in `docs/roadmap.md` with design docs for each bigger item:

- **Analytics and reports:** agents need tools to understand how players play and whether the game is balanced.
- **How to play,** with clickable tags: "the roles and elements are not intuitive".
- **Daily dungeon:** solo, server-simulated, played back as if live, no real-time backend.
- **Gear:** "absolutely".
- **Expeditions v2:** something players "get better at"; a proposal first, then Misa adds his ideas.
- **Polish and upkeep:** yes.
- **WebSocket push:** interesting.
- **More content:** eventually.
- **Swap requests:** not a priority.

## 2026-10-10: Game rules from the research review

ID: `2026-10-10-game-rules-from-the-research-review` · Status: current, amended by `2026-10-13-expeditions-v2-spec`

Misa reviewed the research defaults (`docs/research/`). **[Misa]** on all of these:

- **Reactions:** each element leaves one visible mark on the target (for example "Soaked"); the matching element consumes the mark for the payoff. One mark at a time, no hidden gauges.
- **Turn order:** always shown as a portrait strip above the row; only 2–3 orderings across all bosses. To be judged in play.
- **Absent players:** signed-up players who don't show up still take part, so the server's raid power doesn't drop. Their creatures are auto-placed. Their finale ability is **not** weakened: every ability has a **default firing time** in the fight, and an absent player's ability fires at that time. A present player may fire theirs whenever they choose. They still get the base reward.
- **"First on server":** a title goes to everyone who gets the item or creature **from the same drop instance** (for example two players who both receive an ultra-rare from one boss kill). No 7-day co-discoverer window.
- **Expeditions:** 2–3 slots plus a free recall that pays out partial rewards.
- **Shinies:** cosmetic only, no power.

## 2026-10-10: Name and tone

ID: `2026-10-10-name-and-tone` · Status: current

**Decision.** The game is called **Leet Creatures** **[Misa]**. The game stands on its own: creatures, art and mechanics are not built around leet or tech humour. Leet is the currency source; light references are fine **[Misa]**.

<!-- Superseded entries below: kept for history, no longer in force. -->

# Superseded

## 2026-11-09: Building level art keeps its level 1 canvas

ID: `2026-11-09-building-level-art-keeps-its-level` · Status: superseded by `2026-11-09-valley-building-levels-share-one-look`

**Decision.** Each valley building's art for levels 2 to 5 is drawn on the canvas size of its level 1 (the Bonfire: its level 2, `bonfire-grand`), keeping the parts the game depends on (the School's door and bell cupola, the Paddock's roam rectangle, the hearth's seats) pixel for pixel; tests check the School and the Paddock. Levels are listed per place in a concept set's `levels`, and `pnpm art levels` draws each place's progression into `docs/art/levels/`. Concept sets `valley-levels-bonfire`, `-forge`, `-signpost` (with the unbuilt Market), `-paddock` and `-school`.

**Reasoning.** The same canvas needs no new map spot, button, name plate or scene placement, so the valley session can wire a level by swapping the sprite name. The cost is that the tightest canvases (the Paddock, the School's side wing) grow only a little; a bigger canvas is Misa's call, since it moves the map layout.
