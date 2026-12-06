/**
 * The School as a canvas (the rule is "A place is a canvas" in `ux-patterns.md`): the schoolyard fills the view and everything is done
 * by clicking something in it. Nothing scrolls. The place opens straight on this scene (no page under it); the HUD's back leaves for the
 * valley.
 *
 * In the scene: the visiting teacher at the lectern (a tap opens the talent and who of the player's would learn it), the bench's two
 * student seats (a seated student is a tap with its plate: that student; a free seat is a ground marker: pick who to send), the
 * graduation stage in front of the yard (a tap opens the graduation: who is ready, the next ceremony), and, while the School has a
 * project being built, the builders' corner (`BuildersCorner`, the one every place draws) clearly apart from the yard: its table opens
 * the project board (left drawer), the helper's spot beside it picks who helps build (right drawer). Under the scene stays the creature
 * tray: a hand can carry a creature onto a free seat (or the helper's spot), as at the Forge; a tap on a tray creature opens its card.
 *
 * What a click opens follows the side rule (`PlaceCanvas`): the right drawer is for the one thing that was clicked (the teacher, a
 * seat, the stage, the helper's spot, a tray creature), the left for the collection that belongs to no one spot (the project board). A
 * phone shows the open panel as its own page. The scene keeps one size and place for the whole visit; drawers lie over its edges. Every
 * action is the game's and the server decides.
 */
import { useMemo } from 'preact/hooks';
import type { Creature, GameState, SchoolState, ValleyVisit } from '../api';
import { creatureName } from '../game';
import { dropOutcome } from '../slot-outcome';
import { type CommonsActions, type CommonsStart } from './CommonsBoard';
import { BuildersCorner, cornerWords } from './BuildersCorner';
import { NO_TAG_STATE } from './CreatureSummary';
import { HonourRibbon, useHonour } from './HonourRibbon';
import {
  CanvasTarget,
  PlaceCanvas,
  SeatTarget,
  type CanvasPanel,
  type Opener,
} from './PlaceCanvas';
import { PLATES_Z } from './PlaceScene';
import { SceneFrame, type SceneGeometry } from './SceneFrame';
import { GraduationPanel, SeatPanel, TeacherPanel } from './SchoolPanels';
import { StandingCreature } from './StandingCreature';
import { CanvasTray, useCanvasDrop } from './Tray';
import { At } from './parts';
import { cornerState, helperDrop } from './builders-corner';
import { placeDrop } from './place-drop';
import { commonsOf, hearthLine, placeOf } from './commons-view';
import { HelperPanel, projectBoardPanel } from './place-panels';
import { placeLayout, placeScale } from './place-layout';
import {
  STAGE_BOX,
  lecternBox,
  schoolFit,
  schoolSceneDraw,
  freeSeatBox,
  seatBox,
  type TargetBox,
} from './school-canvas';
import type { SchoolActions } from './school-feed';
import { teacherSpecies } from './school-yard';
import {
  NOTHING_TO_TEACH_LINE,
  NO_TEACHER_LINE,
  ceremonyWhen,
  isSchoolHere,
  readyLine,
  teacherLine,
  teaching,
} from './school-view';
import { trayCardPanel } from './tray-card';
import type { TrayInput } from './tray-state';
import { usePlaceDrawers } from './use-place-drawers';
import { depthOf } from './valley-logic';

/** What a carried creature lands on: a seat by the server's index (the helper's spot is `communalDrop('school')`). */
const seatDropId = (index: number): string => `school-seat-${String(index)}`;

/** The right drawer: the one thing that was clicked. */
type Right =
  | { kind: 'teacher' | 'graduation' | 'helper'; from: Opener | null }
  | { kind: 'seat'; index: number; from: Opener | null }
  | { kind: 'creature'; id: string; from: Opener | null };

/** The left drawer: a collection. */
type Left = { kind: 'board'; from: Opener | null };

/** What is open at the start (the workbench and the tests show each). */
export type SchoolStart = CommonsStart & {
  teacher?: boolean;
  seat?: number;
  graduation?: boolean;
  sheet?: boolean;
  helper?: boolean;
};

/** One student on its seat: the creature idling, wearing its honour (V-TRIAL-1). */
function Student({
  creature,
  g,
  x,
  y,
}: {
  creature: Creature;
  g: SceneGeometry;
  x: number;
  y: number;
}) {
  const honour = useHonour(creature.id);
  return (
    <At x={g.X(x)} y={g.Y(y)} class="vy-stand" z={depthOf(x, y)}>
      <StandingCreature creature={creature} scale={g.s} />
      <HonourRibbon honour={honour} scale={g.s} />
    </At>
  );
}

