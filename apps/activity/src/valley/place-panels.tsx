/**
 * The drawers every canvas place builds the same way (`PlaceCanvas`'s `CanvasPanel`):
 *
 * - `HelperPanel`: the helper's seat at the builders' table, a one-step `ui/Wizard` with the creature list (a tap picks).
 * - `projectBoardPanel` / `ProjectBoardBody`: the project board in the left drawer.
 * - `EveryoneList`: the left drawer's list of everyone at a place (the Bonfire's resting creatures, the Paddock's creatures), a tap opens that
 *   creature in the right drawer (U22: one list, built one way).
 * - `CreatureDrawer`: one creature summed up (`CreatureSummary`) with its one action pinned under it.
 */
import type { ComponentChildren } from 'preact';
import type { Creature, GameState, ValleyVisit } from '../api';
import { baseOption } from '../roster-picker';
import { CreatureList } from '../ui/CreatureList';
import { useWizard } from '../ui/use-wizard';
import { WizardView } from '../ui/Wizard';
import {
  CommonsBoard,
  REMOVE_ID,
  seatOptions,
  type CommonsActions,
  type CommonsStart,
} from './CommonsBoard';
import { CreatureSummary } from './CreatureSummary';
import { PanelBody, type CanvasPanel, type Opener } from './PlaceCanvas';
import { commonsOf } from './commons-view';

/** A place's helper post: where it is, who holds it, and the game's action that moves a creature there. */
export interface HelperPost {
  /** The creature that helps now, or null. */
  creatureId: string | null;
  actions: CommonsActions;
}

export function HelperPanel({
  visit,
  creatures,
  helper,
  onClose,
  place,
  title,
  backLabel,
}: {
  visit: ValleyVisit;
  creatures: readonly Creature[];
  helper: HelperPost;
  onClose: () => void;
  /** The place whose communal seat this is (every place's builders' corner uses the same panel). */
  place: string;
  title: string;
  backLabel: string;
}) {
  const wizard = useWizard([{ id: 'who', title, backLabel }], { onExit: onClose });
  const seat = commonsOf(visit)?.communal.find((c) => c.place === place);
  return (
    <PanelBody>
      <WizardView wizard={wizard}>
        <div class="dr-stack">
          <p class="sp-note">A creature at another post swaps places with this one.</p>
          <CreatureList
            options={seatOptions(creatures, visit, seat?.seatId ?? null, helper.creatureId)}
            selection={{
              mode: 'pick',
              label: title,
              onPick: (id) => {
                void helper.actions.post(place, id === REMOVE_ID ? null : id).then(() => {
                  onClose();
                });
              },
            }}
            placedNote="Posted · swaps here"
            showEffects={false}
            reasonSide
            class="flat"
          />
        </div>
      </WizardView>
    </PanelBody>
  );
}

/** What a project board needs from its place. */
export interface ProjectBoardArgs {
  visit: ValleyVisit;
  creatures: readonly Creature[];
  /** The player's Acorns (the `bait` balance). */
  acorns: number;
  busy: boolean;
  /** Absent: the place has no project on offer, and the board shows no list. */
  commons: CommonsActions | undefined;
  /** What the board opens at the start (the workbench and the tests show each). */
  start?: CommonsStart | undefined;
  /** A note above the board (the hearth's line). */
  intro?: ComponentChildren;
  /** Drops a creature on the board's own seat (`data-seat`), and which seat a hand is over. */
  dropId?: string;
  over?: boolean;
  /** Draws the body in the `fc-hub` column (default); false for a board that stands alone. */
  hub?: boolean;
}

/** The body of a project board (inside a `PanelBody`). */
export function ProjectBoardBody({
  place,
  visit,
  creatures,
  acorns,
  busy,
  commons,
  start,
  intro,
  dropId,
  over,
  hub = true,
}: ProjectBoardArgs & { place: string }) {
  const board = (
    <>
      {intro}
      {commons !== undefined && (
        <CommonsBoard
          place={place}
          host="panel"
          visit={visit}
          creatures={creatures}
          acorns={acorns}
          busy={busy}
          actions={commons}
          {...(dropId === undefined ? {} : { dropId })}
          {...(over === undefined ? {} : { over })}
          {...(start?.view === undefined
            ? {}
            : {
                start: {
                  view: start.view,
                  ...(start.row === undefined ? {} : { row: start.row }),
                },
              })}
        />
      )}
    </>
  );
  return <PanelBody>{hub ? <div class="fc-hub">{board}</div> : board}</PanelBody>;
}

/** The project board's drawer (left): the one panel every place with a project opens from its table. */
export function projectBoardPanel(
  place: string,
  args: ProjectBoardArgs & {
    /** The table the board was opened from. */
    from: Opener | null;
    onClose: () => void;
  },
): CanvasPanel {
  const { from, onClose, ...board } = args;
  return {
    title: 'Project board',
    // The board's own steps (give, the plaque, the collection) have their Back: the panel's head is the title and the X, as every wizard's.
    wizard: true,
    returnFocusTo: from,
    onClose,
    children: <ProjectBoardBody place={place} {...board} />,
  };
}

/**
 * One creature in a place's drawer: its summary (`CreatureSummary`; the drawer's title is its name) and, pinned under it, the one
 * thing it can do here (`footer`, a wizard footer's gold button).
 */
export function CreatureDrawer({
  creature,
  state,
  doing,
  gain,
  footer,
  children,
}: {
  creature: Creature;
  state: Pick<GameState, 'loungerId' | 'loungeXp' | 'serverFirsts'>;
  doing: string;
  gain?: string | undefined;
  footer?: ComponentChildren;
  /** The place's own note under the summary. */
  children?: ComponentChildren;
}) {
  return (
    <PanelBody footer={footer}>
      <CreatureSummary creature={creature} state={state} doing={doing} gain={gain}>
        {children}
      </CreatureSummary>
    </PanelBody>
  );
}

/**
 * The list of everyone at a place, in the left drawer: each creature's picture, name and level with one short note (what it gained, where it
 * is), a tap picking it (the place opens that creature in the right drawer). The same `ui/CreatureList` in `pick` mode, `flat`, no chips,
 * at every place (U22).
 */
export function EveryoneList({
  rows,
  label,
  onPick,
}: {
  rows: readonly { creature: Parameters<typeof baseOption>[0]; note: string }[];
  /** The list's spoken name. */
  label: string;
  onPick: (creatureId: string) => void;
}) {
  return (
    <PanelBody>
      <CreatureList
        options={rows.map((r) => ({ ...baseOption(r.creature), note: r.note }))}
        selection={{ mode: 'pick', label, onPick }}
        chips={false}
        class="flat"
      />
    </PanelBody>
  );
}
