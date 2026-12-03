/**
 * The three taste variations of the creature page and of putting gear on (audit 2026-12-01: CG02, CG03, CG08). Each is Misa's call; the
 * default is `A` (today's look), `B` is the variation. Each switch is read in one place and handed down as a prop, so the losing value
 * is deleted in one edit. The workbench shows both (`CreatureConfigurator`, `CreaturePage`).
 */

/**
 * CG02, the page's layout. `A`: as it was, one long column of boxes in a framed page. `B`: a large figure of the creature first (whole-pixel
 * scale, Shiny and worn gear on the sprite), its name once, one compact loadout strip (the Knack, the three gear tiles and the talents,
 * the Creatures card's loadout), no frame of its own, and Stats, Valley Games and About folded behind a tap.
 */
export type PageLayout = 'A' | 'B';
export const PAGE_LAYOUT = 'A' as PageLayout;

/**
 * CG03, the shape of a slot. `A`: as it was, the Knack as a card, gear as rows, talents as large chips. `B`: all three are one tile with an
 * icon: a dashed tile with a plus when empty, a padlock and the level when locked, and the description in a popover on a tap.
 */
export type SlotShape = 'A' | 'B';
export const SLOT_SHAPE = 'A' as SlotShape;

/**
 * CG08, putting gear on. `A`: as it was (the page just changes). `B`: a short beat when a piece goes on (the tile drops into its slot and the
 * changed stats tick up; the end state at once with reduced motion, a tap anywhere skips it, it never blocks a tap) and, in the bag, a
 * "New" mark on a found piece until it has been opened once (kept in this browser only).
 */
export type EquipBeatLook = 'A' | 'B';
export const EQUIP_BEAT = 'A' as EquipBeatLook;
