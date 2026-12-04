/**
 * The School's scene as a canvas (`SchoolCanvas.tsx`; the rule is "A place is a canvas" in `ux-patterns.md`): the School with its yard,
 * the lectern and the visiting teacher at it, the bench's two student seats, and, while the School has a project being built, the
 * builders' corner (`builders-corner.ts`) clearly apart from it. Where everything stands and the pixel scale are the shared solver's
 * (`place-layout.ts`, given `schoolFit`); the ground is the shared one (`placeGround`, `place-scene.ts`). Pure: the scene's size goes in,
 * placements and boxes come out.
 *
 * The working area, in art pixels from the School's top-left (the yard's 80 pixels are at x -2 to 78, its bottom row is 62): the School,
 * its yard and the plates under the seats, and the corner. The graduation stage stands under the yard, so the working area reaches its
 * bottom row and the plate under it; beside the yard the corner's feet are level with the seats' feet.
 */
import type { SpriteDef } from '../sprites/sprite-data';
import { lowerMeadow } from './lower-meadow';
import { cornerPlacements, type Pile } from './builders-corner';
import { placeLayout, type PlaceFit } from './place-layout';
import { PLATE_ROW_PX } from './place-plates';
import { propArt, propSize } from './place-prop-art';
import { artSize, placeGround } from './place-scene';
import type { SceneGeometry } from './SceneFrame';
import {
  BELL_AT,
  CREATURE,
  SEAT_FEET,
  YARD_FROM_SCHOOL,
  YARD_SIZE,
  bellSprite,
  lecternSprite,
  lecternTopLeft,
  studentSpot,
  teacherSprite,
  teacherTopLeft,
  yardSprite,
} from './school-yard';
import { glowSprite } from './valley-places';
import type { Placement } from './valley-art';

/** The yard's left edge and right edge from the School's left (the yard is 80 wide at x -2), and the row it ends on. */
export const YARD_LEFT = YARD_FROM_SCHOOL.x;
export const YARD_RIGHT = YARD_FROM_SCHOOL.x + YARD_SIZE.width;
export const YARD_BOTTOM = YARD_FROM_SCHOOL.y + YARD_SIZE.height;
/** The lectern's size in its own pixels (`school-lectern`). */
const LECTERN_SIZE = { w: 22, h: 17 };
/** The right edge of what the yard holds: its own, or the lectern's when that stands two pixels past it. */
export const WORK_RIGHT = Math.max(YARD_RIGHT, lecternTopLeft().x + LECTERN_SIZE.w);
/** The row the seats' feet stand on (the last row of a student's sprite), from the School's top. */
export const SEATS_FEET = YARD_FROM_SCHOOL.y + (SEAT_FEET[0]?.y ?? 12);

/** The School's own art box (its picture, 60 by 50). */
export const schoolArt = (): { width: number; height: number } => artSize('school');

/**
 * The graduation stage (the art library's `graduation-stage`, Misa's pick B, the banner arch: 48x24, base row 22) stands in front of the
 * yard, centred on it, in the grass below the yard's last row: clear of the house, the bench seats, the teacher and the builders' corner.
 * Its whole box is the Graduation target, the plate under it. In art pixels from the School's top-left.
 */
export const STAGE_SIZE = propSize('graduationStage');
export const STAGE_AT = {
  x: YARD_LEFT + Math.floor((YARD_RIGHT - YARD_LEFT - STAGE_SIZE.width) / 2),
  y: YARD_BOTTOM + 1,
};
/** The row (from the School's top) the stage's art ends on. */
export const STAGE_BOTTOM = STAGE_AT.y + STAGE_SIZE.height;

/**
 * The School's working area for the shared solver: the yard (the creatures' reach), down to the stage's last row and the plate under
 * it, the corner's feet level with the seats' feet beside it. The one thing this place says.
 */
export const schoolFit = (corner: boolean): PlaceFit => ({
  corner,
  area: {
    left: YARD_LEFT,
    right: WORK_RIGHT,
    narrow: WORK_RIGHT - YARD_LEFT,
    frontFeet: STAGE_BOTTOM,
    levelFeet: SEATS_FEET,
    art: schoolArt(),
    under: (s) => Math.ceil(PLATE_ROW_PX / s),
  },
});

/** What the visit puts in the yard (the picture's own, from the teacher's phase). */
export interface YardVisit {
  /** The lectern stands (a teacher is here or announced). */
  lectern: boolean;
  /** The bell hangs tilted (announced). */
  bell: boolean;
  /** The teacher's species at the lectern (here), or null. */
  teacher: string | null;
}

