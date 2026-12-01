/**
 * What a tap on a creature in a canvas place's tray opens (UX audit U03): that creature's card as a right-drawer step, the same in every
 * place (`CreatureDrawer`: its portrait and tags, what it is doing now, and under it the way on to the Paddock). The tray's state words
 * (`trayBadge`) say what it is doing.
 */
import type { Creature, GameState } from '../api';
import { creatureName } from '../game';
import { WizardFooter } from '../ui/Wizard';
import { CreatureDrawer } from './place-panels';
import type { CanvasPanel, Opener } from './PlaceCanvas';
import { trayBadge, type TrayInput } from './tray-state';

/** The right drawer's state for a tray creature that was tapped (a place adds it to its `Right` kinds). */
export interface TrayCard {
  kind: 'creature';
  creatureId: string;
  from: Opener | null;
}

/** What a creature is doing now, in a few words ("Trading at the Market."): the tray's own sentence without the name and level. */
export function doingOf(creature: Creature, input: TrayInput): string {
  const label = trayBadge(creature, input).label;
  const prefix = `${creatureName(creature)}, level ${String(creature.level)}. `;
  return label.startsWith(prefix) ? label.slice(prefix.length) : label;
}

/** The drawer of a tapped tray creature: its card, and the one button on to the Paddock. */
export function trayCardPanel({
  creature,
  input,
  tagState,
  from,
  backLabel,
  onPaddock,
  onClose,
}: {
  creature: Creature;
  input: TrayInput;
  /** What the tags read (lounging, first on server). */
  tagState: Pick<GameState, 'loungerId' | 'loungeXp' | 'serverFirsts'>;
  /** The tray button that was tapped. */
  from: Opener | null;
  /** What a phone's Back goes back to ("to the Market"). */
  backLabel: string;
  /** The button under the card: on to the Paddock, where the creature is managed. */
  onPaddock: () => void;
  onClose: () => void;
}): CanvasPanel {
  return {
    title: creatureName(creature),
    returnFocusTo: from,
    backLabel,
    onClose,
    children: (
      <CreatureDrawer
        creature={creature}
        state={tagState}
        doing={doingOf(creature, input)}
        footer={<WizardFooter label="Open in the Paddock" onFinish={onPaddock} />}
      />
    ),
  };
}
