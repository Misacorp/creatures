import type { Creature } from '../api';
import { glyphOrUnknown } from '../glyphs';
import { Sprite } from '../sprites/Sprite';
import type { TrayMark } from '../valley/Tray';
import { UpArrow } from '../valley/parts';
import { trayBadge, type TrayInput } from '../valley/tray-state';

/** The valley's own picture for the states that matter to a player: loot to collect, work done, an evolution. */
function valleyMark(state: string) {
  switch (state) {
    case 'loot':
      return <Sprite sprite={glyphOrUnknown('satchel')} scale={2} />;
    case 'ready':
      return <span class="vy-bang pix">!</span>;
    case 'evolve':
      return <UpArrow />;
    default:
      return undefined;
  }
}

/**
 * The creature tray's marks in the rooms of the House: the creature in hand, the ones asleep (with where), and for the rest the valley's own
 * mark and words (`trayBadge`: can evolve, loot waiting, work done), so a creature never loses what the Paddock tells about it.
 */
export function houseTrayMark(
  c: Creature,
  input: TrayInput,
  hand: { picked: string | null; asleepIn: (creatureId: string) => string | null },
): TrayMark {
  const badge = trayBadge(c, input);
  if (c.id === hand.picked) {
    return {
      state: 'picked',
      label: `${badge.label} In hand. Tap a bed to put it to bed, or tap it again to put it down.`,
      mark: (
        <span class="vy-mark vy-mark-say">
          <Sprite sprite={glyphOrUnknown('hand')} scale={2} />
        </span>
      ),
    };
  }
  const room = hand.asleepIn(c.id);
  if (room !== null) {
    return {
      state: 'resting',
      label: `${badge.label} Asleep in the ${room}. Tap to pick it.`,
      mark: (
        <span class="vy-mark">
          <span class="vy-zz pix" aria-hidden="true">
            z
          </span>
        </span>
      ),
    };
  }
  const mark = valleyMark(badge.state);
  return {
    state: badge.state,
    label: `${badge.label} Tap to pick it.`,
    ...(mark === undefined ? {} : { mark }),
  };
}
