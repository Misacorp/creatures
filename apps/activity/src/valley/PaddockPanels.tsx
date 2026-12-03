/**
 * What a click in the Paddock's canvas opens (`PaddockCanvas.tsx` holds the state; the side rule is `PlaceCanvas`'s):
 *
 * - `CreatureStep` (right drawer, a page on a phone): a creature's own page, the shared `CreaturePageStep` (the Creatures page's page, with
 *   the pickers and the evolve screen as further steps). Helping build is the helper seat's and the drag's, not this page's.
 * - `GatePanel` (right drawer): the newcomers waiting at the gate, the same cards and the one Confirm as the Creatures page had: keep, release,
 *   fuse or teach, and the gate's auto-answer line on each.
 * - `HelperPanel` (`place-panels.tsx`, right drawer): the builders' corner's helper seat.
 *
 * Nothing here decides anything: every choice is the game's action and the server answers.
 */
import type { GameState } from '../api';
import { PendingCatches } from '../PendingCatches';
import type { CatchChoiceActions } from '../find-view';
import { PanelBody } from './PlaceCanvas';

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
