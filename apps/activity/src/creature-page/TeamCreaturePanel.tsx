import type { ComponentChildren } from 'preact';
import type { Creature } from '../api';
import {
  CreatureConfigurator,
  type ConfiguratorButton,
  type ConfiguratorParts,
} from '../CreatureConfigurator';
import type { KnackWhere } from '../combat-v2-api';
import { creatureName } from '../game';
import type { TeamConfigure } from '../TeamCreaturePage';
import { PanelBody } from '../valley/PlaceCanvas';
import { flipOver } from '../ui/flip-logic';
import { CreaturePageStep } from './CreaturePageStep';
import { stepFrame } from './picker-frame';

/**
 * One creature of a team, in a canvas place's drawer (the raid's "your creature", the Cave's team member): the creature configurator
 * with its pickers (gear, Talent Book, Knack) as steps of the same drawer, with Back, never a sheet over it. The raid and the Cave use
 * this one panel; what differs is only what they give it: `parts` (what is shown and locked), `notes` (a line above the card, such as
 * "Not on the board"), `buttons` (the actions under the card: "Creature page", "Remove from team" or "Remove from board") and
 * `knackWhere`. Put it straight in a panel's `children`: it draws the panel's `PanelBody` itself so a step's footer can be pinned.
 * `onPickerOpen` says whether a step is open (a phone's page can then leave its own Back to the step's).
 */
export function TeamCreaturePanel({
  creature,
  configure,
  parts,
  buttons,
  notes,
  knackWhere = 'raid',
  onPickerOpen,
}: {
  /** The creature to show; absent (it left the team): a plain "not available" line. */
  creature: Creature | undefined;
  /** The game's state, the gear view and the actions; absent while the screen has not loaded them (then a one-line summary). */
  configure: TeamConfigure | undefined;
  parts: ConfiguratorParts;
  buttons: readonly ConfiguratorButton[];
  notes?: ComponentChildren;
  /** The screen a Knack is saved from; `raid` when absent (the configurator's default). */
  knackWhere?: KnackWhere;
  onPickerOpen?: (open: boolean) => void;
}) {
  // A new frame each render is fine: it places the same `PickerSteps`, so a step keeps its place.
  const frame = stepFrame({
    above: notes,
    ...(onPickerOpen === undefined ? {} : { onPickerOpen }),
  });
  if (creature === undefined) {
    return (
      <PanelBody>
        <p class="muted">This creature is not available.</p>
      </PanelBody>
    );
  }
  if (configure === undefined) {
    return (
      <PanelBody>
        {notes}
        <p class="muted">{`${creatureName(creature)}, level ${String(creature.level)}`}</p>
      </PanelBody>
    );
  }
  return (
    <CreatureConfigurator
      key={creature.id}
      creature={creature}
      state={configure.state}
      gear={configure.gear}
      busy={configure.busy}
      parts={parts}
      actions={configure.actions}
      buttons={buttons}
      frame={frame}
      knackWhere={knackWhere}
    />
  );
}

/**
 * A team creature's own page as the next step of its drawer (the "Creature page" button): `CreaturePageStep`, with the arrows flipping
 * through `team` (the creature's team only) and Back returning to the creature's drawer (`onBack`). The raid and the Cave use this one.
 */
export function TeamCreaturePageStep({
  creature,
  team,
  configure,
  onFlip,
  onBack,
}: {
  /** The creature whose page it is; absent (it left the team): a plain "not available" line. */
  creature: Creature | undefined;
  /** The team in its order: what the arrows flip through. */
  team: readonly Creature[];
  configure: TeamConfigure | undefined;
  onFlip: (target: Creature) => void;
  onBack: () => void;
}) {
  if (creature === undefined || configure === undefined) {
    return (
      <PanelBody>
        <p class="muted">This creature is not available.</p>
      </PanelBody>
    );
  }
  return (
    <CreaturePageStep
      key={creature.id}
      creature={creature}
      state={configure.state}
      gear={configure.gear}
      busy={configure.busy}
      actions={configure.actions}
      onBack={onBack}
      onAnswerCatch={configure.onAnswerCatch}
      flip={flipOver({
        list: team,
        at: team.indexOf(creature),
        noun: 'creature',
        nameOf: creatureName,
        pick: onFlip,
      })}
    />
  );
}