export function SchoolCanvas({
  creatures,
  visit,
  view,
  graduation,
  now,
  zone,
  actions,
  commons,
  acorns = 0,
  busy = false,
  error = null,
  trayInput,
  onOpenPaddock,
  tagState = NO_TAG_STATE,
  start = {},
}: {
  creatures: readonly Creature[];
  visit: ValleyVisit;
  /** What the server said of the School (the place is "not open yet" until it has). */
  view: SchoolState;
  /** `valley.graduation`: how many are ready and when the next ceremony is; absent says nothing of it. */
  graduation: { ready: number; nextAt: number } | undefined;
  now: number;
  zone: string;
  actions: SchoolActions;
  /** The School's project board (the commons): its gifts and its helper seat; absent leaves the School with no project. */
  commons?: CommonsActions | undefined;
  /** The player's Acorns (the `bait` balance). */
  acorns?: number;
  busy?: boolean;
  /** The server's last error, a line under the scene while no drawer is open. */
  error?: string | null;
  trayInput: TrayInput;
  /** The button under a tapped tray creature's card: on to the Paddock. */
  onOpenPaddock: () => void;
  /** What the tags on a tray creature's card read (lounging, first on server). */
  tagState?: Pick<GameState, 'loungerId' | 'loungeXp' | 'serverFirsts'>;
  start?: SchoolStart;
}) {
  const drawers = usePlaceDrawers<Right, Left>(() => ({
    right:
      start.helper === true
        ? { kind: 'helper', from: null }
        : start.seat !== undefined
          ? { kind: 'seat', index: start.seat, from: null }
          : start.graduation === true
            ? { kind: 'graduation', from: null }
            : start.teacher === true
              ? { kind: 'teacher', from: null }
              : null,
    left: start.sheet === true || start.view !== undefined ? { kind: 'board', from: null } : null,
  }));
  const { right, left } = drawers;

  const open = teaching(view);
  const students = view.seats.flatMap((seat) => {
    const creature =
      seat.creatureId === null ? undefined : creatures.find((c) => c.id === seat.creatureId);
    return creature === undefined ? [] : [{ index: seat.index, creature }];
  });
  const species = useMemo(() => {
    const talent = view.talent?.id;
    return open && view.phase === 'here' && talent !== undefined
      ? teacherSpecies(talent, new Set(creatures.map((c) => c.species)))
      : null;
  }, [open, view.phase, view.talent?.id, creatures]);

  const block = commonsOf(visit);
  const place = placeOf(block, 'school');
  const hearth = block === null ? null : hearthLine(block.hearthBp);
  const words = cornerWords('school');
  const { helper, post, pile } = cornerState(visit, 'school', commons, creatures);
  const corner = pile !== null;
  const draw = useMemo(
    () =>
      schoolSceneDraw(
        { lectern: open, bell: open && view.phase === 'announced', teacher: species },
        pile,
      ),
    // The pile is a new object each time; what it says is its material and size.
    [open, view.phase, species, pile?.material, pile?.size],
  );

  // --- A hand carrying a creature from the tray onto a free seat or the helper's spot ---

  const hand = useCanvasDrop({
    busy,
    onDrop: (creatureId, target) => {
      const rule = placeDrop({
        place: 'school',
        creatureId,
        target: target,
        helperId: post?.creatureId ?? null,
        seats: view.seats.map((s) => ({ id: seatDropId(s.index), creatureId: s.creatureId })),
        swap: false,
        open,
      });
      if (rule.kind === 'none') {
        return dropOutcome('none', null, null, rule.reason === 'cancelled' ? 'Cancelled.' : '');
      }
      if (rule.kind === 'help') {
        return helperDrop('school', creatureId, post, post?.actions)
          ? dropOutcome('valid', null, null, '')
          : dropOutcome('none', null, null, '');
      }
      void actions.seat(Number(/(\d+)$/.exec(rule.seat)?.[1]), creatureId);
      return dropOutcome('valid', null, null, '');
    },
  });

  // --- The drawers' panels ---

  let rightPanel: CanvasPanel | null = null;
  if (right !== null) {
    const base = {
      closeOnly: true,
      returnFocusTo: right.from,
      backLabel: words.back,
      onClose: drawers.closeRight,
    };
    if (right.kind === 'teacher') {
      rightPanel = {
        ...base,
        title: 'Visiting teacher',
        children: (
          <TeacherPanel
            view={view}
            creatures={creatures}
            zone={zone}
            busy={busy}
            actions={actions}
            onClose={drawers.closeRight}
          />
        ),
      };
    } else if (right.kind === 'seat') {
      const seat = view.seats.find((s) => s.index === right.index);
      const student = students.find((s) => s.index === right.index)?.creature;
      rightPanel = {
        ...base,
        title: student === undefined ? 'Student seat' : creatureName(student),
        children: (
          <SeatPanel
            key={`${String(right.index)}-${seat?.creatureId ?? ''}`}
            view={view}
            creatures={creatures}
            index={right.index}
            busy={busy}
            actions={actions}
            onClose={drawers.closeRight}
          />
        ),
      };
    } else if (right.kind === 'graduation') {
      rightPanel = {
        ...base,
        title: 'Graduation',
        children: (
          <GraduationPanel
            view={view}
            graduation={graduation}
            now={now}
            zone={zone}
            onClose={drawers.closeRight}
          />
        ),
      };
    } else if (right.kind === 'creature') {
      const tapped = creatures.find((c) => c.id === right.id);
      if (tapped !== undefined) {
        rightPanel = trayCardPanel({
          creature: tapped,
          input: trayInput,
          tagState,
          from: right.from,
          backLabel: words.back,
          onPaddock: onOpenPaddock,
          onClose: drawers.closeRight,
        });
      }
    } else if (post !== undefined) {
      rightPanel = {
        ...base,
        title: words.drawer,
        children: (
          <HelperPanel
            visit={visit}
            creatures={creatures}
            helper={post}
            place="school"
            title={words.who}
            backLabel={words.back}
            onClose={drawers.closeRight}
          />
        ),
      };
    }
  }

  const leftPanel: CanvasPanel | null =
    left === null
      ? null
      : projectBoardPanel('school', {
          visit,
          creatures,
          acorns,
          busy,
          commons,
          start: start.view === undefined ? undefined : start,
          intro: hearth === null ? undefined : <p class="sp-note">{hearth}</p>,
          from: left.from,
          onClose: drawers.closeLeft,
        });

  // --- The scene ---

  const scene = (
    <SceneFrame
      key="school"
      id="school"
      label="School"
      draw={draw}
      onLeave={drawers.closeTop}
      scaleFor={(width, height) => placeScale(width, height, schoolFit(corner))}
    >
      {(g) => {
        const lay = placeLayout(g, schoolFit(corner));
        return (
          <SchoolInside
            g={g}
            view={view}
            box={lay.box}
            students={students}
            helper={helper}
            corner={lay.corner}
            ready={graduation === undefined ? null : graduation.ready}
            nextWhen={graduation === undefined ? null : ceremonyWhen(graduation.nextAt, now, zone)}
            open={{
              teacher: right?.kind === 'teacher',
              seat: right?.kind === 'seat' ? right.index : null,
              graduation: right?.kind === 'graduation',
              board: left?.kind === 'board',
              helper: right?.kind === 'helper',
            }}
            hearthOpen={place?.state === 'open'}
            busy={busy}
            over={hand.over}
            onTeacher={(opener) => {
              drawers.openRight({ kind: 'teacher', from: opener });
            }}
            onSeat={(index, opener) => {
              drawers.openRight({ kind: 'seat', index, from: opener });
            }}
            onHouse={(opener) => {
              drawers.openRight({ kind: 'graduation', from: opener });
            }}
            onTable={(opener) => {
              drawers.openLeft({ kind: 'board', from: opener });
            }}
            onHelper={(opener) => {
              drawers.openRight({ kind: 'helper', from: opener });
            }}
          />
        );
      }}
    </SceneFrame>
  );

  return (
    <div class="pc-host" {...hand.host}>
      <PlaceCanvas
        label="School"
        scene={scene}
        left={leftPanel}
        right={rightPanel}
        error={error}
        below={
          <CanvasTray
            creatures={creatures}
            input={trayInput}
            label="Creatures to send"
            drag={hand.drag}
            filterBusy
            live={teacherLine(view, zone)}
            onPick={(id) => {
              drawers.openRight({ kind: 'creature', id, from: null });
            }}
          />
        }
      />
    </div>
  );
}

