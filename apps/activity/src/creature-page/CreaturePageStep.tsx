import { useState } from 'preact/hooks';
import type { Creature, GameState } from '../api';
import { CreaturePage, type CardActions } from '../CreaturePage';
import { EvolveContent } from '../EvolveDrawer';
import type { PageFocus } from '../creature-card-view';
import { creatureName } from '../game';
import type { GearState } from '../gear-types';
import type { CreatureGames } from '../games-types';
import type { FlipProps } from '../ui/flip-logic';
import { StepBody, StepHold } from '../valley/PanelStep';
import { stepFrame } from './picker-frame';

type CreaturePageProps = Parameters<typeof CreaturePage>[0];

/**
 * A creature's own page as a step of a canvas drawer (the Paddock's, the raid's, the Cave's): the page with its pickers (gear, Talent
 * Book, Knack) and the evolve screen as further steps of the same drawer, never a sheet over it. Back on the page calls `onBack`
 * (to the creature's drawer); Back on a picker or on Evolve returns to the page. Put it straight in a panel's `children`: the page
 * draws the panel's body itself so a step's footer can be pinned. `flip` (optional) adds the arrows to the creature before and after
 * in a team.
 */
export function CreaturePageStep({
  creature,
  state,
  gear,
  busy,
  actions,
  loadGames,
  onBack,
  onAnswerCatch,
  backLabel = "the creature's card",
  flip,
  taste,
  focus = null,
  startEvolving = false,
  hideBack = false,
}: {
  creature: Creature;
  state: GameState;
  gear: GearState | null;
  busy: boolean;
  actions: CardActions;
  loadGames?: ((creatureId: string) => Promise<CreatureGames>) | undefined;
  onBack: () => void;
  /** "Answer a waiting catch" on the page: the gate. */
  onAnswerCatch: () => void;
  flip?: FlipProps | undefined;
  /** Where Back goes, said to screen readers ("Back to the creature's card"): the drawer's own step before the page. */
  backLabel?: string;
  /** The taste variations to show (the workbench's); absent: the game's own (`creature-page/taste`). */
  taste?: Pick<CreaturePageProps, 'layout' | 'slotShape' | 'equipBeat'> | undefined;
  /** A part of the page to open on (a gear slot or the talents), when the page was opened from a card's icon. */
  focus?: PageFocus;
  /** Open on the evolve step (a card's Evolve took the player here). */
  startEvolving?: boolean;
  /** The page is the drawer's first step: the X closes it, so no Back button is drawn (a deeper step keeps its own). */
  hideBack?: boolean;
}) {
  const [evolving, setEvolving] = useState(startEvolving);
  const close = (): void => {
    setEvolving(false);
  };
  // Evolve is a step of this panel (no sheet over a drawer): the page stays mounted under it, and Back returns to it.
  const step = evolving ? (
    <EvolveContent
      creature={creature}
      busy={busy}
      onEvolve={(c, species) => {
        setEvolving(false);
        actions.onEvolve(c, species);
      }}
    >
      {({ body, footer }) => (
        <StepBody
          title={`Evolve ${creatureName(creature)}`}
          backLabel={`to ${creatureName(creature)}`}
          onBack={close}
          footer={footer}
          focusBack
        >
          {body}
        </StepBody>
      )}
    </EvolveContent>
  ) : null;
  return (
    <StepHold
      step={step}
      list={
        <CreaturePage
          key={creature.id}
          creature={creature}
          state={state}
          gear={gear}
          busy={busy}
          actions={{
            ...actions,
            onEvolve: () => {
              setEvolving(true);
            },
          }}
          focus={focus}
          backLabel={backLabel}
          hideBack={hideBack}
          onBack={onBack}
          onAnswerCatch={onAnswerCatch}
          loadGames={loadGames}
          flip={flip}
          {...taste}
          // A new frame each render is fine: it places the same `PickerSteps`, so a picker's step keeps its place.
          frame={stepFrame()}
        />
      }
    />
  );
}
