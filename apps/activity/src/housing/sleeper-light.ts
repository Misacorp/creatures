import type { RoomPhase } from '@creatures/game';
import type { PaletteTint } from '../ui/CreatureFigure';
import { tintSprite } from './house-light';

/**
 * The light of the room on a creature, for `CreatureFigure`'s `tint`: undefined by day, where the figure wears its own colours. A
 * sleeper's, lit by the lamps near its bed (`level`, 0 to 3). The figure hands over every colour it would draw with (its sprite's, worn
 * gear in them, and the Shiny colours over those), so the room's light goes over all of them.
 */
export function sleeperTint(phase: RoomPhase, level: 0 | 1 | 2 | 3): PaletteTint | undefined {
  if (phase === 'day') return undefined;
  return (colours) => tintSprite({ palette: colours, rows: [] }, 'creature', phase, level).palette;
}
