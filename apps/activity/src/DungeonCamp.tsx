import { useRef, useState } from 'preact/hooks';
import type { Creature } from './api';
import {
  CampActions,
  CampArrange,
  CampKeepsakes,
  CampOut,
  CampStage,
  useCampSwap,
} from './DungeonCampSteps';
import { keepsakeAct, restAct, swapAct, swapOptions } from './dungeon-run';
import { CAMP_TITLE } from './dungeon-text';
import type {
  DungeonAct,
  DungeonKeepsakeView,
  DungeonPack,
  DungeonRunCreature,
} from './dungeon-types';
import { IN_TEAM_NOTE } from './roster-picker';
import { RevealShell } from './ui/RevealShell';
import { RosterPicker } from './ui/RosterPicker';
import { useWizard, type WizardStep } from './ui/use-wizard';
import { WizardView } from './ui/Wizard';

type Step = 'menu' | 'keepsake' | 'out' | 'arrange';

/**
 * The camp's steps on the shared wizard (`ui/Wizard`): a branching flow. The menu opens either the keepsake
 * step (a pick acts) or the swap chain (who comes in, from a picker sheet, then `out`, then `arrange`). Back from
 * `out` is the menu, though `keepsake` stands before it in the list. The menu is drawn by the card itself
 * (no head); the other steps get the wizard's head, level 4 under the card's heading.
 */
const CAMP_STEPS: readonly WizardStep<Step>[] = [
  { id: 'menu', title: CAMP_TITLE, backLabel: 'to the camp' },
  { id: 'keepsake', title: 'Take a keepsake', backLabel: 'to the camp' },
  { id: 'out', title: 'Who goes home?', backLabel: 'to the camp', back: 'menu' },
  { id: 'arrange', title: 'Arrange your row', backLabel: 'to who goes home' },
];

interface Props {
  /** The row now, left to right. */
  team: readonly DungeonRunCreature[];
  pack: DungeonPack;
  /** The camp the run stands at: the two keepsakes on offer (stored by the server) and the Rest's share. */
  camp: { offers: readonly DungeonKeepsakeView[]; restBp: number };
  /** Everything the player owns: Swap brings one of those that are not in the row. */
  creatures: readonly Creature[];
  busy: boolean;
  /** 2 on a run of combat v2: a creature at 0 HP is out (greyed, "Out") until the camp swaps it. */
  rules?: 2 | undefined;
  /** The player chose: the act to send (a camp choice with the row's order, or heading home). */
  onAct: (act: DungeonAct) => void;
  /**
   * Open at this step (the workbench shows each); `initialIncoming` is who is coming in for the
   * `out` and `arrange` steps, and `initialOut` who goes home for `arrange`.
   */
  initialStep?: Step;
  initialIncoming?: string;
  initialOut?: string;
}

/**
 * The camp, halfway up the map, as a card (the dungeon page). Pick one thing: Rest (standing creatures recover part of their HP),
 * take a keepsake (one of two), or Swap (a creature from the collection comes in at full HP, and
 * one of the row goes home; the knocked-out one is easy to see). The row sits above the choices and can be rearranged
 * for free by dragging; the order goes along with the choice. A Swap has one more step after
 * "who goes home": the row as it will stand, which can be rearranged before the swap is confirmed. Apart
 * from the three, the player may head home and keep the whole pack; that asks once more before it
 * ends the run. Who comes in is a picker sheet; the rest are steps of the shared wizard. The pieces are `DungeonCampSteps` (the
 * Cave's drawer puts them together its own way). The server checks every act again: this only builds them.
 */
export function DungeonCamp({
  team,
  pack,
  camp,
  creatures,
  busy,
  rules,
  onAct,
  initialStep,
  initialIncoming,
  initialOut,
}: Props) {
  const swap = useCampSwap(team, { incoming: initialIncoming, out: initialOut });
  const wizard = useWizard(CAMP_STEPS, { initial: initialStep });
  const step = wizard.step;
  const [picking, setPicking] = useState(false);
  const swapButton = useRef<HTMLButtonElement>(null);
  const comesIn = creatures.find((c) => c.id === swap.incoming);

  return (
    <RevealShell
      id="dungeon-camp-heading"
      title={CAMP_TITLE}
      class="dungeon-camp"
      pix
      arrive
      footer={<></>}
    >
      {step === 'menu' && (
        <>
          <CampStage
            team={team}
            creatures={creatures}
            order={swap.order}
            busy={busy}
            rules={rules}
            onOrder={swap.setOrder}
          />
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
              setPicking(true);
            }}
            onHome={() => {
              onAct({ type: 'home' });
            }}
            swapRef={swapButton}
          />
        </>
      )}

      {step !== 'menu' && (
        <WizardView key={step} wizard={wizard} level={4} focus disabled={busy} class="camp-step">
          {step === 'keepsake' && (
            <CampKeepsakes
              offers={camp.offers}
              busy={busy}
              onPick={(id) => {
                onAct(keepsakeAct(swap.order, id));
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
      )}

      {picking && (
        <RosterPicker
          title="Choose who comes in"
          status="Anyone you own that is not in the row"
          options={swapOptions(creatures, swap.order)}
          showEffects={false}
          placedNote={IN_TEAM_NOTE}
          anchor={() => swapButton.current}
          onPick={(id) => {
            setPicking(false);
            swap.pickIncoming(id);
            wizard.goTo('out');
          }}
          onClose={() => {
            setPicking(false);
          }}
        />
      )}
    </RevealShell>
  );
}
