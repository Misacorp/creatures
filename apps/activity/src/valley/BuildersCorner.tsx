/**
 * The builders' corner as a place draws it (`builders-corner.ts` is its pure layout, `builders-corner-art.ts` its pictures): the
 * helper hammering at the table, the empty spot's flag, the table's target (the project board) and the helper's seat (through
 * `SeatTarget`). The ground, the tarp and the pile are the scene's own canvas draw. Every place with a project draws it the same way;
 * only its words differ (`CORNER_WORDS`).
 */
import type { Creature } from '../api';
import { creatureName } from '../game';
import { CanvasTarget, SeatTarget, type Opener } from './PlaceCanvas';
import { At, CreatureSprite, Pic } from './parts';
import { CORNER, CORNER_GROUP, FLAG_AT, HELPER_AT, TABLE_BOX } from './builders-corner';
import { cornerSize, cornerSprite } from './builders-corner-art';
import type { SpotMarker } from './place-markers';
import { CREATURE_PX } from './place-cast';
import type { SceneGeometry } from './SceneFrame';
import { depthOf } from './valley-logic';

/** What a place calls itself at its builders' table, and what its helper drawer says. */
export interface CornerWords {
  /** The place in a sentence: "the hearth", "the Market". */
  the: string;
  /** The helper drawer's title (the page's heading on a phone). */
  drawer: string;
  /** The helper drawer's one step: its question. */
  who: string;
  /** What a phone's Back says it goes back to. */
  back: string;
}

/** Each place's own words (what its drawers said before the corner was shared). */
export const CORNER_WORDS: Readonly<Record<string, CornerWords>> = {
  bonfire: {
    the: 'the hearth',
    drawer: 'The hearth',
    who: 'Who helps build the hearth?',
    back: 'to the fire',
  },
  paddock: {
    the: 'the Paddock',
    drawer: 'The Paddock',
    who: 'Who helps build the Paddock?',
    back: 'to the yard',
  },
  market: {
    the: 'the Market',
    drawer: 'The Market',
    who: 'Who helps build the Market?',
    back: 'to the Market',
  },
  school: {
    the: 'the School',
    drawer: 'The builders',
    who: 'Who helps build the School?',
    back: 'to the School',
  },
};

/** A place that has no entry gets its own name, said plainly. */
export function cornerWords(place: string): CornerWords {
  return (
    CORNER_WORDS[place] ?? {
      the: `the ${place}`,
      drawer: 'The builders',
      who: `Who helps build the ${place}?`,
      back: `to the ${place}`,
    }
  );
}

/** The id a hand drops a creature on to help build at `place` (the helper seat's `data-seat`). */
export function cornerDropId(place: string): string {
  return `communal:${place}`;
}

/**
 * The corner's ground patch, drawn from the one named piece `ground` (`cornerSprite('ground')`): a piece the size of a tile is tiled
 * across the patch, a bigger one (the organic patch) is drawn once at the corner's top-left. Swapping the art is the piece's edit.
 */
export function CornerGround({ g, at }: { g: SceneGeometry; at: { x: number; y: number } }) {
  const size = cornerSize('ground');
  const tiles = size.w >= CORNER.w ? 1 : Math.ceil(CORNER.w / size.w);
  const rows = size.h >= CORNER.h ? 1 : Math.ceil(CORNER.h / size.h);
  const cells: { x: number; y: number }[] = [];
  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < tiles; col += 1) cells.push({ x: col * size.w, y: row * size.h });
  }
  return (
    <>
      {cells.map((c) => (
        <At
          key={`${String(c.x)},${String(c.y)}`}
          x={g.X(at.x + c.x)}
          y={g.Y(at.y + c.y)}
          class="vy-ground"
          z={0}
        >
          <Pic sprite={cornerSprite('ground')} scale={g.s} />
        </At>
      ))}
    </>
  );
}

