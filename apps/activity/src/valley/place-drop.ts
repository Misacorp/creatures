/**
 * What a creature dropped from the tray onto a place's canvas means: the helper spot, a seat, or nothing (and why nothing). Pure, so
 * one table test proves what each place accepts and refuses; the canvases only act on the answer (`useCanvasDrop`'s `onDrop`).
 * The refusal's reason is for the tests and for any line a place may say later; a refused drop shows nothing today.
 */
import { communalDrop } from './builders-corner';

export type DropRefusal =
  /** Dropped off any target, or the hand was cancelled. */
  | 'cancelled'
  /** The creature already helps at this place: nothing to move. */
  | 'already-helper'
  /** The id names no seat of this place (bare ground, another place's seat). */
  | 'no-such-seat'
  /** The creature already sits on that very seat. */
  | 'already-there'
  /** The place takes no seat now (the School's lectern is not out). */
  | 'seat-closed'
  /** The seat holds another creature, and this place does not swap. */
  | 'seat-taken'
  /** The creature already sits on another seat, and this place seats it once. */
  | 'already-seated';

export type PlaceDrop =
  { kind: 'help' } | { kind: 'seat'; seat: string } | { kind: 'none'; reason: DropRefusal };

const none = (reason: DropRefusal): PlaceDrop => ({ kind: 'none', reason });

export interface DropSeat {
  id: string;
  creatureId: string | null;
}

/**
 * `target` is what the hand was over (`null`: nothing, or cancelled). `helperId` is who helps at `place` now. `seats`: this place's
 * seats (the Forge's anvils, the Signpost's seats, the School's desks). `swap`: a taken seat may be given to another creature (the
 * Forge and the Signpost replace the one posted; the School's desk stays with its student). `open` false: no seat takes anyone.
 */
export function placeDrop(options: {
  place: string;
  creatureId: string;
  target: string | null;
  helperId: string | null;
  seats: readonly DropSeat[];
  swap: boolean;
  open?: boolean;
}): PlaceDrop {
  const { place, creatureId, target, helperId, seats, swap, open = true } = options;
  if (target === null) return none('cancelled');
  if (target === communalDrop(place)) {
    return creatureId === helperId ? none('already-helper') : { kind: 'help' };
  }
  const seat = seats.find((s) => s.id === target);
  if (seat === undefined) return none('no-such-seat');
  if (seat.creatureId === creatureId) return none('already-there');
  if (!open) return none('seat-closed');
  if (!swap) {
    if (seat.creatureId !== null) return none('seat-taken');
    if (seats.some((s) => s.creatureId === creatureId)) return none('already-seated');
  }
  return { kind: 'seat', seat: seat.id };
}