/** A box of the School (art pixels from its top-left) as the scene's own coordinates. */
const placed = (box: { x: number; y: number }, at: TargetBox): TargetBox => ({
  ...at,
  x: box.x + at.x,
  y: box.y + at.y,
});

/** What stands in the scene over its canvas: the students, the corner, and each real button a `CanvasTarget`. */
function SchoolInside({
  g,
  view,
  box,
  students,
  helper,
  corner,
  ready,
  nextWhen,
  open,
  hearthOpen,
  busy,
  over,
  onTeacher,
  onSeat,
  onHouse,
  onTable,
  onHelper,
}: {
  g: SceneGeometry;
  view: SchoolState;
  /** The School's top-left in scene pixels. */
  box: { x: number; y: number };
  students: readonly { index: number; creature: Creature }[];
  helper: Creature | undefined;
  /** The builders' corner's top-left (scene pixels), or null when the School has no project being built. */
  corner: { x: number; y: number } | null;
  /** The ceremony's news (null: the server has not said), for the stage's spoken name. */
  ready: number | null;
  nextWhen: string | null;
  open: {
    teacher: boolean;
    seat: number | null;
    graduation: boolean;
    board: boolean;
    helper: boolean;
  };
  hearthOpen: boolean;
  busy: boolean;
  over: string | null;
  onTeacher: (opener: Opener) => void;
  onSeat: (index: number, opener: Opener) => void;
  onHouse: (opener: Opener) => void;
  onTable: (opener: Opener) => void;
  onHelper: (opener: Opener) => void;
}) {
  const teachingNow = teaching(view);
  const lectern = placed(box, lecternBox(view.phase === 'away'));
  const stage = placed(box, STAGE_BOX);
  const readyText = ready === null ? null : (readyLine(ready) ?? 'nobody is ready to graduate yet');
  return (
    <>
      {students.map(({ index, creature }) => {
        const at = seatBox(index);
        return at === null ? null : (
          <Student key={creature.id} creature={creature} g={g} x={box.x + at.x} y={box.y + at.y} />
        );
      })}
      {ready !== null && (
        <CanvasTarget
          g={g}
          {...stage}
          label={`The graduation stage, ${readyText ?? ''}${nextWhen === null ? '' : `, the next ceremony is ${nextWhen}`}. Show the graduation`}
          plate="Graduation"
          expanded={open.graduation}
          onClick={onHouse}
        />
      )}
      {isSchoolHere(view) && (
        <CanvasTarget
          g={g}
          {...lectern}
          z={PLATES_Z}
          label={
            !teachingNow
              ? `The lectern, ${view.phase === 'away' ? NO_TEACHER_LINE : NOTHING_TO_TEACH_LINE} Show the lesson`
              : view.phase === 'here'
                ? `The lectern, the visiting teacher is here teaching ${view.talent?.name ?? 'a talent'}. Show the lesson`
                : `The lectern, a visiting teacher comes. Show the lesson`
          }
          plate={
            !teachingNow
              ? view.phase === 'away'
                ? 'No teacher'
                : 'No lesson'
              : view.phase === 'here'
                ? 'Teacher'
                : 'Lectern'
          }
          plateAt={lectern.h + 1}
          expanded={open.teacher}
          onClick={onTeacher}
        />
      )}
      {view.seats.map((s) => {
        const student = students.find((x) => x.index === s.index)?.creature;
        // A seated student's tap is the creature's whole box; a free seat's marker is the seat only, under the house's walls.
        const at = student === undefined ? freeSeatBox(s.index) : seatBox(s.index);
        // A free seat is a target only while a lesson is on; a student can always be taken off.
        if (at === null || (student === undefined && !teachingNow)) return null;
        // Its depth is the creature's own (the full box), so a seated student and its marker order the same way.
        const full = placed(box, seatBox(s.index) ?? at);
        return (
          <SeatTarget
            key={s.index}
            g={g}
            box={placed(box, at)}
            depthBox={full}
            occupant={
              student === undefined
                ? undefined
                : { name: creatureName(student), level: student.level }
            }
            emptyPlate="Seat"
            seat={seatDropId(s.index)}
            over={over}
            labels={{
              free: 'A student seat: nobody sits here. Choose a creature to send',
              taken:
                student === undefined
                  ? ''
                  : `${creatureName(student)}, level ${String(student.level)}, sits at the School and learns it by morning. Show this student`,
            }}
            expanded={open.seat === s.index}
            marker="seat"
            busy={busy}
            onClick={(opener) => {
              onSeat(s.index, opener);
            }}
          />
        );
      })}
      {corner !== null && (
        <BuildersCorner
          g={g}
          at={corner}
          place="school"
          helper={helper}
          open={{ board: open.board, helper: open.helper }}
          over={over}
          busy={busy}
          phase={hearthOpen ? 'open' : 'building'}
          marker="helper"
          onBoard={onTable}
          onHelper={onHelper}
        />
      )}
    </>
  );
}
