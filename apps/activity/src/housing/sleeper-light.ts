import type { RoomPhase } from '@creatures/game';
import { swapPalette } from '../sprites/sprite-data';
import { figureLook, type FigureCreature } from '../ui/CreatureFigure';
import { tintSprite } from './house-light';

/**
 * The colours of a creature (its own, Shiny included) in the light of the room, for `CreatureFigure`'s `palette`: undefined by day, where
 * the figure wears its own. A sleeper's, lit by the lamps near its bed (`level`, 0 to 3).
 */
export function sleeperPalette(
  creature: FigureCreature,
  phase: RoomPhase,
  level: 0 | 1 | 2 | 3,
): Readonly<Record<string, string>> | undefined {
  if (phase === 'day') return undefined;
  const look = figureLook(creature);
  const base = look.palette === undefined ? look.sprite : swapPalette(look.sprite, look.palette);
  return tintSprite(base, 'creature', phase, level).palette;
}
