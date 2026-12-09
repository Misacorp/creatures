# Handover (2026-12-09)

Misa left the laptop and the Claude account this project was built on. The chats, the session history and the published review pages went with that account. This folder holds what was known only there. Everything else was already in the repo.

**A new session starts here:** read `CLAUDE.md`, then this file, then the note for the area you work on.

| Area                | Note            |
| ------------------- | --------------- |
| Valley              | `valley.md`     |
| Combat screens      | `combat.md`     |
| Housing (the House) | `housing.md`    |
| Art                 | `art.md`        |
| UX audit and walker | see "Not saved" |

## Where the project stands

- **The game is built and ready for release.** Combat v2, the valley and its systems, housing, the Cave, the Fairground and the one-time reset are all on `main`. Production still runs the old game: `COMBAT_V2`, `VALLEY`, `VALLEY_SYSTEMS` and `HOUSING` are off there and on in staging.
- **The release is one pull request: #172**, "Release combat v2 and the valley, with the one-time settlers reset". It was green and mergeable on 2026-12-08. If it has merged when you read this, skip to "After the release".
- **Staging** runs `main` of 2026-12-03 (commit `4bbcd55b`). It was not deployed again, on Misa's word. Check with the `staging` skill.
- **Nobody has play-tested the new game with real players.** Misa chose to release without a playtest. All checking is tests, the e2e walks, the UX walker and screenshots.

## The release (#172): what Misa does

Merging #172 **is** the release. It turns the new game on in production, and each server resets itself once: it stores the settlers' record, sends each player a goodbye DM, and wipes its game data. There is no undo.

1. GitHub, repo Settings, Environments, `staging`: add the secret `SETTLER_HMAC_KEY`, a random string of 32 or more characters.
2. The same in `production`.
3. Keep the value in a password manager. Never change it and never lose it: it is the key that matches a player to their record in the archive. Never paste it in a chat.
4. Tell the players that the valley starts over.
5. Merge #172, ideally on a Monday, so there is a full week before the first raid weekend.

Good to know:

- Every deploy fails until the secret exists in the environment being deployed.
- Staging resets too on its next deploy after #172, with real goodbye DMs to the staging players. That is the only rehearsal there is.
- If #172 has fallen behind `main`, merge `main` into its branch (`ccr-6c978985-jmxu5g`) and let CI run again before merging.
- How the reset works and what can go wrong: `docs/design/reset.md` and `docs/design/reset-build.md`. One known manual case: a refused wipe keeps a server closed until a person steps in.

What the tests could not prove:

- Discord's real limits on DMs.
- The first start of the archive object in production.
- The deploy handing the secret to the Worker.
- Open sockets across the wipe.
- A real raid weekend on combat v2.

## After the release

In order:

1. Watch the first day: the "Back soon" card should go away within minutes on a small server; the "A new valley" card shows once.
2. When every server has been reset, set `SETTLERS_RESET` to `"off"` in `apps/worker/wrangler.jsonc` in a later pull request.
3. Write patch notes with the `patch-notes` skill.
4. Play a real raid weekend and fix what it shows (`combat.md`, next steps).
5. Decide when to turn `HOUSING` on in production (`housing.md`, question 1). The pick is: after the release, on its own.
6. The open questions and next steps in each area's note. None blocks the release.

## Open pull requests on 2026-12-09

- **#172**: the release, above.
- **#171, #153, #134, #54**: Dependabot updates. Not looked at in the release work. They need the usual checks (`docs/security.md`: releases at least 7 days old) before merging.
- **#100**: an old retro pull request from October (branch `claude/player-reports-1`). Stale; read it and close it or bring it up to date.

## Choices made for Misa

On 2026-12-06 Misa handed the open look choices to the release coordinator. They are recorded in the decisions files as the coordinator's picks, without the [Misa] mark, and went in with #170. Misa may overturn any of them.

- Valley: Forge collect moment A, Market cart A, half-built Forge A.
- Combat: Cave tray folds to a handle (B), fewer seat cues (B), one result card (B); fight size, creature page layout, slot shape and the equip moment stay as they were (A); boss screen shake unchanged.
- House: all three looks A, twilight walls as shipped.
- Art picks still open as drafts are listed in `art.md`.

## How the work was run

- One **coordinator** session tracked five work sessions (valley, combat, housing, art, UX audit), kept a release board page, and collected their branches into as few pull requests as possible, because Misa dislikes merging many small ones. The last such collection was #170.
- Each work session ran one implementer agent at a time. More than that hit the shared usage limit.
- These cloud sessions refuse force pushes. After a squash merge, start a new branch name instead of restarting the old one.
- `docs/design/ux-patterns.md` and the decisions `README.md` conflict on almost every merge of `main`. The table merges row by row; the decisions index is derived (`pnpm decisions fix`).

## Setting up on a new Claude account

1. Connect GitHub to the new account and install the Claude GitHub App on `Misacorp/creatures`.
2. Start a session on the repo. `CLAUDE.md`, the agents in `.claude/agents/`, the skills in `.claude/skills/` and the hooks come with the repo; nothing else needs copying.
3. The secrets live in GitHub Environments and Cloudflare, not in any Claude account, so they are untouched.
4. Old session branches (`ccr-*`, `ux-combat-*`, `claude/valley-*` and the like) are merged and can be deleted, except the branch of an open pull request.

## Not saved

- **The UX audit session's last two commits** could not be pushed (its permission check refused the push twice, and no other session pushed them for it). They are a handover note and a 14-line walker fix: the walker must unfold the Cave's tray on a 360 px phone before it reaches a team creature. Until that fix exists, three Cave states show as "not reached" at phone-360 in `pnpm ux:walk`. Everything else of the audit is on `main`: the walker (`apps/activity/scripts/ux-walk*`), the findings and the rubric (`docs/design/ux-audit/`).
- **The review pages** (release board, UX findings with before and after pictures, valley, combat, House and art review pages) were private pages on the old account. Their content is in the decisions and the docs; only the pictures are lost. Remake pictures with `pnpm ux:walk` or the e2e walks, and the art review page with `pnpm art review`.
- **The chats themselves.** What mattered from them is in the notes in this folder.

## Last UX walker run (on `main` at `de3c220c`)

No new faults. Failing pictures, first run to last run:

| Rule          | First | Last |
| ------------- | ----- | ---- |
| no-sheet      | 95    | 0    |
| plates-apart  | 34    | 1    |
| text-readable | 111   | 2    |
| tap-size      | 437   | 65   |
| not-clipped   | 124   | 52   |
| centred       | 78    | 37   |
| no-focus-ring | 75    | 18   |

Many of the rest are known false positives of the walker; `combat.md` lists them.