/**
 * The scene: grass and sky to every edge, the edges dressed, the trees round the place, the builders' corner while there is one, the
 * yard under the School, the graduation stage in front of it, the School, and the visit's pieces (the bell, the lectern, the teacher at it).
 */
export function schoolSceneDraw(visit: YardVisit, corner: Pile | null) {
  return (g: SceneGeometry): Placement[] => {
    const lay = placeLayout(g, schoolFit(corner !== null));
    const { box } = lay;
    const teacher: SpriteDef | null = visit.teacher === null ? null : teacherSprite(visit.teacher);
    const yard = { x: box.x + YARD_FROM_SCHOOL.x, y: box.y + YARD_FROM_SCHOOL.y };
    return [
      // The yard is wider than the School, so the trees stand round the working area's ring, not the art's box.
      ...placeGround(g, lay, { trees: 'ring' }),
      ...lowerMeadow(g, lay, box.y + STAGE_BOTTOM + Math.ceil(PLATE_ROW_PX / g.s)),
      ...(lay.corner === null
        ? []
        : cornerPlacements(
            lay.corner.x,
            lay.corner.y,
            corner ?? { material: 'timber', size: 's' },
          )),
      { sprite: yardSprite(), x: yard.x, y: yard.y },
      { sprite: propArt('graduationStage'), x: box.x + STAGE_AT.x, y: box.y + STAGE_AT.y },
      { sprite: glowSprite('school'), x: box.x, y: box.y },
      ...(visit.bell ? [{ sprite: bellSprite(), x: box.x + BELL_AT.x, y: box.y + BELL_AT.y }] : []),
      ...(visit.lectern
        ? [
            {
              sprite: lecternSprite(),
              x: box.x + lecternTopLeft().x,
              y: box.y + lecternTopLeft().y,
            },
          ]
        : []),
      ...(teacher === null
        ? []
        : [{ sprite: teacher, x: box.x + teacherTopLeft().x, y: box.y + teacherTopLeft().y }]),
    ];
  };
}

/** A tap target's box in art pixels from the School's top-left. */
export interface TargetBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** The student seats a lesson offers (the first two of the bench), by the server's seat index: where the creature's top-left stands. */
export function seatBox(index: number): TargetBox | null {
  const spot = studentSpot(index);
  return spot === null ? null : { x: spot.x, y: spot.y, w: CREATURE, h: CREATURE };
}

/**
 * The first row of the School's art (from its top) under the house's walls and steps: below it is the trodden yard where a seated student's
 * feet stand. A free seat's outline starts here, so it never covers the lower wall (`valley-school` rows 0 to 41 are the house).
 */
export const HOUSE_BASE_ROW = 42;

/** The box an empty seat is outlined with: the seat's width, from under the house's base down to where a student's feet stand. */
export function freeSeatBox(index: number): TargetBox | null {
  const full = seatBox(index);
  if (full === null) return null;
  const y = Math.max(full.y, HOUSE_BASE_ROW);
  return { x: full.x, y, w: full.w, h: full.y + full.h - y };
}

/**
 * The lectern and the teacher beside it, one target (`away`: with no teacher, a cue on the middle of the yard instead). The teacher stands left of the lectern, not over it, and the first student's seat
 * ends where the teacher's box begins, so no two of the three overlap.
 */
export function lecternBox(away = false): TargetBox {
  const lectern = lecternTopLeft();
  // No teacher: no lectern or teacher is drawn, so the cue ("No teacher") stands where the yard's middle is, and the yard's few targets
  // (this one and the stage under it) are centred on it, not pulled to the right by the lectern's empty place.
  if (away) {
    return {
      x: Math.round((YARD_LEFT + YARD_RIGHT - LECTERN_SIZE.w) / 2),
      y: lectern.y,
      w: LECTERN_SIZE.w,
      h: LECTERN_SIZE.h,
    };
  }
  const teacher = teacherTopLeft();
  const seat = seatBox(0);
  const x = Math.max(Math.min(lectern.x, teacher.x), seat === null ? 0 : seat.x + seat.w);
  const y = Math.min(lectern.y, teacher.y);
  const right = Math.max(lectern.x + LECTERN_SIZE.w, teacher.x + CREATURE);
  const bottom = Math.max(lectern.y + LECTERN_SIZE.h, teacher.y + CREATURE);
  return { x, y, w: right - x, h: bottom - y };
}

/** The graduation stage: the way into the graduation (the ceremony is held at the School). The prop's whole box, in front of the yard. */
export const STAGE_BOX: TargetBox = {
  ...STAGE_AT,
  w: STAGE_SIZE.width,
  h: STAGE_SIZE.height,
};
