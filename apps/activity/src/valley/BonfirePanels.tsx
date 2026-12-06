/**
 * What a click in the Bonfire's canvas opens (`BonfireCanvas.tsx` holds the state; the side rule is `PlaceCanvas`'s):
 *
 * - `FireCreature` (right drawer, a page on a phone): one creature of the player's, summed up by the shared `CreatureDrawer` (its
 *   portrait, tags, experience, what it does and gains this visit; the drawer's title is its one name), and the one thing a creature at
 *   the fire can do: help build the hearth, or go back to resting when it already does. Nothing here decides anything: the post is the
 *   game's action and the server answers.
 * - `HelperPanel` (right drawer, `place-panels.tsx`): the helper's seat, who helps at the builders' table.
 * - `RestingList` (left drawer): everyone resting with the visit's gain, each row a tap that opens that creature's right drawer.
 *
 * Every panel is a `PanelBody`; the helper's is a one-step `ui/Wizard` whose first step has no Back (the X is the way out).
 */
import type { Creature, GameState } from '../api';
import { baseOption } from '../roster-picker';
import { CreatureList } from '../ui/CreatureList';
import { WizardFooter } from '../ui/Wizard';
import type { Resting } from './bonfire-cast';
import { CreatureDrawer, type HelperPost } from './place-panels';
import { PanelBody } from './PlaceCanvas';

/** One creature's line in the list of everyone resting: its XP this visit, and that it is warming up while it catches up. */
export function restingNote(gained: number, warm: boolean): string {
  const xp = gained > 0 ? `+${String(gained)} XP this visit` : 'Resting';
  return warm ? `${xp}, warming up` : xp;
}

export function FireCreature({
  creature,
  resting,
  where,
  tagState,
  helper,
  busy,
  onClose,
}: {
  creature: Creature;
  /** What it gained at the fire this visit; absent: it is not resting at the fire (the tray lists every free creature). */
  resting: Resting | undefined;
  /** Where it is, in a few words, when it is not resting at the fire. */
  where: string;
  /** What the creature's tags read (lounging, first on server). */
  tagState: Pick<GameState, 'loungerId' | 'loungeXp' | 'serverFirsts'>;
  /** Absent: the hearth's project is not on offer (the flag's block has not come), so only the creature shows. */
  helper: HelperPost | undefined;
  busy: boolean;
  onClose: () => void;
}) {
  const helping = helper?.creatureId === creature.id;
  // The lounging badge on the creature's head already says it rests here and what it gained: no second line for it. A creature
  // standing at the fire needs no "Resting at the fire" either: the scene shows it and the gain line below says "Resting" or its XP.
  const badged = tagState.loungerId === creature.id && resting !== undefined && !helping;
  const doing = badged
    ? ''
    : helping
      ? 'Helping build the hearth'
      : resting === undefined
        ? where
        : '';
  return (
    <CreatureDrawer
      creature={creature}
      state={tagState}
      doing={doing}
      gain={resting === undefined || badged ? undefined : restingNote(resting.gained, resting.warm)}
      footer={
        helper === undefined ? undefined : (
          <WizardFooter
            label={helping ? 'Back to resting' : 'Help build the hearth'}
            busy={busy}
            onFinish={() => {
              void helper.actions.post('bonfire', helping ? null : creature.id).then((ok) => {
                if (ok) onClose();
              });
            }}
          />
        )
      }
    >
      {helper !== undefined && (
        <p class="sp-note">A creature here helps build, a little each day.</p>
      )}
    </CreatureDrawer>
  );
}

export function RestingList({
  resting,
  onPick,
}: {
  resting: readonly Resting[];
  onPick: (creatureId: string) => void;
}) {
  return (
    <PanelBody>
      <CreatureList
        options={resting.map((r) => ({
          ...baseOption(r.creature),
          note: restingNote(r.gained, r.warm),
        }))}
        selection={{ mode: 'pick', label: 'Resting creatures', onPick }}
        chips={false}
        class="flat"
      />
    </PanelBody>
  );
}
