import { useMemo } from 'preact/hooks';
import type { RoomPhase } from '@creatures/game';
import { Sprite } from '../sprites/Sprite';
import { blinkSprite } from '../sprites/creature-life';
import { swapPalette, type SpriteDef } from '../sprites/sprite-data';
import { figureLook, type FigureCreature } from '../ui/CreatureFigure';
import { tintSprite } from './house-light';

/** The frame of a sleeper: the creature's own look (`figureLook`) with its eyes shut, in the light of the room at night. */
export function asleepSprite(
  creature: FigureCreature,
  phase: RoomPhase,
  level: 0 | 1 | 2 | 3,
): SpriteDef {
  const look = figureLook(creature);
  const shut = blinkSprite(
    look.palette === undefined ? look.sprite : swapPalette(look.sprite, look.palette),
  );
  // The night tint will move to `CreatureFigure`'s `tint` prop once the valley's lands (PR #159): then this draws `CreatureFigure`.
  return phase === 'day' ? shut : tintSprite(shut, 'creature', phase, level);
}

/**
 * A housemate asleep in its bed. The creature's look is the shared rule (`figureLook`: its sprite and Shiny colours, as every picture of a
 * creature has them) with its eyes shut (`blinkSprite`, the blink's own frame, held), breathing (`bob`), and in the light of the room.
 * `ui/CreatureFigure` has no shut-eyed or tinted frame yet, so the frame is made here and drawn with `Sprite`.
 */
export function SleeperFigure({
  creature,
  scale,
  phase,
  level,
}: {
  creature: FigureCreature;
  scale: number;
  phase: RoomPhase;
  /** How lit the bed is (0 to 3), for the room's evening and night. */
  level: 0 | 1 | 2 | 3;
}) {
  const { species, shiny, gear } = creature;
  const asleep = useMemo(
    () => asleepSprite({ species, shiny, gear }, phase, level),
    [species, shiny, gear, phase, level],
  );
  return (
    <span class="house-lies">
      <Sprite sprite={asleep} scale={scale} bob />
    </span>
  );
}
