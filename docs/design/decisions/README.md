# Design decisions

This folder holds the project's design decisions, one file per topic. Read this index first, then only the topic file or files your work touches.

## How to use it

Look things up:

- `pnpm decisions list --topic <topic>` lists a topic's current entries.
- `pnpm decisions search <regex>` searches titles and bodies.
- `pnpm decisions show <id or heading text>` prints whole entries.

Record a decision:

- Run `pnpm decisions new --topic <topic> --title "..." [--supersedes id] [--amends id] [--misa]`, then write the body (`**Decision.**` and `**Reasoning.**`).
- Or write a `## YYYY-MM-DD: Title` entry by hand at the top of the topic file and run `pnpm decisions fix`.
- `fix` sorts the entries, fills in IDs, derives statuses and rewrites this index. CI runs `pnpm decisions check`.
- Game-feel decisions confirmed by Misa carry **[Misa]** in the title.

The old `docs/design/decisions.md` is now a stub. A branch that still has entries there runs `pnpm decisions migrate`.

## Direction and process

[direction.md](direction.md): Roadmap calls, Misa's standing direction, naming and tone, content policy, how agents and Misa work.

- 2026-11-22 Agents commit as the owner \[Misa\]
- 2026-11-22 Squash merges only: the PR title and description are the commit \[Misa\] (amended)
- 2026-11-15 The reset: the goodbye DM is an embed, the new-valley card is look B \[Misa\]
- 2026-11-15 Art glows use the game's rarity colours
- 2026-11-15 \[Misa\] The Forge interior keeps one look for now
- 2026-11-14 \[Misa\] One coordination session, one release board, one merge queue
- 2026-11-09 \[Misa\] Valley building levels share one look per level
- 2026-11-06 The reset: no warning post, the wipe runs when Misa asks, no server rank or bosses in the record \[Misa\]
- 2026-11-06 The settlers' record keeps eight feats; firsts on the server are read by catch date \[Misa\]
- 2026-11-06 The reset: settlers appear on every server, each player gets their record by DM, and a hidden trace of who was there is kept \[Misa\] (amended)
- 2026-11-06 Overnight sessions: quiet until news, then one message with every open question \[Misa\]
- 2026-11-05 \[Misa\] Working rules: scalars best-guess and ask later, invent content for misses, fewer decisions for Misa
- 2026-11-05 \[Misa\] CI runs the full check; agents push after quick local checks
- 2026-11-03 \[Misa\] Valley art goes straight onto the valley branch, not through main
- 2026-11-03 Sprites up to 128 wide; free backdrop art may have no outline
- 2026-11-01 \[Misa\] Retro 2026-11-01: group behaviours before naming, a name-blind parity digest, and agent workflow fixes
- 2026-10-31 \[Misa\] Valley places: glow on the ground, day and night; posters for each place's own screen
- 2026-10-31 \[Misa\] The lead agent owns art direction; the valley moves toward the expedition map's art (amended)
- 2026-10-31 After the combat and valley reworks the game resets; today's players become the pioneering first settlers \[Misa\]
- 2026-10-30 Decisions live in topic files, kept in step by pnpm decisions
- 2026-10-28 Content changes are not held back by existing rolls; modifiers, luck and fading debuffs
- 2026-10-18 Part 2 meets the dungeon paths (merging main #32 into #35)
- 2026-10-16 Misa's answers to the review page's last questions
- 2026-10-16 roll out fast, balance at the end; slot ladder, golden talents, the weather calendar
- 2026-10-16 Misa's second round on the revamps: weighted slot pools, training by activity, Boons and Omens (amended)
- 2026-10-16 Misa's answers to the systems review (they replace parts of its proposals) (amended)
- 2026-10-16 Misa's direction after the raid retune: supplies now, a systems review, then gear and creature revamps (amended)
- 2026-10-13 Compendium contradictions resolved
- 2026-10-13 Expeditions v2 merged into the daily dungeon branch
- 2026-10-13 Roadmap reorder, crafting direction, production may change freely (Misa)
- 2026-10-13 Roadmap after M6 (Misa) (amended)
- 2026-10-10 Game rules from the research review (amended)
- 2026-10-10 Name and tone

Superseded: 1 entry (see the topic file).

## Platform, data and tooling

[platform.md](platform.md): Hosting, Durable Objects, scheduling, CI and deploys, staging, dependencies, security, database reads, data cleanup, analytics, dev tools, the workbench, player feedback, sockets.

- 2026-12-08 The reset's DMs and archive are crash-safe: the record is stored before the first put and the DM target is found by its hash
- 2026-12-08 The reset's marker and closed state: one kept table, the marker written inside the wipe
- 2026-12-08 The reset is wired: SETTLERS_RESET arms it, staging runs it first, production gets combat v2 and the valley
- 2026-11-15 The migration runner reads one row at object start
- 2026-11-15 The reset is built inert: a dry run on staging, a wipe nothing calls, an archive that is not bound
- 2026-11-15 Housing's migration is 68: the valley merged first with 64 to 67
- 2026-11-14 Dev panel: a full-screen layout with sections, and a target player for every per-player tool
- 2026-11-11 Furniture workshop: silhouette variants per form, chosen by the style
- 2026-11-11 Housing content is validated on first use in the worker, not at isolate start
- 2026-11-11 Furniture workshop: sets are styles drawn at load, shipped pixels kept as reasoned overrides and locked
- 2026-11-10 Housing: a bed moves with its sleeper, and the housing content is its own package entry
- 2026-11-10 Housing build, craft and skin answer with what changed
- 2026-11-10 Migrations: applied by recorded version, reserved gaps, never revert the runner
- 2026-11-06 The settlers' record lives in a production archive object, not the public repo, and keeps no Discord IDs (amended)
- 2026-11-06 Dev tools: server managers only, roster presets, creatures-per-player override \[Misa\]
- 2026-11-05 The lab's tests share modules between files, and boss rule measurements live in the report
- 2026-11-03 Raid test bench: the staging raid dev tools become four steps \[Misa\]
- 2026-11-03 The resource library: one data file names every resource
- 2026-10-30 Prettier's cache, and a cleanup script for agent worktrees
- 2026-10-29 CI skips the build and tests for documentation-only PRs
- 2026-10-27 A generated wiki page of the game's configuration
- 2026-10-26 A query plan audit and a day-in-the-life read budget
- 2026-10-26 What the rows_read week taught us (standing principles)
- 2026-10-25 Old game data is deleted once nobody can use it
- 2026-10-25 The raid view stores its readiness bands and teammates' teams (migration 45)
- 2026-10-25 Indexes for a player's recent trips and worn gear (migration 44)
- 2026-10-25 Lounge reads: one-row lounger, XP over the socket
- 2026-10-25 A read budget test and rows read in the ops report
- 2026-10-25 The start-up passes run once per deployed build
- 2026-10-24 Faster lint, a staging check, check:changed and other fixes from the retro
- 2026-10-23 Games migration renumbered to 39
- 2026-10-23 The alarm's cleanup runs once a game day; old dungeon steps are deleted (amended)
- 2026-10-19 Preact 11.0.1; the Workers test plugin stays at 1.4.0
- 2026-10-19 Frontend splits with no visual change (audit F15, F16; Misa approved)
- 2026-10-19 Lantern Cap can drop, mystery line goes away, worker files split (wave 2, worker)
- 2026-10-19 Overnight cleanup after #32 and #35 (the lead's calls)
- 2026-10-18 `pnpm fixtures:capture` and stable fixture ids (roadmap polish item 10)
- 2026-10-17 staging held the first gear v2; rows of that shape are normalised at start, views skip what they cannot read (amended)
- 2026-10-16 Player feedback through `/feedback`, public issues, private screenshots
- 2026-10-15 Staging deploys only on request; main locked against agents
- 2026-10-14 A home-grown component workbench on staging
- 2026-10-13 Cleanup 1: one keyed-action helper and the key namespace rule
- 2026-10-13 Analytics security review fixes
- 2026-10-13 Dev tools: the client panel
- 2026-10-13 Live analysis and live-calibrated sim (`pnpm analyze`, `pnpm sim:live`)
- 2026-10-13 Dev tools: the gate, the dev clock and where forced state lives (amended)
- 2026-10-13 Analytics phase 2, server side: rollups, guild directory, ops report (amended)
- 2026-10-13 The game day resets at 13:37, not midnight
- 2026-10-13 Analytics event log (step 1 of `design/analytics.md`)
- 2026-10-10 Per-guild timezone
- 2026-10-10 Alarm safety net without cron (for now)
- 2026-10-10 Validation library
- 2026-10-10 Frontend stack
- 2026-10-10 Staging environment (amended)
- 2026-10-10 Scheduling in Helsinki time (amended)
- 2026-10-10 One Durable Object per Discord server
- 2026-10-10 Hosting on Cloudflare, all-in

## Economy and rewards

[economy.md](economy.md): Leet points, Bait, the ledger and spending, economy targets, rewards that cut across features.

- 2026-10-20 Raids harder for the tick economy; steeper fusion; early gear at a lower level
- 2026-10-20 Economy targets, tested exactly
- 2026-10-15 the Bait allowance and leet bonus ship
- 2026-10-15 a player journey simulator, and the planned Bait allowance (amended)
- 2026-10-13 Combined balance pass (gear, dungeon and expeditions v2 together) (amended)
- 2026-10-10 Leet points table (amended)
- 2026-10-10 Leet sync status visible to players
- 2026-10-10 Real leet points
- 2026-10-10 Ledger and spending
- 2026-10-10 Leet points to Bait conversion (amended)

## Creatures and progression

[creatures.md](creatures.md): Catching, pity, species, evolutions, levels and XP, training, talents and the Talent Book, fusion, ribbons, creature lore.

- 2026-11-02 Combat v2 storage (phase 4, slice 2): the saved Knack and the v2 Talent Book
- 2026-10-30 \[Misa\] Requested art is kept in an art library until content uses it
- 2026-10-30 Concept art runs ahead of content, drawn with the art studio (amended)
- 2026-10-28 Ribbons and medals on the creature card
- 2026-10-26 A private note per creature
- 2026-10-25 Evolution short of Essence shows on the creature page
- 2026-10-20 Fusion goes up in points, slowly at the top (amended)
- 2026-10-19 Every evolve goes through the evolve screen; a data table panel (wave 7)
- 2026-10-19 Every XP multiplier multiplies, and one rule in `xp-boost.ts` pays and explains every gain
- 2026-10-18 Second forms for the six other evolving lines: every line grows two ways (amended)
- 2026-10-18 Branch evolutions built: Sunfawn and Ohmouse, Keep is live (amended)
- 2026-10-17 creature page v3 is the live page; rarity colours and creature rarity borders (amended)
- 2026-10-17 creature page v3 (design round, workbench only): slots, bottom drawer, no forward-looking text
- 2026-10-17 the creature page replaces "More"; text pass on Creatures, gear and Workshop (amended)
- 2026-10-17 the creature card is small, "More" holds the rest, and the Creatures tab has find and filter (amended)
- 2026-10-17 creature levels halved at the switch to training by activity, Bait refunded
- 2026-10-17 new-species pity: after 60 dry rolls a species the player lacks; a creature at least every 10 rolls
- 2026-10-17 Creatures B built: training by activity, treats, ribbons (migration 30)
- 2026-10-16 Creatures A built: talents, the duplicate choice, the Talent Book, lures and fewer catches (migration 28) (amended)
- 2026-10-16 fewer organic catches and Bait-crafted lures; treats as a checkbox; no catch-up bonus; lean UI
- 2026-10-11 Creature lore, visual briefs, traits and personality quirks
- 2026-10-11 Ladder feel accepted (Misa)
- 2026-10-11 Progression, phase 2 (worker and client) (amended)
- 2026-10-11 Progression, phase 1 (rules, content, simulator) (amended)
- 2026-10-11 Progression decisions (Misa) (amended)
- 2026-10-10 M2 collection on the server (implementation choices) (amended)

## Combat engine and balance

[combat.md](combat.md): The shared combat engine, abilities, statuses, elements, the balance simulator, balance passes, and combat v2 in the lab.

- 2026-12-02 A stored fight keeps which creatures are shiny, so fights and replays draw Shiny colours
- 2026-12-01 One playback path for stages, rooms and replays; How to Play draws the real components
- 2026-11-16 A playing stage's window is the boss's full length; the lock and the reveal follow it
- 2026-11-16 Stages 1 and 2 play as they happen: the stored stage is revealed round by round, no new timer \[Misa\]
- 2026-11-15 Raid replays play at the live finale's pace, fixed \[Misa\]
- 2026-11-14 Boss animations: lances pass through the whole column; the aim is the board's highlight, no triangle \[Misa\]
- 2026-11-14 Rename: the Mire debuff is Bogged Down, the Mire mark is Mired \[Misa\]
- 2026-11-14 A live finale started off the calendar is on from its real start in the Raid view
- 2026-11-14 Raid seats are never moved: stage 1 widens the board instead of compacting it
- 2026-11-14 Boss move animations: five phases, motion by shape, art by boss look (amended)
- 2026-11-09 Finale actions stay as they are until the playtest; Rally unchanged; six icons accepted \[Misa\]
- 2026-11-06 Finale actions measured: none dominates, Rally is worth about nothing, and picking the best action changes nothing at three players or more
- 2026-11-06 Combat v2 goes live with the valley rework in one reset \[Misa\]
- 2026-11-06 Talents' raid share back in band: Opportunist +50%, Steady Rhythm without its crit bonus
- 2026-11-06 \[Misa\] Fizzle becomes a telegraphed boss move: immune to reactions every second turn
- 2026-11-06 Lab gate: dead Knacks are read on the track's weekends too
- 2026-11-06 Combat v2: Cool Head turns a spared crit into a Sure Crit
- 2026-11-06 Combat v2 second answers: answers by Knack id, Pin Down, Backlash, Aftershock, and what stays one-answer
- 2026-11-05 Combat v2: the track's tuned table reaches slot 24
- 2026-11-05 \[Misa\] Combat v2 balance pass: slots 3 and 5 eased, Determination 15% a stack, Night Watch on Hearthshell, the casual miss kept
- 2026-11-05 Lab foe questions test the game's v2 dungeon foes again
- 2026-11-05 Combat v2 phase 5 step 5: the gate report and known misses (amended)
- 2026-11-04 Combat v2 phase 5 step 3: the dungeon over days in the lab
- 2026-11-04 \[Misa\] Combat v2 phase 5: weekly players replace 3 in 10, and Misa's server mix
- 2026-11-04 \[Misa\] Combat v2 small raid parties: curve only, no mechanics
- 2026-11-04 Combat v2 phase 5 step 2: player habits in the journey simulator
- 2026-11-04 Combat v2 phase 5, slice 1: the path's weekend plays the game's raid rules (journey.ts)
- 2026-11-04 Combat v2 phase 5 plan: extend the lab's path into the v2 journey simulator; the valley keeps the roster and economy
- 2026-11-03 Golden v2 talents read from the line book, numbers x1.25, flags unchanged
- 2026-11-03 Culling Strike stays as an enabler: in one line's pool per role and per element, never buffed for its solo value \[Misa\]
- 2026-11-02 Combat v2 engine slice 1: carry keyed by creature key, board events beside the log, live actions as one boost or cut each
- 2026-11-02 Combat v2 phase 4 plan: the game plays v2 behind a staging flag, rules version stored per week, run and fight
- 2026-11-01 \[Misa\] Combat v2 icons: shapes, the sword, the Store box, claw Pincer, Leap as a chain
- 2026-11-01 \[Misa\] Combat v2 names: a card never shares a move's name (Full Sweep), Barrage and Leap are both keyword and shape word, the Puddle Imp asks for a Guard
- 2026-11-01 \[Misa\] Combat v2 move library: a themed name per behaviour and element, the behaviour fixed
- 2026-11-01 \[Misa\] Combat v2 rule changes from the names review: Mired fades every round, Swarm is a Scatter, Back-most is the last to act
- 2026-11-01 \[Misa\] Combat v2 names, batches 3 and 4: keywords, rule cards, and moves named by shape and target (amended)
- 2026-10-31 \[Misa\] Combat v2 names, batch 2: talents
- 2026-10-31 \[Misa\] Combat v2 names, batch 1: Knacks and families
- 2026-10-31 Combat v2 content as data: a separate game entry, the resolver beside the engine, cards as operations
- 2026-10-31 Talent share: three raid-heavy talents cut, the raid share measured on 40 seeds
- 2026-10-31 Combat v2 engine port: v2 beside v1, whole inputs, parity by a result digest
- 2026-10-31 Phase 1 passes with the casual metric at 1.41; 1.5 stays a target for the balance phase \[Misa\]
- 2026-10-31 Phase 1 gate: five intended answers fixed, and four Knacks given a real use (Catch the Bolts, Night Watch, Cool Head, Twin Strike)
- 2026-10-31 Slots 1 and 2 field stage 1 lines; the mixed server fields the written answer that suits it
- 2026-10-31 Combat v2: Knack usage is read within the form
- 2026-10-30 Ownability reads the valley's launch coverage per line; a festival prize is never ownable
- 2026-10-30 A boss's tool line must be ownable at the week its slot arrives (the roster comes from the valley) (amended)
- 2026-10-30 Luck is a build: crit builds, crit charges, boss crits and evasion \[Misa\]
- 2026-10-30 How the boss track is tuned: welcome boss, tool by card strength, a 60% first-weekend aim (amended)
- 2026-10-30 The boss track is tuned against a roster profile the valley will supply (amended)
- 2026-10-30 The combat lab runs on every core, with a speed budget
- 2026-10-29 The lab's raid roster levels follow Boss Rank
- 2026-10-29 Measure HP removed; rule cards ask before they require
- 2026-10-29 Raid tuning aims at success tiers and robustness (amended)
- 2026-10-29 Opt-in harder raids belong to the endgame
- 2026-10-29 Combat v2 balance pass against the real bosses
- 2026-10-29 Raid losses: mixed servers should feel them; measure HP left
- 2026-10-29 Combat v2 raid boss HP grows with the number of players (amended)
- 2026-10-28 Announced random attacks; dungeon clear target; the camp stays
- 2026-10-28 A well-prepared raid team should usually win
- 2026-10-28 Combat v2 content direction: raids hyper-focused, dungeons all-round
- 2026-10-28 Random talent rolls stay situational
- 2026-10-28 Talent strength is a share of the team's result
- 2026-10-28 How strong a talent should be (amended)
- 2026-10-28 Armour per species; talents go into the line's book automatically
- 2026-10-28 Armour works for every creature; the first talent batch is in the lab
- 2026-10-27 Combat v2: which talents can appear on which creatures (amended)
- 2026-10-27 Combat v2: Knacks grow on evolution, talents by line, golden stays golden
- 2026-10-26 Combat v2: Knacks for every species, talents by role (panel 2) (amended)
- 2026-10-26 Combat v2: Misa's answers to the first panel
- 2026-10-26 Combat v2 is designed in a lab before it touches the engine
- 2026-10-22 Guards have a reach
- 2026-10-20 Riposte stops the boss's turn; Mire passives in every fight
- 2026-10-19 The element chart is content, and a mark can have several triggers
- 2026-10-19 Serpentine, dodge, status effects and Mire
- 2026-10-19 `fight.ts` split into modules (B13 step 2); Lantern Light lengthens basic abilities too
- 2026-10-19 The simulator picks second forms like players, and the legacy digest is retired
- 2026-10-18 Engine and test cleanup from the audit (E2 to E7, E9, B13 step 1) (amended)
- 2026-10-16 groundwork built: the modifier sheet in the engine, the Guard's shadow line, fight-scored power
- 2026-10-15 Guard follow-ups: one pick rule, healing credit, the client reads the fight's Guard
- 2026-10-15 boss and foe abilities only ever target living creatures
- 2026-10-13 Scalars registry and patch notes draft (balance loop, parts 1 and 3)
- 2026-10-11 Crits, boss crits, knockouts and guards measured (study, nothing switched on)
- 2026-10-11 Crits are in; progression proposal
- 2026-10-11 Ability weight, defence and luck (Misa)
- 2026-10-11 Creature abilities, phase 2 (server and client)
- 2026-10-11 Creature abilities, phase 1 (content, engine, simulator, pity) (amended)
- 2026-10-11 Second balance tuning pass (amended)
- 2026-10-10 First balance tuning pass (amended)
- 2026-10-10 Balance simulator (M3b) interpretations (amended)

## Weekly raid and live finale

[raids.md](raids.md): Raid schedule, parties and joining, bosses and the raid curve, the live finale, raid board and summaries, raid Discord posts.

- 2026-12-06 The fight keeps its phone size; the grow-to-fill switch is gone
- 2026-12-02 The finale reveal is a moment on the Arena, and the Log is in player words
- 2026-12-01 The wide raid layout is centred as a pair; a cut seat drops its Knack line
- 2026-12-01 The raid canvas tightens its gaps, then puts the boss beside the board in a landscape window (amended)
- 2026-12-01 The raid canvas fits a phone without scrolling or panning (amended)
- 2026-11-24 The raid board is centred; a board too wide for the screen opens centred unless your column would be off screen
- 2026-11-17 \[Misa\] Raid screen picks: own seat plates, phone card first, stage rewards when the replay ends
- 2026-11-16 The raid screen is a canvas behind combat v2 (client build) (amended)
- 2026-11-04 Combat v2 dungeon runs read no weather at all \[Misa\]
- 2026-11-04 Combat v2 kill bonus doubled to two epic and four rare pieces \[Misa\]
- 2026-11-04 Combat v2 phase 5 answers in the game: the small boss, threshold payouts, the kill bonus and no fight weather (amended)
- 2026-11-04 Combat v2 phase 5 answers: small parties fight a smaller boss, rewards at HP thresholds with a big kill bonus, no weather in fights \[Misa\] (amended)
- 2026-11-03 Combat v2 arenas: how the piece, the seats and the spare are built (amended)
- 2026-11-03 Combat v2 arenas: each boss defines one player's piece; the board repeats it per player with one spare until stage 1 \[Misa\]
- 2026-11-03 Combat v2 replays keep no Pause or 2x \[Misa\]
- 2026-11-03 Combat v2 bots and the gate run (phase 4, slice 6): v2 guests, the raid-weekend dev tool and one stat calculation (amended)
- 2026-11-03 Combat v2 raid weekend (phase 4, slice 3): the grid, the stored shapes, the live finale's replay and the open calls
- 2026-11-02 Combat v2 raids: players lock when stage 1 begins; no weather in v2 fights until phase 5 \[Misa\]
- 2026-10-31 Breakwater joins Tidal Colossus from its second lap, beside Slippery \[Misa\]
- 2026-10-31 Lucky Strike goes on the Storm Sovereign and Slippery on the Tidal Colossus, from their second lap
- 2026-10-31 Lucky Strike and Slippery both go on raid bosses \[Misa\] (amended)
- 2026-10-31 Mixed servers are tuned too; Determination on from the second lap, capped at +25%; a track strip, and no boss is called a wall \[Misa\] (amended)
- 2026-10-30 Thornmother is a deliberate wall at the end of the first lap \[Misa\] (amended)
- 2026-10-30 Raids are tuned on damage potential; young servers ramp in; Determination built but off \[Misa\] (amended)
- 2026-10-30 Festival weeks pause the boss track; no rank ease \[Misa\]
- 2026-10-30 A failed raid boss returns next week; raids measure HP removed \[Misa\] (amended)
- 2026-10-29 The raid is defending the valley, with a battleground per element
- 2026-10-26 Raid results show real damage and a separate score
- 2026-10-26 Raids: join until the finale; new servers start at Rank 1
- 2026-10-26 The raid board is live over the sockets
- 2026-10-26 Raids: you join by placing; no auto teams (amended)
- 2026-10-24 Creature names on the raid board, and a tiny HP bar in the raid
- 2026-10-24 No acting order under the creatures
- 2026-10-24 The raid party sits dead centre on a wide screen
- 2026-10-24 The barrier is a hexagon that spills around the foe
- 2026-10-24 The barrier is shimmering triangles; the track points at this round (amended)
- 2026-10-24 A barrier over the foe, a track of rows, the boss in the middle (amended)
- 2026-10-23 Themed boss attacks in pixel style, the countdown track, quieter marks (amended)
- 2026-10-22 Four looks for the move track; the boss's attacks fly (amended)
- 2026-10-22 The boss's move track, and fixed places for buffs and debuffs (amended)
- 2026-10-22 The live finale is pushed over the live socket
- 2026-10-22 The live finale plays about three times slower
- 2026-10-20 The raid summary, round two, and the Find components (amended)
- 2026-10-20 The raid summary ships: scoreboard first, with the boss header (A plus B) (amended)
- 2026-10-19 Raid summary mock-ups for Misa to pick, workbench only
- 2026-10-18 Raid posts are embeds that sum up the raid
- 2026-10-18 The fight uses the board's rows (issue #29)
- 2026-10-18 Auto-joining creatures are on the board; teammates can move an away player's creatures (issue #29) (amended)
- 2026-10-16 the raid curve replaces 1.4^rank; every server starts at rank 1
- 2026-10-15 the raid finale pays a reward slot: gear (pre-upgraded by rank) or a blueprint
- 2026-10-15 rank-gated boss moves, more boss attacks, and two targeting options that punish setups
- 2026-10-15 an open raid week is declared again when the difficulty rules change
- 2026-10-15 Misa's answers on the retune: floors, overtime, the Wyrm, and the Guard reworked
- 2026-10-15 the raid retune: attack patterns, phase floors and enrage (how it is built)
- 2026-10-15 Raid page feedback (phone test): boss card holds only the boss
- 2026-10-14 The creature picker's effect preview is behind `SHOW_PICKER_EFFECTS`
- 2026-10-14 A player could have four creatures on the board (bug and repair)
- 2026-10-14 Raid Roster: you bring the creatures you place (amended)
- 2026-10-14 Raid UX pass 2, slices 8 and 9 (placement cues, influence, the shared `affects` helper)
- 2026-10-14 The raid stage is a lane grid, like the placement board
- 2026-10-14 Raid board tiles, sit-out removal
- 2026-10-14 Raid UX pass 2, slices 4, 6 and 10 (stage head, glossary, finale row, coach mark) (amended)
- 2026-10-14 Raid neighbours stop at row edges
- 2026-10-14 Raid phases end at a floor, and bosses enrage when time runs out (amended)
- 2026-10-13 UX pass 1, Raid tab (R1 to R6, approved by Misa) (amended)
- 2026-10-11 Content-paced rounds, smooth effects and a boss telegraph \[Misa\] (amended)
- 2026-10-11 Slower, readable fights, a round intro and a hidden jackpot \[Misa\] (amended)
- 2026-10-11 Pre-fight countdown, Auto fire preferences, tap fix \[Misa\]
- 2026-10-11 Live stage as rows, abilities on the creatures, Auto fire toggle \[Misa\] (amended)
- 2026-10-11 After-action card (implementation choices) (amended)
- 2026-10-11 Pinning the raid-post channel from the Activity
- 2026-10-11 Misa's answers after testing M4 and M5 on staging
- 2026-10-11 M5a live finale server (implementation choices) (amended)
- 2026-10-11 Live finale over short polling first (amended)
- 2026-10-10 Discord raid posts (amended)
- 2026-10-10 M4 raid server (implementation choices)
- 2026-10-10 Live finale time and length (amended)
- 2026-10-10 No raid sign-up; parties of up to 15 (amended)

Superseded: 2 entries (see the topic file).

## Daily dungeon

[dungeon.md](dungeon.md): The daily dungeon: paths, rooms and rare rooms, the camp, the Undercroft, foes, its screens and payouts.

- 2026-12-06 The Cave tray folds to a handle where the map does not fit; the switch is gone
- 2026-12-03 The cave mouth stands above the map box so Enter keeps its 44 px tap
- 2026-12-02 The Cave map never scrolls: it turns across in short landscape windows; a taste switch folds the tray on phones (amended)
- 2026-12-01 The Cave holds still under a drawer; its walls stand at the map; no second camp fire
- 2026-12-01 The Cave's camp, pack and depth open as drawer steps
- 2026-11-20 The Cave canvas: native drag for the Undercroft, a held answer, art taken from the library set (amended)
- 2026-11-20 \[Misa\] The Cave as a place: the map is the scene, drag the Undercroft on a phone, a one-row tray before a run
- 2026-11-06 Combat v2 dungeon: Puddle Imp, Ash Sprite and Bog Toad ask their questions
- 2026-11-05 \[Misa\] The Undercroft curve stays; the skill tree and gear are the tools past depth 40
- 2026-11-05 Combat v2 dungeon XP: about 120 a run, a step at each landmark; more gear \[Misa\]
- 2026-11-05 Combat v2 dungeon depth picker built: any unlocked depth, progress only at the current depth (amended)
- 2026-11-04 \[Misa\] Combat v2 dungeon baseline: easier base floors, a steeper Undercroft
- 2026-11-04 \[Misa\] Combat v2 dungeon rewards and XP grow with depth, the Undercroft alike (amended)
- 2026-11-04 \[Misa\] A depth choice before a run, with reward scalars (amended)
- 2026-11-04 Combat v2 dungeon measures in the lab: safe gain, the descent choice, a four-slot team
- 2026-11-04 \[Misa\] Dungeon direction: an easy base dungeon, a hard Undercroft, the descent is the choice
- 2026-11-04 \[Misa\] Combat v2 Undercroft descent revives knocked-out creatures
- 2026-11-02 Daily dungeon on combat v2 (phase 4, slice 4): the rules version in the run, fighters frozen at the start, what a v2 room folds in
- 2026-10-22 Foe move lines say what a move hits; "Charged:" replaces "announced a round ahead"
- 2026-10-22 Molten Shell is a frequent partial Backlash, not a rare full reflect (replaces the reflective shield above)
- 2026-10-22 The dungeon's reflect is split in two: spiky armour (Thorns) and a reflective shield (Molten Shell). The raid is unchanged (amended)
- 2026-10-22 Rare rooms: one roll, one pool
- 2026-10-22 A curse is a keepsake with a curse effect, and the Sealed Vault doubles everything material
- 2026-10-22 Four more mystery rooms (Training Post, Crystal Hollow, Cursed Idol, Hungry Door), curses, and one rule for rare rooms (amended)
- 2026-10-22 The Sealed Vault, a rare mystery room that marks the fights ahead, and a generic room badge on the map (amended)
- 2026-10-22 Sealed Vault and the other rooms merged: one rare roll for all three rare rooms (amended)
- 2026-10-21 The dungeon pays experience per room a creature stood in, and the end screen recaps it
- 2026-10-21 The Blue Chasm, a rare mystery room with a treasure shown first (amended)
- 2026-10-21 The keepsakes get a locket and a velvet canvas; the canvases reach further under the picture
- 2026-10-21 The run strip's pack is a backpack, and the keepsakes get their own panel (amended)
- 2026-10-21 At the camp a tap shows the creature; only a drag moves it
- 2026-10-20 The dungeon card is where the team gets ready (the creature configurator), and one gear list
- 2026-10-20 The daily dungeon pays more, and its choices pay more again (B-024)
- 2026-10-20 Mire content: Old Bogback, the bog foes, Muddy and the Sunken Fen (slice 5b)
- 2026-10-18 The dungeon results screen, reworked
- 2026-10-18 The camp's row can be rearranged on the entry's board, and a recruit can be placed in the same act (amended)
- 2026-10-18 The dungeon map goes downward; the page follows the run
- 2026-10-18 Dungeon terminology: room vs floor
- 2026-10-18 A fallen creature gets back up on the way down into the Undercroft (B-021)
- 2026-10-18 The Undercroft (a deeper, optional level) and the carved door
- 2026-10-18 The daily dungeon becomes a path on a daily map (camps, keepsakes and a pack) (amended)
- 2026-10-15 Dungeon fight feedback: bigger team tiles, a longer room intro, no spoiled round count, traits on the stage
- 2026-10-15 the dungeon's pre-run screen is one card (amended)
- 2026-10-15 the dungeon setup opens with the player's last team
- 2026-10-15 Dungeon team board and Recommended (amended)
- 2026-10-14 The daily dungeon always acts left to right, and the order is shown (amended)
- 2026-10-13 UX pass 1, Dungeon (less text, no ability picks) and glossary copy (amended)
- 2026-10-13 Dungeon days never go backwards, and push-ons use their stored odds
- 2026-10-13 Daily dungeon: one row, a constant stage and a fuller end report (Misa's playtest) (amended)
- 2026-10-13 Daily dungeon foe sprites and How to play section
- 2026-10-13 Daily dungeon v1 (client) (amended)
- 2026-10-13 Daily dungeon v1 (engine, content, server and balance model) (amended)

## Expeditions and weather

[expeditions.md](expeditions.md): Trips, supplies, the world map, the send flow, rank gifts, Boons and Omens weather.

- 2026-10-22 Desktop Expeditions map: full width until a place is chosen, the panel runs the wizard
- 2026-10-21 The Trips view is a world map (amended)
- 2026-10-21 The bag may overflow; a full bag warns where you set off
- 2026-10-21 "Pack a treat" is a pixel switch row
- 2026-10-21 One line per supply, its strength word anchored to a reference trip
- 2026-10-21 Supplies are explained by tier words and a boost bracket, never by counts (amended)
- 2026-10-21 Richer rank gifts, and "Set out with" on the claim screen
- 2026-10-21 Send screen polish (supplies step and the expected-haul summary)
- 2026-10-20 The send screen picks supplies from the Workshop grid (amended)
- 2026-10-20 A deeper-area find is the deep species 20% of the time (was 35%)
- 2026-10-20 The lantern gets a bonus deep creature roll
- 2026-10-20 A recall pays explorer XP too
- 2026-10-20 Expedition trips pay in ticks (amended)
- 2026-10-20 Push-on extra time starts at the decision
- 2026-10-18 Weather numbers a player can read
- 2026-10-18 The last three weathers are live: Kind Rain, Morning Haze, Bramble Season
- 2026-10-18 The trip result screen, and Teach goes to the Talent Book
- 2026-10-17 Boons and Omens built: the valley's weather (migration 31) (amended)
- 2026-10-16 supplies cannot be bought; the dungeon drops one on every run; crafting is how you choose
- 2026-10-13 UX pass 1, Expeditions: rank-up gifts, no chances on screen (amended)
- 2026-10-13 The slot wipe spares finished trips (Misa)
- 2026-10-13 Expeditions v2 client (banner cards, send flow, push-on, journal) (amended)
- 2026-10-13 Expeditions v2 numbers set by simulation (amended)
- 2026-10-13 Expeditions v2 spec (Misa) (amended)

## Gear, crafting and the Workshop

[gear.md](gear.md): Gear items, lines and sets, crafting, dismantling, conversions, the bag and the item picker.

- 2026-11-06 Three-piece sets on combat v2 and Deep Tracks \[Misa\]
- 2026-11-06 \[Misa\] Gear and cards: Lingering and three lines retired, weak lines buffed, Shake It Off and Wither accepted
- 2026-11-06 Combat v2 gear slice 4: triggers, auras and three-piece sets
- 2026-11-06 Combat v2 gear slice 3: new effects for the cut and condition lines
- 2026-11-06 Combat v2 gear slice 2: the lab plays gear
- 2026-11-06 Combat v2 gear effect lines, slice 1: the sheet and the lines with an existing effect
- 2026-11-05 \[Misa\] Rarity is shown by the frame's shape too, and every item's spoken name says it
- 2026-11-04 \[Misa\] A hidden best-of gear roller: roll X to Y, keep the best N to M
- 2026-11-03 \[Misa\] Element shards differ by shape (Tide drop, Ember flame, Grove leaf, Spark bolt, Mire drip)
- 2026-10-31 Gear in combat v2: talents lead early, a balance mid-game, gear leads the endgame; no slot level requirements; gear alone can build crit \[Misa\]
- 2026-10-31 \[Misa\] Items with no element get an oat-beige coat instead of grey
- 2026-10-31 \[Misa\] Element versions of a shared item get a small element flair
- 2026-10-30 \[Misa\] Every named item has its own sprite; element versions share one, tinted (amended)
- 2026-10-27 Marked items, dismantled as a pile (amended)
- 2026-10-21 the Workshop's supply jobs are one wizard in a drawer; level limits may fold in job pickers (amended)
- 2026-10-21 A found item opens its item card (tap, or hover with a mouse)
- 2026-10-21 "Equip on" shows what is already worn
- 2026-10-20 The item picker does not move gear off another creature
- 2026-10-20 The Workshop's supplies become one compact picker (version C) (amended)
- 2026-10-20 Workshop conversions, Refine and Recycle (amended)
- 2026-10-18 Keeping the gear fold fast
- 2026-10-18 One item grid (amended)
- 2026-10-18 Item grid cells are square
- 2026-10-18 A second tap closes the item details in the picker (amended)
- 2026-10-18 Compare inline on the item card, with a switch (amended)
- 2026-10-18 Chance lines and trigger lines
- 2026-10-18 More gear and modifiers: position lines, one special line per item, and gear sets (amended)
- 2026-10-17 Workshop bag polish (Misa's feedback on the v6 screenshots)
- 2026-10-17 one item-level indicator; item card and compact rows (polish v6) (amended)
- 2026-10-17 items carry base stats; local and global lines; Festival gear is special, not stronger (amended)
- 2026-10-16 Gear B: no free lottery (a craft's scrap follows the item level; a dismantle returns under half; a Reach needs no extra shards)
- 2026-10-16 Gear B built: Reach, dismantle jobs, well-thumbed marks (migration 29) (amended)
- 2026-10-16 Gear A review fixes
- 2026-10-16 Gear A built: Hat, Scarf and Charm, item levels, tiered lines, Equip best, conversion (migration 27) (amended)
- 2026-10-16 top-tier rolls stay at about 1 line in 7
- 2026-10-16 Misa agrees with the podcast's points; Market Day boosts only the day's first crafts (amended)
- 2026-10-16 converted gear matches a fresh drop, and an item needs its level to be worn
- 2026-10-13 Festival gear stays a Festival-only prize (Misa)
- 2026-10-13 Gear numbers set by simulation
- 2026-10-13 Gear and crafting v1 (client) (amended)
- 2026-10-13 Gear and crafting v1 (server and content) (amended)

Superseded: 1 entry (see the topic file).

## Valley Games

[games.md](games.md): The Valley Games events, entries, awards and the Prize Stall.

- 2026-10-24 Valley Games polish: crowding solved at display time, a calm leaderboard, one icon box
- 2026-10-23 Valley Games fit their parent, the Expeditions map's side panel for the leaderboard, one favour line per favour
- 2026-10-23 Three more team events, all played at once: Bucket Brigade, Crate Tower, Kite Flight
- 2026-10-23 Valley Games: no level, a "Good fit" badge, event badges, no auto-entry
- 2026-10-23 Team events are real team sports: Log Carry and Pumpkin Push; Sauna Stack and Shark Relay retired (amended)
- 2026-10-23 No Valley Games results post
- 2026-10-23 Valley Games: three events a day, a bonus event on Wednesdays
- 2026-10-23 Valley Games polish: commentary by priority, paced exits, real finishes, stacks and a relay (amended)
- 2026-10-22 Valley Games on the server: days, auto-entry, awards and the Prize Stall (amended)
- 2026-10-22 Valley Games engine: five kinds, stats against the field, a timeline the client only plays (amended)

## Living room, lounge and Discord

[social.md](social.md): The living room and lounging, the lounge message, Discord DMs and other social features.

- 2026-11-15 A scout pack's housing drop chance scales with its hours
- 2026-11-12 Housing: a ceiling and frame left as built are their starters; only a trim can be None
- 2026-11-12 Ground skins fit room kinds and are owned by rule
- 2026-11-12 Room layers: generated patterns owned by pattern, colour free, stored in the existing columns
- 2026-11-12 Quiet Verge furniture set: tier 2, no element, stone and moonstone, from the Crossroads and the Reef
- 2026-11-11 Housing: tower, balcony, orchard and pond (prices, prerequisites, where they stand)
- 2026-11-09 Housing server: how the rules of the first build read
- 2026-11-09 Player housing: what is built and its standing rules \[Misa\]
- 2026-10-25 Opt-in Discord DMs, derived from the game's tables
- 2026-10-22 Lounging time is stored at every check
- 2026-10-20 Lounging XP, the evening check (amended)
- 2026-10-20 Lounging XP fixes after the first production test (amended)
- 2026-10-20 Lounging with company earns XP; the live lounge goes to production (amended)
- 2026-10-19 WebSocket push for the lounge, as a prototype behind a flag (amended)
- 2026-10-18 The lounge message replaces Discord's launch card
- 2026-10-15 A 45 s living-room refresh while others are present (amended)
- 2026-10-15 A player's living-room spot is stored per player; the client settles conflicts
- 2026-10-14 Living room presence comes from the Discord SDK, not the server (amended)
- 2026-10-14 The living room's lounger and `/api/room` (amended)

## UI patterns and the app shell

[ui.md](ui.md): Navigation and the frame, Home and the notice board, type scale, shared components, look and feel rules that apply across screens.

- 2026-12-06 House looks: readable cutaway that pans, rooms zoom, two drawers on a laptop
- 2026-12-06 The creature page, slot, equip, seat and result taste picks are settled; the switches are gone
- 2026-12-03 Combat audit leftovers: one anvil line, no picker rule sentences, no count over the gear tiles, item step has no title
- 2026-12-03 Scene plates get a 32 px tap box on any pointer; Close replay is the replay's own X
- 2026-12-03 A panel's close-only flag, the picked ring on tray creatures and a bounded place root
- 2026-12-03 House drawers: WizardFooter footers, the valley's creature drawer and sleeper
- 2026-12-03 House beds are seats of the creature tray
- 2026-12-03 One House: the canvas everywhere, one pinned action per step (amended)
- 2026-12-02 One head per step, the item card's gold Equip and a red Dismantle, 44 px on phones
- 2026-12-02 Creature pickers work one way: a tap picks, one right-hand badge, one in-use tick, one picked ring
- 2026-12-02 Canvas drawers in the raid and the Cave show the X, not Back, on a phone's first step
- 2026-12-02 Cave and raid drawers are built one way: actions at the foot, X on a phone, closed states drawn
- 2026-12-02 Fight side elements: centred, pips, overlays above the head
- 2026-12-01 The UX walker photographs every state and checks Misa's layout rules
- 2026-12-01 The House room is filled by the house around it; the cutaway fits by height, never under scale 2 (amended)
- 2026-12-01 Walker leftovers in the raid and Cave: 44 px moves and now line, seats and chips without outlines, wrapped chips apart
- 2026-12-01 One bottom sheet, one close button, one creature tag row
- 2026-12-01 The creature page is one drawer step; its pickers are steps inside it
- 2026-12-01 One look each for picked, drop here and recommended (amended)
- 2026-12-01 A shared 44 px tap box and the scene focus list covers the canvas shell (amended)
- 2026-12-01 One look each for receding and out, as shared tokens
- 2026-12-01 Pickers open as drawer steps inside a canvas drawer, as sheets only from a page
- 2026-11-27 \[Misa\] Reaction partners: dim the rest, partners wear v1's reaction ring
- 2026-11-26 Touching a creature lights its reaction partners, from kits alone \[Misa\] (amended)
- 2026-11-17 The House place is a canvas: the player's house is the scene
- 2026-11-16 \[Misa\] The item tile's slot icon sits beside the level on one bottom strip
- 2026-11-16 \[Misa\] Every picture on a review page enlarges on tap
- 2026-11-15 Misa's Forge picks: plates, whole room, item card beside, full-screen reveal \[Misa\]
- 2026-11-15 The Forge room fills the window: the 128x176 room centred, edges tiled and dressed (two fill variants, A is the pick) \[Misa\]
- 2026-11-15 One cue for every clickable thing in the Forge and on the Signpost map, none for decoration (three variants behind one switch, A is the pick) \[Misa\]
- 2026-11-15 Drawers lie over a canvas place; the scene never moves or rescales, and a drawer's first step has only the X \[Misa\] (amended)
- 2026-11-15 No sheet over a drawer in the Forge: the item card, the dismantle flow, the fire's numbers and the project board's lists are steps of their panel
- 2026-11-15 No focus outlines in art scenes; keyboard focus shows as an in-world cue \[Misa\]
- 2026-11-15 How to play follows the switches: combat v2 sections, then valley sections
- 2026-11-12 The house's night indoors follows the living room's look: graded, not ramped
- 2026-11-11 The postcard follows the phase, lights are data per piece, and one painter stamps every scene
- 2026-11-11 The house is lit by one painter pass, from the living room's phase (amended)
- 2026-11-11 Pixel canvases paint in a layout effect, never after the frame
- 2026-11-11 The Signpost is a canvas: a click on the signpost opens the expedition map, a click on a place opens its scout wizard \[Misa\] (amended)
- 2026-11-11 \[Misa\] A place is a canvas: the scene never scrolls, every action is a click in it, content opens in a left or right drawer holding a wizard (amended)
- 2026-11-11 A valley frame clips instead of scrolling: the HUD's way back never slides off
- 2026-11-10 Housing screen pass: the whole house, build moment, one pinned action
- 2026-11-10 Housing client: the build list is rows of parts, a piece moves by emptying then placing, the overview starts on the core
- 2026-11-10 House scene: canvases at 1x scaled by CSS, yard fixtures, one light
- 2026-11-06 The School's page and a creature's trial reuse the seat cards, the creature list and the rule card
- 2026-11-06 The visitor's page reuses the Workshop's grid, card and drawer
- 2026-11-06 Costs show the resource's icon and a number, never its name \[Misa\]
- 2026-11-06 \[Misa\] One pan hint, the same on every sideways-scrolling map; a popover never opens after a drag
- 2026-11-06 Closing a drawer or popover gives the focus back only to a keyboard user
- 2026-11-05 Dungeon depth picker is a dropdown with the scalars on every row \[Misa\]
- 2026-11-04 Combat v2: a Guard's pulse of protection through the tiles replaces the bracket \[Misa\]
- 2026-11-04 Combat v2 fight visuals: the Guard's burst, and boosts and debuffs as a background pattern \[Misa\] (amended)
- 2026-11-04 Two voices for notes: the Gazette's paper for the valley's stories, the ink Alert for the game (round 23, Q54) \[Misa\]
- 2026-11-03 Combat v2 fight visuals: Misa's picks \[Misa\] (amended)
- 2026-11-03 Combat v2 fight options for Misa: reaction callouts with the hit, colours in the text, crit styles and a buffed mark (amended)
- 2026-11-03 Combat v2 fights made readable: reaction callouts, element-coloured hits, Guard saves, boosts and an optional Knack name (amended)
- 2026-11-03 Combat v2 client, the dungeon's screens: a v2 room on StageV2's single row, foe cards on the map, Out until the camp swaps it, the Knack on the team setup
- 2026-11-03 Combat v2 client, third part: fight playback, the replay, the live finale and the results (amended)
- 2026-11-03 Combat v2 client, second part: the raid tab before and between stages
- 2026-11-03 Combat v2 How to play: six sections beside the shipped set, keyword help from one glossary id
- 2026-11-02 Combat v2 client, first part: the Knack picker and the creature page follow the data
- 2026-10-31 \[Misa\] The fight board shows worn gear, item detail does not
- 2026-10-31 Creatures blink, and shiny creatures twinkle
- 2026-10-31 Creatures wear their gear on their sprite (amended)
- 2026-10-29 The boss is the hero of the Raid screen on desktop
- 2026-10-29 The room's place on desktop is a choice, and two columns are one component
- 2026-10-29 Looks are staging-only until Misa picks one; dungeon map rooms are pixel discs
- 2026-10-28 On desktop the game fills the whole window
- 2026-10-28 One spacing scale inside drawers and sheets
- 2026-10-28 One spacing scale inside popovers
- 2026-10-28 Selecting several is shared
- 2026-10-27 Bulk selection replaces marking
- 2026-10-26 While you were away: missed rewards on the notice board
- 2026-10-25 One bottom bar between the phone and the wide window (prototype)
- 2026-10-25 A fixed top bar on phones, see-through pin shadows
- 2026-10-25 Home board: Journal and Stats off the board (Stats is a Collection place), a How to play pin, flush notices by default, no sway, smaller board text
- 2026-10-24 The new UX patterns, reviewed: one "frame" section in ux-patterns.md
- 2026-10-24 Collection group with the Journal, Settings behind a cog, a creatures notice and a starter pin (amended)
- 2026-10-24 The Journal and the Stats are pinned to the Home board; Expeditions is only the map (amended)
- 2026-10-24 Shell polish: smaller navigation, scroll to top, Bait income in the currency popover, no footer
- 2026-10-24 Home is a page: the Today board, with tilted notices and optional quiet ones (amended)
- 2026-10-24 The dock reaches the bottom edge, and the lounge is a button in the middle (amended)
- 2026-10-24 The phone dock is three group buttons with upward sub-menus (amended)
- 2026-10-24 The main navigation is a dock on a phone and a rail on a desktop, with a HUD on top (amended)
- 2026-10-22 Pixel scrollbars on desktop, the system's own on phones
- 2026-10-22 The Wizard branches, and the dungeon camp runs on it
- 2026-10-21 One creature list for every creature pick
- 2026-10-21 the step-by-step wizard is its own component, not part of the Drawer
- 2026-10-21 One Alert component for notices, warnings and errors; the pack rolls out of the backpack
- 2026-10-21 The configurator on the Raid Roster, gear during a dungeon run, and a font sweep
- 2026-10-20 Configurator buttons in one row; Compare against an empty slot
- 2026-10-20 No "?" on tags, anywhere
- 2026-10-19 The footer and the dev clock are data tables (amended)
- 2026-10-19 The XP bar's look is "grown"; the action button centres its detail
- 2026-10-19 The level tag and the XP bar share one height; the creature page starts like the card; one shared action button (amended)
- 2026-10-19 Round 5 touch-ups: the multiplier tag in plain colours, "Evolve", one-row card button, a tighter Lounging badge (amended)
- 2026-10-19 The creature card is variant E, with the talents one to a row (amended)
- 2026-10-19 Every XP gain is the "Count-up" row, with a treat icon and one multiplier chip (amended)
- 2026-10-19 The type scale one rung smaller (Misa: "smaller everywhere"); creature card variant E in the workbench (amended)
- 2026-10-19 Look and feel pass, six approved changes (type scale everywhere, pixel cards, camp Back, one XP row, rooms recap, reset line) (amended)
- 2026-10-18 UX patterns written down
- 2026-10-18 "Level up!" is the shared XP line's job
- 2026-10-18 Close for the item details, the job result as a picture with one XP component, reasons on the right, Dismantle last
- 2026-10-18 Never stack drawers; one width inside a drawer; the item picker opens with nothing selected
- 2026-10-18 Play-test round 2: one type scale, one pixel font per panel, Equip on, dismantle as badges (amended)
- 2026-10-18 The scroll hint (a reusable building block)
- 2026-10-18 The flip arrows look the same everywhere (amended)
- 2026-10-18 flipping between creatures and items (amended)
- 2026-10-17 How to play pass for the revamp
- 2026-10-17 Item corners everywhere, and tags that explain themselves by context (amended)
- 2026-10-17 creature rarity by name colour; gear rarity by one border (polish v5) (amended)
- 2026-10-17 Accordion rolled out; golden talents shimmer; Talent Book shows states
- 2026-10-17 one Accordion for every expand and collapse (amended)
- 2026-10-15 Tab pips, a saved dungeon team, and the page follows a claim
- 2026-10-14 Counts use a spaced slash ("1 / 3"), never "of"
- 2026-10-14 One slot row (cleanup pass 1, slice 18)
- 2026-10-14 One popover shell (cleanup pass 1, slice 17)
- 2026-10-14 Stylesheet split and colour tokens (cleanup pass 1, slices 10–11)
- 2026-10-11 M6 visual foundation choices

Superseded: 5 entries (see the topic file).

## The valley rework

[valley.md](valley.md): The valley and peaceful systems overhaul planned in docs/design/valley/: job posts, the bonfire, the commons, the Forge loop, gear, trials, the School, the visitor, the economy lab, and Misa's question rounds.

- 2026-12-06 Valley UX audit rule findings, re-checked on current code
- 2026-12-06 The Forge's collect moment: pieces home since the last look, client only (coordinator's pick, Misa delegated 2026-12-06)
- 2026-12-06 Market cart and the Forge being built: A (coordinator's pick, Misa delegated 2026-12-06)
- 2026-12-03 Valley clusters centre on what is drawn; a small tile's select square scales with it
- 2026-12-02 A place's drop rule is one pure table, and the project board has one host
- 2026-12-02 Market dressing and the Forge under construction are drawn, each variant behind one constant
- 2026-12-02 A creature in the Paddock opens its page directly; the Collection list stays quiet
- 2026-12-02 \[Misa\] The valley's four taste picks: pan stops, three-step scouting, the Paddock keeps the Collection, the Signpost's land centred
- 2026-12-01 Taste variations for the place canvases: four switches, defaults picked (VW12, U22, Signpost centring, VL05) (amended)
- 2026-12-01 The Forge has a short-window arrangement; the Fairground show stands on a lawn; board steps keep one Back
- 2026-12-01 Valley UX round: where a drawer shows less, and a gold button is the positive action
- 2026-12-01 One plate format: level and name; the project board is "Project board" everywhere
- 2026-12-01 The Signpost's tools are CanvasTools in the overlay
- 2026-12-01 Errors show in the shared error slot at the Bonfire, Paddock and School
- 2026-12-01 A tray tap opens the creature's card in the right drawer in every place \[Misa\]
- 2026-12-01 A drop on the Paddock's helper spot posts the helper
- 2026-12-01 Places share one look for work-site ground, empty spots and creature shadows
- 2026-12-01 One place layout solver and ground for every place canvas
- 2026-11-23 The Fairground fits a phone: lower grandstand, buttons in a clear band, one-row tray
- 2026-11-20 Fairground: medals behind corner buttons, the Prize Stall and Rules are things in the scene \[Misa\]
- 2026-11-20 Fairground: entering by tap and by drag, the same server action \[Misa\]
- 2026-11-20 Fairground: the live show takes over the picture, standings in the left drawer \[Misa\]
- 2026-11-20 Fairground: direction A, stalls, one scene (Valley Games as a canvas) \[Misa\]
- 2026-11-16 Place scenes scale to fill the window; narrower drawers; item card config props
- 2026-11-16 Bonfire: creatures stand on the ground and a hand can move them (feet under the horizon, no dragging into the sky)
- 2026-11-16 Pre-playtest layout fixes: creature drawer, Paddock row, seat outlines, corner in view
- 2026-11-15 \[Misa\] Every daily place gets the picture layout before release, after the Forge and Expedition are tuned
- 2026-11-15 The Market is a canvas: the stall, the broker, and a building site before it is built
- 2026-11-15 The Paddock is a canvas: the yard is the scene, the gate and each creature are taps, the project in a builders' corner
- 2026-11-15 The School is a canvas: the lectern, the seats and the house are the taps, its project is in a builders' corner
- 2026-11-15 The visitor's stall is a canvas: the visitor and the blueprint to click, a sign while he is away
- 2026-11-15 The Bonfire is a canvas of creatures chilling round the fire, and the project lives in a builders' corner \[Misa\]
- 2026-11-15 The sealed crate's reveal is a modal part of the Forge's art scene, four plays behind one switch
- 2026-11-15 The Forge's rare and epic pieces wait in a sealed crate until opened \[Misa\]
- 2026-11-15 A click on a place opens its real view directly: the Forge interior, the expedition map \[Misa\]
- 2026-11-11 The Forge opens on its outside and goes inside to a workshop of its own \[Misa\]
- 2026-11-11 Scene trees stand on the grass, and the Bonfire's +N more stays above the pinned action
- 2026-11-11 A flat place is built on the ground (stakes, rope, planks, tools), a tall one in poles \[Misa\]
- 2026-11-11 The valley map takes the whole window: the HUD floats over it, and a short window scrolls the map up and down \[Misa\]
- 2026-11-09 The visitor's weekly blueprint may be any existing piece \[Misa\]
- 2026-11-09 A creature's born talent is free \[Misa\]
- 2026-11-07 Step 10c: the month compares against the lab's mixed8-market, the Market the server builds
- 2026-11-07 Step 10b: what the compare cannot judge, and the waiting team order (not changed) (amended)
- 2026-11-07 Step 10b: valley-fresh and the end of the month drop the month's dev triggers and tables
- 2026-11-07 Step 10b: the bots play more like the lab's players, and the month has a stand-in for the human's seat
- 2026-11-07 Step 10b: Master titles warm the Forge's fire (V-COM-13), a step for every five, counted by the daily job
- 2026-11-07 Step 10b: an open project nobody has given to follows the daily weight (a new server's first project is sized for the players it has)
- 2026-11-07 Step 10: the simulated month's stand-ins, flows and report (what the bots do not do, how the numbers are read)
- 2026-11-07 Step 10: the bots play the lab's policies through the server's own code, one shared policy module
- 2026-11-06 Phase 5 step 9b: the School's screens and the trials' screens
- 2026-11-06 Learning on a card costs the School's price times the slot it fills, in Acorns, with the valley systems on
- 2026-11-06 Phase 5 step 9a: the School's teacher and lessons
- 2026-11-06 Trials (step 9c): the boxes, where each ticks, and the ceremony
- 2026-11-06 Phase 5 step 8b: the visitor's screens
- 2026-11-06 The visitor's weekly blueprint is drawn from the craftable bases for now (scouts can find them too)
- 2026-11-06 The visitor prices a piece on its stored item level, and rerolls with the shipped line roller
- 2026-11-06 The visitor's arrival is made by whatever sees him first, and one alarm a week wakes the object for it
- 2026-11-06 Combat v2 and the valley systems together: a knocked-out raider stays paused; presets empty seats
- 2026-11-06 Patchwork pieces built: the plainest piece of the shard's element, Rare at best
- 2026-11-06 Patchwork pieces: blueprints that take any shard, with scrap \[Misa\] (amended)
- 2026-11-06 The Market takes shards of any element, with no cap \[Misa\]
- 2026-11-06 The Market is the second guided project, straight after the hearth (Q48, built) (amended)
- 2026-11-06 Q64 built: the exchange at the Market only, the opening as a paper headline, the lab without an early exchange
- 2026-11-06 The shard exchange opens with the Market, for everyone at once \[Misa\]
- 2026-11-06 Phase 5 step 7: the Market and the broker (a one-shot place, the broker seat, trades inside the pass, the Market's page)
- 2026-11-06 Phase 5 step 6b: the commons on the client (one project board for every place, the give drawer, scaffolding, helpers, plaque, collections, the fire, the grand bonfire, keepsakes)
- 2026-11-06 Phase 5 step 6: the commons on the server (places and projects, gifts, plaque and keepsake, levels bound seats, communal seats, keystones and collections, the fire, the hearth) (amended)
- 2026-11-06 Phase 5 step 5: the bonfire in full and fights (catch-up fixed per visit and fading, the middle once a day, small moments, who is online, a raider's post pauses)
- 2026-11-06 Phase 5 step 4: the Gazette on real output, push on, one ranking
- 2026-11-06 Phase 5 step 3b: the Forge's anvils on the client
- 2026-11-06 Phase 5 step 2b: the Signpost's scouts on the client
- 2026-11-05 Phase 5 step 3: the Forge loop on the server
- 2026-11-05 Phase 5 step 2: scouts on the server
- 2026-11-05 Phase 5 step 1b: the Bonfire opens in the client
- 2026-11-05 Phase 5 step 1: resting and the lazy pass on the server
- 2026-11-05 Econ lab after combat v2: cull is taught like any pooled talent; the tempering check reads the median of seeds
- 2026-11-05 The month runs on staging; no keeper at launch; passes and the fair after phase 5 (round 28, Q61-Q63) \[Misa\]
- 2026-11-05 Phase 5 step 0: one source of numbers, the VALLEY_SYSTEMS flag rule, the lazy-pass skeleton
- 2026-11-05 Polish round: popovers above scenes, View scrolls, the Cave tells the truth, the Journal as list and pages, no ring on return
- 2026-11-05 Phase 4 passes; a polish round before phase 5 (round 27, Q60) \[Misa\] (amended)
- 2026-11-05 Phase 4 panel review: the fixes adopted (2026-11-05)
- 2026-11-05 Creatures in the Paddock's scene can be dragged by hand (phase 4, step 5b)
- 2026-11-05 Deeper dungeon XP: today's per-run XP plus a step at each landmark depth (round 26, Q59) \[Misa\]
- 2026-11-04 Phase 4 step 1: the valley shell is Game's second frame, one tab state, back control is DrillHead
- 2026-11-04 Phase 4 builds nothing phase 5 throws away; new places on the map not yet open (round 25, Q57, Q58) \[Misa\]
- 2026-11-04 Closing the Gazette flies the currencies into the purse (round 25, Q56) \[Misa\]
- 2026-11-04 Phase 3 passes; phase 4 starts (round 24, Q55) \[Misa\]
- 2026-11-03 The School's teacher prefers a talent that benefits a few players (2 to a quarter of the server)
- 2026-11-03 The School's visiting teacher: weekly, Monday to Wednesday, one talent that benefits someone; found talents learned on the card (round 22, Q51-Q53) \[Misa\]
- 2026-11-03 Phase 4 groundwork starts before the phase 3 gate (resource library, frame plan, School design) \[Misa\]
- 2026-11-03 No poster on a place's screen; a sky backdrop instead, when the art exists (round 21, Q50) \[Misa\]
- 2026-11-03 Place scenes: the one-scale rule is per scene; the tray is UI and keeps its own scale
- 2026-11-03 Place scenes: one pixel scale per screen, the poster as a switchable sky strip
- 2026-11-03 The visitor leaves when Sunday ends, after the finale
- 2026-11-01 Late-season scrap is deferred; the lab pretends an idol takes the surplus \[Misa\]
- 2026-11-01 No tempering; more places to spend scrap before the late season (round 20, Q49) \[Misa\] (amended)
- 2026-10-31 The welcome-back popup is the Gazette: short prose, items that speak, tappable for a popover \[Misa\]
- 2026-10-31 The return moment is a welcome-back popup, not a walk; the player directs, creatures act \[Misa\]
- 2026-10-31 Valley: the Market is the second guided project (round 19, Q48)
- 2026-10-31 Valley: a problem arrives with its fix to build (G-8)
- 2026-10-31 Valley: the School teaches talents, a broker post trades shards, phase 2 passes (round 18, Q45 to Q47) (amended)
- 2026-10-31 Valley: the visitor stays until the raid finale; rerolls are a service at his stall (round 17, Q43 and Q44)
- 2026-10-31 Valley: the reset replaces the migration; gear slots open at level 1 (from the combat v2 session)
- 2026-10-30 Valley: no time floor, Bronze stays a dungeon clear, sinks start with a weekly visitor (round 16, Q40 to Q42)
- 2026-10-30 Valley: ribbon gates dropped, trials as honours, creatures found by rarity (round 15, Q38 and Q39)
- 2026-10-30 Valley: building drives the item level cap; ribbons questioned (round 15)
- 2026-10-30 Valley: three kinds of resources, a shard exchange, catch-up until the next visit (round 14, Q33 to Q35)
- 2026-10-30 Valley: build the economy lab next (round 13, Q32)
- 2026-10-30 Valley: communal seats are extra; co-op never takes away personal progression (round 12)
- 2026-10-30 Valley: every place builds its own project, after a guided start (round 12)
- 2026-10-30 Valley: a long item level ladder, elements own their lines, 1/3/5 lines, a cap warmed by the whole valley (round 11)
- 2026-10-30 Valley: a bag of 200 with real tools, a rising item level cap to try, no pity floor (round 10)
- 2026-10-30 Valley: gear is a Path of Exile-style lottery fed by the Forge; crafting waits on shards (round 9)
- 2026-10-30 Valley: numbers live inside each place; the walk asks for raid preparation once a week (round 8)
- 2026-10-30 Valley: creatures master a kind of work, and masters make room (round 7)
- 2026-10-30 Valley: no couch, gentler away steps, work identity researched (round 6)
- 2026-10-30 Valley: Acorns and a resource library, battlegrounds far away, no Watchtower post (round 5)
- 2026-10-29 Valley: catch-up toward the server, a communal hearth, places with a max level (round 4)
- 2026-10-29 Valley: dungeon passes, a weekly fair, one everyday currency (round 3)
- 2026-10-29 Valley: gifts count in full, stores last a day and a half, raiders' seats are kept (round 2)
- 2026-10-29 Valley: one shared valley, posts instead of timers, away growth in steps (round 1)
- 2026-10-29 Valley: be brave, and decide in small rounds of questions

Superseded: 1 entry (see the topic file).
