/**
 * The Signpost as a canvas (Misa, 2026-11-11; the rule is "A place is a canvas" in `ux-patterns.md`; the scouts are `systems/scouts.md`).
 * The place opens on its scene: the road and its signpost, the scouts standing at their seats in front of it, the dashed outline of the next
 * seat with its price, and two props, the crate of finds waiting in the packs and the plans table of the project board. A click on the
 * signpost opens the expedition map as the canvas (`SignpostMap`: the Expeditions screen's map with the scouts at the place they are
 * at), which pans by drag, wheel and trackpad, and a click on a destination there opens its drawer (`DestinationPanel`: who scouts
 * there, seat, kit, confirm; for a scout already there its pack, change, move and rest). Nothing scrolls, nothing is a page of forms.
 *
 * What a click opens follows the side rule (`PlaceCanvas`): the right drawer is for the one thing that was clicked (a destination, a seat,
 * the new-seat step), the left drawer for the collections that belong to no one spot (the packs of every seat, the project board). A phone
 * shows the open panel as its own page. Every action is the game's and the server decides.
 */
import { communalDrop, cornerState, helperDrop } from './builders-corner';
import { placeDrop } from './place-drop';
import type { Creature, ValleyVisit } from '../api';
import { creatureName } from '../game';
import { dropOutcome } from '../slot-outcome';
import { Bar } from '../ui/Bar';
import { PriceLine } from '../ui/CountBadge';
import { type CommonsActions } from './CommonsBoard';
import { DestinationPanel, SeatBuyPanel, type DestinationStep } from './DestinationPanel';
import {
  CanvasTools,
  PanelBody,
  PlaceCanvas,
  openerOf,
  type CanvasPanel,
  type CanvasToolSpec,
  type Opener,
} from './PlaceCanvas';
import { SignpostMap, signpostMapScale } from './SignpostMap';
import type { SignpostActions } from './SignpostSeats';
import { useSize } from './parts';
import { CanvasTray, useCanvasDrop } from './Tray';
import { Pic } from './parts';
import { CRATE_PROP, PLANS_PROP } from './forge-props';
import { NO_TAG_STATE } from './CreatureSummary';
import { projectBoardPanel } from './place-panels';
import { trayCardPanel, type TrayCard } from './tray-card';
import { usePlaceDrawers } from './use-place-drawers';
import { type TrayInput } from './tray-state';
import { commonsOf } from './commons-view';
import { fullPackCount } from './signpost-canvas';
import { signpostMapPlaces } from './signpost-map';
import { fitPreview, packLine, placeName, seatPrice } from './signpost-view';

/** The id of the card a hand drops a creature on to help build (the project board's communal seat). */

/** The right drawer: the one thing that was clicked. */
type Right =
  | {
      kind: 'place';
      id: string;
      start: DestinationStep;
      seatId: string | null;
      from: Opener | null;
    }
  | { kind: 'buy'; from: Opener | null }
  | TrayCard;

/** The left drawer: a collection. */
type Left = { kind: 'packs' | 'board'; from: Opener | null };

/** What the canvas can open at the start (the workbench and the tests show each). */
export interface SignpostCanvasStart {
  /** A destination's drawer to open (on the map), with the step and the seat it starts from. */
  place?: string;
  step?: DestinationStep;
  seatId?: string;
  buy?: boolean;
  packs?: boolean;
  board?: boolean;
}

export interface SignpostCanvasProps {
  visit: ValleyVisit;
  creatures: readonly Creature[];
  trayInput: TrayInput;
  acorns: number;
  busy: boolean;
  error?: string | null;
  actions: SignpostActions;
  commons?: CommonsActions | undefined;
  /** The card of a tapped tray creature has this button: the Paddock. */
  onOpenPaddock: () => void;
  start?: SignpostCanvasStart | undefined;
}

function startRight(start: SignpostCanvasStart | undefined, visit: ValleyVisit): Right | null {
  if (start?.place !== undefined) {
    return {
      kind: 'place',
      id: start.place,
      start: start.step ?? 'hub',
      seatId: start.seatId ?? null,
      from: null,
    };
  }
  if (start?.buy === true && visit.seatPrices.next !== null) return { kind: 'buy', from: null };
  return null;
}

