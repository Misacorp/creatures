/**
 * The UX walker's catalogue: every screen of the game as it will ship, in every state worth a picture, as data.
 *
 * A state is `{ screen, state, title, area, owner, ... }` plus how to reach it:
 *
 * - `server(game)`: the game's answers for it (a world of `worlds.mjs`, then its own changes); every store, the state override and
 *   the answer overrides are put back before each state, so a state says all it needs.
 * - `reach(tools, game)`: the clicks from a fresh load (`tools`: `page`, `open(place, title)`, `sceneTarget(name)`, `rightPanel`,
 *   `leftPanel`, `waitFor`, `wide`, `phone`, `size`, `pause`).
 * - `workbench: { entry, props }` instead of `server`: a workbench page (a state the fixtures cannot reach, such as a fight mid-way).
 * - `base`: the state of the same screen its scene is compared with (rule `scene-stable`): a drawer state names the place at rest.
 * - `flags`: switches other than the shipping set (all four on); `query`: extra page-address options; `settle`: ms to wait
 *   before the picture (default 500); `sizes`: only these sizes.
 * - `check`: what the rules should know: `scene` and `targets` (selectors, when the defaults miss), `centred` (selectors that
 *   must sit in the middle), `absent` and `present` (selectors), `place: true` for a screen that must not scroll.
 *
 * `area` is the critic's area (valley, raid-cave, creature-gear, first-run); `owner` is the session that fixes it (valley,
 * combat, housing). One file per area.
 */
import { VALLEY } from './valley.mjs';
import { CREATURE_GEAR } from './creature-gear.mjs';
import { RAID_CAVE } from './raid-cave.mjs';
import { VALLEY_LIFE } from './valley-life.mjs';
import { VALLEY_WORK } from './valley-work.mjs';

export const CATALOGUE = [
  ...VALLEY,
  ...VALLEY_WORK,
  ...VALLEY_LIFE,
  ...RAID_CAVE,
  ...CREATURE_GEAR,
];
