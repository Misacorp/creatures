/**
 * The tray as a place to drop a creature (the raid's board and the Cave's team): a slot number no board has, so a drop on the tray is a
 * drop target like a seat (`slot-outcome.ts`). Each canvas decides what such a drop means; the target is shared.
 */
import type { DropTarget } from '../slot-outcome';

/** The drop target that is the tray (a drop there takes the creature off the board or the team). */
export const TRAY_SLOT = -1;
export const TRAY_TARGET: DropTarget = { kind: 'slot', slot: TRAY_SLOT };
