/**
 * What a tap on a creature in a canvas place's tray opens (audit U03, 2026-11-30): its card, as a step of the right drawer
 * (`CreatureDrawer`), the same in every place. Under the card sits one gold button for the way the tap used to go, the Paddock.
 */
import type { Creature } from '../api';
import { creatureName } from '../game';
import { WizardFooter } from '../ui/Wizard';
import { NO_TAG_STATE } from './CreatureSummary';
import { CreatureDrawer } from './place-panels';
import type { CanvasPanel, Opener } from './PlaceCanvas';
import { trayBadge, type TrayInput } from './tray-state';

/** What the creature is doing now, in a few words (the tray's spoken state without its name and level). */
export function doingOf(creature: Creature, input: TrayInput): string {
  return trayBadge(creature, input)
    .label.replace(/^.*?, level \d+\. /, '')
    .replace(/\.$/, '');
}

/** The right drawer's state for a tray creature that was tapped. */
export interface TrayCard {
  kind: 'creature';
  creatureId: string;
  from: Opener | null;
}

/** The card's drawer: the creature summed up, what it is doing now, and "Open in the Paddock" under it. */
export function trayCardPanel({
  creature,
  input,
  from,
  onClose,
  onOpenPaddock,
}: {
  creature: Creature;
  input: TrayInput;
  from: Opener | null;
  onClose: () => void;
  onOpenPaddock: () => void;
}): CanvasPanel {
  return {
    title: creatureName(creature),
    returnFocusTo: from,
    backLabel: 'to the place',
    onClose,
    children: (
      <CreatureDrawer
        creature={creature}
        state={NO_TAG_STATE}
        doing={doingOf(creature, input)}
        footer={<WizardFooter label="Open in the Paddock" onFinish={onOpenPaddock} />}
      />
    ),
  };
}
