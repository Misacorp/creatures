/**
 * The camp in the Cave's drawer: the camp's pieces (`DungeonCampSteps`) as steps of one wizard, so Back works as it does everywhere and
 * nothing opens over the drawer (who comes in is a creature list step, not a sheet). The head with Back is on every step but the first
 * (the drawer's own X closes it: `onExit`). The first step's choices are pinned at the foot, Rest the gold one, heading home last.
 */
import type { Creature } from '../api';
import {
  CampActions,
  CampArrange,
  CampKeepsakes,
  CampOut,
  CampStage,
  CampWho,
  useCampSwap,
} from '../DungeonCampSteps';
import { keepsakeAct, restAct, swapAct } from '../dungeon-run';
import type {
  DungeonAct,
  DungeonKeepsakeView,
  DungeonPack,
  DungeonRunCreature,
} from '../dungeon-types';
import { useWizard, type WizardStep } from '../ui/use-wizard';
import { WizardView } from '../ui/Wizard';
import { PanelBody } from '../valley/PlaceCanvas';

type Step = 'menu' | 'keepsake' | 'who' | 'out' | 'arrange';

const STEPS: readonly WizardStep<Step>[] = [
  // No title of its own: the drawer is called Camp.
  { id: 'menu', title: '', backLabel: 'to the cave' },
  { id: 'keepsake', title: 'Take a keepsake', backLabel: 'to the camp', back: 'menu' },
  { id: 'who', title: 'Choose who comes in', backLabel: 'to the camp', back: 'menu' },
  { id: 'out', title: 'Who goes home?', backLabel: 'to who comes in', back: 'who' },
  { id: 'arrange', title: 'Arrange your row', backLabel: 'to who goes home', back: 'out' },
];

export function CampPanel({
  team,
  pack,
  camp,
  creatures,
  busy,
  rules,
  onAct,
  onExit,
}: {
  team: readonly DungeonRunCreature[];
  pack: DungeonPack;
  camp: { offers: readonly DungeonKeepsakeView[]; restBp: number };
  creatures: readonly Creature[];
  busy: boolean;
  rules?: 2 | undefined;
  onAct: (act: DungeonAct) => void;
  /** Back from the first step. */
  onExit: () => void;
}) {
  const swap = useCampSwap(team);
  const wizard = useWizard(STEPS, { onExit });
  const step = wizard.step;
  const comesIn = creatures.find((c) => c.id === swap.incoming);
  const wizardView = (
    <WizardView
      key={step}
      wizard={wizard}
      focus={step !== 'menu'}
      disabled={busy}
      class="dungeon-camp camp-step"
    >
      {step === 'menu' && (
        <CampStage
          team={team}
          creatures={creatures}
          order={swap.order}
          busy={busy}
          rules={rules}
          onOrder={swap.setOrder}
        />
      )}
      {step === 'keepsake' && (
        <CampKeepsakes
          offers={camp.offers}
          busy={busy}
          onPick={(id) => {
            onAct(keepsakeAct(swap.order, id));
          }}
        />
      )}
      {step === 'who' && (
        <CampWho
          creatures={creatures}
          order={swap.order}
          onPick={(id) => {
            swap.pickIncoming(id);
            wizard.goTo('out');
          }}
        />
      )}
      {step === 'out' && (
        <CampOut
          team={team}
          order={swap.order}
          comesIn={comesIn}
          chosen={swap.incoming !== null}
          busy={busy}
          rules={rules}
          onPick={(id) => {
            swap.pickOut(id);
            wizard.goTo('arrange');
          }}
        />
      )}
      {step === 'arrange' && (
        <CampArrange
          team={team}
          creatures={creatures}
          arranged={swap.arranged}
          busy={busy}
          rules={rules}
          ready={swap.incoming !== null && swap.outId !== null}
          onChange={swap.setArranged}
          onConfirm={() => {
            if (swap.incoming !== null && swap.outId !== null)
              onAct(swapAct(swap.arranged, swap.outId, swap.incoming));
          }}
        />
      )}
    </WizardView>
  );
  return (
    <PanelBody
      footer={
        step === 'menu' ? (
          <CampActions
            creatures={creatures}
            pack={pack}
            offers={camp.offers}
            restBp={camp.restBp}
            order={swap.order}
            busy={busy}
            onRest={() => {
              onAct(restAct(swap.order));
            }}
            onKeepsake={() => {
              wizard.goTo('keepsake');
            }}
            onSwap={() => {
              wizard.goTo('who');
            }}
            onHome={() => {
              onAct({ type: 'home' });
            }}
          />
        ) : undefined
      }
    >
      {wizardView}
    </PanelBody>
  );
}