/**
 * How the helper at the table is drawn: the one place the corner draws a creature, so the shared creature figure (shiny colours, its
 * ground shadow) swaps in here alone. Facing the table, hammering: the Forge's hammer-fall.
 */
function HelperFigure({ creature, scale }: { creature: Creature; scale: number }) {
  return <CreatureSprite creature={creature} scale={scale} flip class="fi-hammer fi-d1" />;
}

/** How the project stands, for the table's spoken name. */
export type CornerPhase = 'building' | 'open' | 'adding';

function tableLabel(the: string, phase: CornerPhase): string {
  const state =
    phase === 'open'
      ? `${the}'s project is open`
      : phase === 'adding'
        ? `${the} is being added to`
        : `${the} is being built`;
  return `The builders' table, ${state}. Open the project board`;
}

export function BuildersCorner({
  g,
  at,
  place,
  helper,
  open,
  over,
  busy,
  onBoard,
  onHelper,
  phase = 'building',
  marker,
  ground = false,
}: {
  g: SceneGeometry;
  /** The corner's top-left in scene pixels. */
  at: { x: number; y: number };
  /** The place whose corner it is (`CORNER_WORDS`; the drop id is `communal:<place>`). */
  place: string;
  /** Who helps now, or undefined. */
  helper: Creature | undefined;
  open: { board: boolean; helper: boolean };
  /** The id of the seat a hand carrying a creature is over, if any. */
  over: string | null;
  busy: boolean;
  onBoard: (opener: Opener) => void;
  onHelper: (opener: Opener) => void;
  /** How the project stands (default: being built). */
  phase?: CornerPhase;
  /** The helper seat's in-world marker while it is free (`SeatTarget`); absent: the dashed box. */
  marker?: SpotMarker;
  /** Draws the ground patch itself (`CornerGround`); false (default) when the scene's canvas draws it. */
  ground?: boolean;
}) {
  const words = cornerWords(place);
  const seat = { x: at.x + HELPER_AT.x, y: at.y + HELPER_AT.y };
  return (
    <>
      {ground && <CornerGround g={g} at={at} />}
      {/* The helper works at the table, facing it: the Forge's hammer-fall. */}
      {helper !== undefined && (
        <At x={g.X(seat.x)} y={g.Y(seat.y)} class="vy-stand" z={depthOf(seat.x, seat.y)}>
          <HelperFigure creature={helper} scale={g.s} />
        </At>
      )}
      {/* The empty spot's flag: a piece of the scene's art, no tap of its own (the dashed outline over it is the target). */}
      {helper === undefined && (
        <At x={g.X(at.x + FLAG_AT.x)} y={g.Y(at.y + FLAG_AT.y)}>
          <Pic sprite={cornerSprite('help-flag')} scale={g.s} />
        </At>
      )}
      <CanvasTarget
        g={g}
        x={at.x + TABLE_BOX.x}
        y={at.y + TABLE_BOX.y}
        w={TABLE_BOX.w}
        h={TABLE_BOX.h}
        label={tableLabel(words.the, phase)}
        plate="Project"
        group={CORNER_GROUP}
        plateAt={TABLE_BOX.h + 1}
        expanded={open.board}
        onClick={onBoard}
      />
      <SeatTarget
        g={g}
        box={{ x: seat.x, y: seat.y, w: CREATURE_PX, h: CREATURE_PX }}
        occupant={
          helper === undefined ? undefined : { name: creatureName(helper), level: helper.level }
        }
        emptyPlate="Helper"
        seat={cornerDropId(place)}
        over={over}
        group={CORNER_GROUP}
        labels={{
          free: "The helper spot at the builders' table: nobody helps build. Choose a creature",
          taken:
            helper === undefined
              ? ''
              : `${creatureName(helper)}, level ${String(helper.level)}, helping build ${words.the} at the builders' table. Change`,
        }}
        expanded={open.helper}
        {...(marker === undefined ? {} : { marker })}
        busy={busy}
        onClick={onHelper}
      />
    </>
  );
}
