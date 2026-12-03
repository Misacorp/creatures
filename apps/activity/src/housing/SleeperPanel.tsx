/**
 * The right drawer of a bed with a sleeper in it (a tap on the sleeper's seat): the same card a valley seat shows for a seated creature
 * (`valley/SchoolPanels` `SeatPanel`): the creature in the shared `ui/CreatureList` (`show`), the one quiet action under it, and a note
 * on how to swap (pick another creature from the tray, then tap this bed). Not gold: sending someone out of bed is not the step's
 * positive action (one gold action per step). The server decides; this only asks.
 */
import type { Creature } from '../api';
import { baseOption } from '../roster-picker';
import { ActionButton } from '../ui/ActionButton';
import { CreatureList } from '../ui/CreatureList';
import { useWizard } from '../ui/use-wizard';
import { WizardView } from '../ui/Wizard';
import { PanelBody } from '../valley/PlaceCanvas';

export function SleeperPanel({
  creature,
  busy,
  onSendHome,
  onClose,
}: {
  creature: Pick<Creature, 'id' | 'species' | 'nickname' | 'level'>;
  busy: boolean;
  /** Asks the server to empty the bed. */
  onSendHome: () => void;
  onClose: () => void;
}) {
  const wizard = useWizard([{ id: 'sleeper', title: 'Sleeper', backLabel: 'to the room' }], {
    onExit: onClose,
  });
  return (
    <PanelBody>
      <WizardView wizard={wizard}>
        <div class="dr-stack">
          <CreatureList
            options={[{ ...baseOption(creature), note: 'Asleep here' }]}
            selection={{ mode: 'show', label: 'Sleeper' }}
            chips={false}
            class="flat"
          />
          <p class="sp-note">To swap, pick another creature below, then tap this bed.</p>
          <ActionButton label="Send home" quiet wide disabled={busy} onClick={onSendHome} />
        </div>
      </WizardView>
    </PanelBody>
  );
}
