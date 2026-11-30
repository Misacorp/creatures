/**
 * What a click in the Bonfire's canvas opens (`BonfireCanvas.tsx` holds the state; the side rule is `PlaceCanvas`'s):
 *
 * - `RestingPanel` (right drawer, a page on a phone): one resting creature of the player's, summed up (`CreatureSummary`: its portrait,
 *   tags, experience, what it does and gains this visit; the drawer's title is its one name), and the one thing a creature at the fire
 *   can do: help build the hearth, or go back to resting when it already does. Nothing here decides anything: the post is the game's action and the server answers.
 * - `HelperPanel` (right drawer): the helper's seat, who helps at the builders' table: the creature list with a tap picking, or "Back to resting".
 * - `RestingList` (left drawer): everyone resting with the visit's gain, each row a tap that opens that creature's right drawer.
 *
 * Every panel is a `PanelBody`; the helper's is a one-step `ui/Wizard` whose first step has no Back (the X is the way out).
 */
import { baseOption } from '../roster-picker';
import { CreatureSummary } from './CreatureSummary';
import type { Creature, GameState } from '../api';
import { CreatureList } from '../ui/CreatureList';
import { WizardFooter } from '../ui/Wizard';
import type { Resting } from './bonfire-cast';
import { PanelBody } from './PlaceCanvas';
import { HelperPanel, type HelperPost } from './place-panels';

/** The helper's seat and its post now live with the other shared drawers (`place-panels.tsx`); the Bonfire's imports still find them here. */
export { HelperPanel };
export type { HelperPost };

/** One creature's line in the list of everyone resting: its XP this visit, and that it is warming up while it catches up. */
export function restingNote(gained: number, warm: boolean): string {
  const xp = gained > 0 ? `+${String(gained)} XP this visit` : 'Resting';
  return warm ? `${xp}, warming up` : xp;
}

export function RestingPanel({
  resting,
  creature,
  tagState,
  helper,
  busy,
  onClose,
}: {
  resting: Resting;
  /** The whole creature (the fire's cast holds only what a plate needs). */
  creature: Creature;
  /** What the creature's tags read (lounging, first on server). */
  tagState: Pick<GameState, 'loungerId' | 'loungeXp' | 'serverFirsts'>;
  /** Absent: the hearth's project is not on offer (the flag's block has not come), so only the creature shows. */
  helper: HelperPost | undefined;
  busy: boolean;
  onClose: () => void;
}) {
  const helping = helper?.creatureId === resting.creature.id;
  return (
    <PanelBody
      footer={
        helper === undefined ? undefined : (
          <WizardFooter
            label={helping ? 'Back to resting' : 'Help build the hearth'}
            busy={busy}
            onFinish={() => {
              void helper.actions
                .post('bonfire', helping ? null : resting.creature.id)
                .then((ok) => {
                  if (ok) onClose();
                });
            }}
          />
        )
      }
    >
      <CreatureSummary
        creature={creature}
        state={tagState}
        doing={helping ? 'Helping build the hearth' : 'Resting at the fire'}
        gain={restingNote(resting.gained, resting.warm)}
      >
        {helper !== undefined && (
          <p class="sp-note">A creature here helps build, a little each day.</p>
        )}
      </CreatureSummary>
    </PanelBody>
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