export function SignpostCanvas(props: SignpostCanvasProps) {
  const { visit, creatures, trayInput, acorns, busy, actions, commons, start } = props;
  const error = props.error ?? null;
  const { right, left, openRight, openLeft, closeRight, closeLeft, setRight } = usePlaceDrawers<
    Right,
    Left
  >(() => ({
    right: startRight(start, visit),
    left:
      start?.packs === true
        ? { kind: 'packs', from: null }
        : start?.board === true
          ? { kind: 'board', from: null }
          : null,
  }));

  const creatureOf = (id: string | null): Creature | undefined =>
    id === null ? undefined : creatures.find((c) => c.id === id);

  const signpostPost = cornerState(visit, 'signpost', commons, creatures).post;
  const drop = useCanvasDrop({
    busy,
    onDrop: (creatureId, seatId) => {
      const rule = placeDrop({
        place: 'signpost',
        creatureId,
        target: seatId,
        helperId: signpostPost?.creatureId ?? null,
        seats: visit.seats,
        swap: true,
      });
      if (rule.kind === 'none') {
        return dropOutcome('none', null, null, rule.reason === 'cancelled' ? 'Cancelled.' : '');
      }
      if (rule.kind === 'help') {
        return helperDrop('signpost', creatureId, signpostPost, commons)
          ? dropOutcome('valid', null, null, '')
          : dropOutcome('none', null, null, '');
      }
      void actions.post({ seatId: rule.seat, creatureId });
      return dropOutcome('valid', null, null, '');
    },
  });
  const carried = creatureOf(drop.drag.drag?.creatureId ?? null);
  // The map's size, for its scale (the host holds the map and the tray).
  const size = useSize(drop.stripRef);
  // A hand over a seat previews the change in its fit before the drop (V-POST-4).
  const overSeat = visit.seats.find((s) => s.id === drop.over);
  const preview =
    carried !== undefined && overSeat !== undefined
      ? fitPreview(carried, overSeat, visit, creatures)
      : null;

  const nextPrice = visit.seatPrices.next;
  const commonsView = commonsOf(visit);
  const fullPacks = fullPackCount(visit.seats);

  const selected = right?.kind === 'place' ? right.id : null;
  const mapPlaces = signpostMapPlaces(visit, creatures, selected);
  const mapScale = signpostMapScale(size.width, size.height);

  // --- The drawers' panels ---

  let rightPanel: CanvasPanel | null = null;
  if (right !== null) {
    const from = right.from;
    const close = (): void => {
      closeRight();
    };
    if (right.kind === 'place') {
      rightPanel = {
        title: placeName(right.id),
        closeOnly: true,
        returnFocusTo: from,
        backLabel: 'to the map',
        onClose: close,
        children: (
          <DestinationPanel
            key={`${right.id}:${right.start}:${right.seatId ?? ''}`}
            visit={visit}
            destinationId={right.id}
            creatures={creatures}
            acorns={acorns}
            busy={busy}
            error={error}
            actions={actions}
            start={right.start}
            seatId={right.seatId}
            onClose={close}
          />
        ),
      };
    } else if (right.kind === 'creature') {
      const tapped = creatureOf(right.creatureId);
      if (tapped !== undefined) {
        rightPanel = trayCardPanel({
          creature: tapped,
          input: trayInput,
          tagState: NO_TAG_STATE,
          backLabel: 'to the map',
          from,
          onClose: close,
          onPaddock: props.onOpenPaddock,
        });
      }
    } else {
      rightPanel = {
        title: 'The signpost',
        closeOnly: true,
        returnFocusTo: from,
        onClose: close,
        children: (
          <SeatBuyPanel
            visit={visit}
            acorns={acorns}
            busy={busy}
            error={error}
            actions={actions}
            onClose={close}
          />
        ),
      };
    }
  }

  let leftPanel: CanvasPanel | null = null;
  if (left !== null) {
    const base = {
      returnFocusTo: left.from,
      onClose: () => {
        closeLeft();
      },
    };
    if (left.kind === 'packs') {
      leftPanel = {
        ...base,
        title: 'Packs',
        children: (
          <PanelBody>
            {visit.seats.length === 0 && (
              <p class="muted">Take a seat, and what your scouts find waits here.</p>
            )}
            {(visit.seats.length > 0 || nextPrice !== null) && (
              <ul class="sg-packs" aria-label="The packs">
                {visit.seats.map((seat, i) => {
                  const scout = creatureOf(seat.creatureId);
                  const name = `Seat ${String(i + 1)}${scout === undefined ? '' : `: ${creatureName(scout)}`}`;
                  return (
                    <li key={seat.id}>
                      <button
                        type="button"
                        class="sp-line sp-pack"
                        data-seat={seat.id}
                        aria-label={`${name}, ${placeName(seat.destination)}. ${packLine(seat)}. Show this seat`}
                        onClick={(event) => {
                          setRight({
                            kind: 'place',
                            id: seat.destination,
                            start: scout === undefined ? 'who' : 'seat-view',
                            seatId: seat.id,
                            from: { el: event.currentTarget, byKeyboard: false },
                          });
                        }}
                      >
                        <Bar
                          value={seat.store.hours}
                          max={seat.store.capHours}
                          label={name}
                          class="sp-bar"
                        />
                        <span class="sp-pack-text">
                          {name}, {placeName(seat.destination)}, {packLine(seat)}
                        </span>
                      </button>
                    </li>
                  );
                })}
                {nextPrice !== null && (
                  <li>
                    <button
                      type="button"
                      class="sp-line sp-pack"
                      disabled={busy}
                      aria-label="A new seat. Buy it"
                      onClick={(event) => {
                        setRight({ kind: 'buy', from: openerOf(event.currentTarget) });
                      }}
                    >
                      <span class="sp-pack-text">
                        A new seat <PriceLine price={seatPrice(nextPrice)} />
                      </span>
                    </button>
                  </li>
                )}
              </ul>
            )}
          </PanelBody>
        ),
      };
    } else {
      leftPanel = projectBoardPanel('signpost', {
        visit,
        creatures,
        acorns,
        busy,
        commons,
        dropId: communalDrop('signpost'),
        over: drop.over === communalDrop('signpost'),
        hub: false,
        from: left.from,
        onClose: closeLeft,
      });
    }
  }

  // --- The map: the place ---

  const main = (
    <SignpostMap
      places={mapPlaces}
      selected={selected}
      night={visit.night}
      scale={mapScale}
      onPick={(id) => {
        setRight(
          right?.kind === 'place' && right.id === id
            ? right
            : { kind: 'place', id, start: 'hub', seatId: null, from: null },
        );
      }}
    />
  );

  // The map's two corner buttons: the collections of the left drawer (the shared tool buttons, in the canvas's `overlay`).
  const tools: CanvasToolSpec[] = [
    {
      id: 'packs',
      name: `The packs${fullPacks > 0 ? `: ${String(fullPacks)} full` : ''}. Open`,
      picture: <Pic sprite={CRATE_PROP} scale={2} />,
      label: 'Packs',
      expanded: left?.kind === 'packs',
      count: fullPacks,
      onOpen: (opener) => {
        openLeft({ kind: 'packs', from: opener });
      },
    },
    ...(commonsView === null
      ? []
      : [
          {
            id: 'board',
            name: 'The project board. Open',
            picture: <Pic sprite={PLANS_PROP} scale={2} />,
            label: 'Project board',
            expanded: left?.kind === 'board',
            onOpen: (opener: Opener) => {
              openLeft({ kind: 'board', from: opener });
            },
          },
        ]),
  ];

  return (
    <div class="pc-host" {...drop.host}>
      <PlaceCanvas
        label="Signpost"
        pan={false}
        scene={main}
        left={leftPanel}
        right={rightPanel}
        overlay={<CanvasTools tools={tools} layout="column" label="The map" />}
        error={right === null && left === null ? error : null}
        below={
          <CanvasTray
            creatures={creatures}
            input={trayInput}
            label="Creatures to post"
            filterBusy
            tapLabel="Opens its card."
            drag={drop.drag}
            onPick={(id) => {
              openRight({ kind: 'creature', creatureId: id, from: null });
            }}
          />
        }
      />
      {preview !== null && (
        <p class="sp-line sp-preview sg-preview" data-arrow={preview.arrow} role="status">
          <span class="sp-arrow" aria-hidden="true" />
          <span>{preview.text}</span>
        </p>
      )}
    </div>
  );
}
