/**
 * What a click in the Paddock's canvas opens (`PaddockCanvas.tsx` holds the state; the side rule is `PlaceCanvas`'s):
 *
 * - `CreatureHub` (right drawer, a page on a phone): one creature of the yard in the shared `CreatureDrawer` with where it
 *   is, "Help build the Paddock" (or back to the meadow) when the project is on offer, and the gold "Open its page", which opens the creature's
 *   own page as the next step of the same panel (`CreatureStep`: the Creatures page's page, with the evolve screen it opens).
 * - `GatePanel` (right drawer): the newcomers waiting at the gate, the same cards and the one Confirm as the Creatures page had: keep, release,
 *   fuse or teach, and the gate's auto-answer line on each.
 * - `HelperPanel` (`place-panels.tsx`, right drawer): the builders' corner's helper seat.
 *
 * Nothing here decides anything: every choice is the game's action and the server answers.
 */
import type { Creature, GameState } from '../api';
import { WizardFooter } from '../ui/Wizard';
import { PendingCatches } from '../PendingCatches';
import type { CatchChoiceActions } from '../find-view';
import { PanelBody } from './PlaceCanvas';
import { CreatureDrawer, type HelperPost } from './place-panels';

/** The one thing a creature of the yard can do besides open its page: help build, or go back to the meadow. */
export function CreatureHub({
  creature,
  state,
  where,
  helper,
  busy,
  onPage,
  onClose,
}: {
  creature: Creature;
  /** What its tags read (lounging, first on server): the game's state. */
  state: Pick<GameState, 'loungerId' | 'loungeXp' | 'serverFirsts'>;
  /** Where it is, in a few words ("At home in the Paddock"). */
  where: string;
  /** Absent: the Paddock's project is not on offer (the commons block has not come), so only the creature shows. */
  helper: HelperPost | undefined;
  busy: boolean;
  onPage: () => void;
  onClose: () => void;
}) {
  const helping = helper?.creatureId === creature.id;
  return (
    <CreatureDrawer
      creature={creature}
      state={state}
      doing={where}
      footer={<WizardFooter label="Open its page" onFinish={onPage} />}
    >
      {helper !== undefined && (
        <>
          <p class="sp-note">A creature here helps build, a little each day.</p>
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              void helper.actions.post('paddock', helping ? null : creature.id).then((ok) => {
                if (ok) onClose();
              });
            }}
          >
            {helping ? 'Back to the meadow' : 'Help build the Paddock'}
          </button>
        </>
      )}
    </CreatureDrawer>
  );
}

export { CreaturePageStep as CreatureStep } from '../creature-page/CreaturePageStep';

/** The gate's drawer: the waiting catches, as the Creatures page showed them. */
export function GatePanel({
  state,
  busy,
  actions,
}: {
  state: GameState;
  busy: boolean;
  actions: CatchChoiceActions;
}) {
  return (
    <PanelBody>
      {state.pending.length === 0 && <p class="muted">Nobody is waiting at the gate.</p>}
      <PendingCatches
        cards={state.pending}
        creatures={state.creatures}
        busy={busy}
        actions={actions}
      />
    </PanelBody>
  );
}
