import { Fragment, type ComponentChildren } from 'preact';
import { elementClass } from '../art';
import { combatGlyph, roleGlyphId } from '../combat-glyphs';
import { elementName } from '../game';
import { glyphOrUnknown } from '../glyphs';
import { partnerWords } from '../reaction-partners';
import { cssVars } from '../css-vars';
import { percent } from '../progress-math';
import { Sprite } from '../sprites/Sprite';
import { elementIcon } from '../sprites/element-icons';
import type { DropStatus } from '../slot-outcome';
import type { DragDrop } from '../use-drag-drop';
import { cueClasses, type SlotCue } from './slot-cue';
import { TinyHp } from './TinyHp';
import { CreatureFigure } from './CreatureFigure';

/** One slot of the row, ready to draw. */
export interface SlotModel {
  /** The slot number, from 0: the `data-slot` of the button and what a tap or drop names. */
  index: number;
  /** What a screen reader says for the button. */
  ariaLabel: string;
  /** Leave the slot number off the tile (the raid board names places by row and lane instead). */
  hideNumber?: boolean;
  /** The tile is the one selected (its configurator shows under the board): it gets a bright frame. */
  selected?: boolean;
  occupant: null | {
    species: string;
    /** The name printed in the slot: the creature's own name (its nickname, else its species). */
    name: string;
    /** Absent from a stored fight (the level is not kept with it): the tile then shows no level. */
    level: number | null;
    /** The id of one of the player's own creatures: only those can be picked up and dragged. */
    ownId: string | null;
    mine: boolean;
    /** A shiny creature: its sprite takes the species' shiny palette, as in the roster. */
    shiny?: boolean;
    /** Raid only: whose it is, as a colour index and the initial printed on the tile (text only). */
    owner?: { colour: number; initial: string };
    /** Raid only: the creature's element id; its colour rings the tile. */
    element?: string;
    /**
     * Under the level: a small bar and the HP in words ("140 / 203 HP", or "Knocked out" in red), for a
     * creature with HP to show (the dungeon camp's row). Absent: nothing, as in the raid and the entry.
     */
    hp?: SlotHp;
    /**
     * Combat v2 only: the creature's role (its icon sits in the top left corner), its saved Knack's name (a small chip under the
     * level) and the HP it carries between stages (a tiny bar at the foot of the tile). Absent: none of them, as in v1 and the dungeon.
     */
    v2?: {
      role: string;
      knack: string | null;
      carried: { hp: number; max: number } | null;
      /** A fight being played (the stage view): what the tile shows of the fight as it stands. Absent on the planning board. */
      fight?: FightTile;
    };
  };
  /**
   * A Guard's pulse of protection passes through this tile's background in this beat (empty tiles between the two too): it travels from
   * the Guard towards the creature it covered (`dir`), reaching this tile `step` tiles after leaving the Guard's; `end` is the covered
   * creature's tile, which flashes as it lands; `guard` is the Guard's own tile. Motion reduced: a faint tint on the `guard` and `end` tiles.
   */
  pulse?: TilePulse;
  /**
   * An open swap request involves this creature (combat v2): a small two-arrow icon circles on the tile; a tap opens the request's popover.
   */
  swap?: boolean;
  /**
   * A short word on the tile, for a state the tile is in ("Asked": you have asked this creature's owner to swap). Text only;
   * `aria-label` says it too.
   */
  badge?: string;
  /**
   * A tile with no name and no level printed on it (the raid canvas's `seatPlates: 'mine'`: only your own creatures wear their plate; the
   * others show their picture, role and owner's initial, and the popover or drawer has the rest). `aria-label` still says everything.
   */
  bare?: boolean;
}

/**
 * What a tile of a fight in progress shows (combat v2's stage view, `StageV2`): a silenced creature's Knack chip is crossed out with the
 * turns left, a knocked-out one is greyed, a Store is a three-step meter, a hit makes it flash and the numbers float from it.
 */
export interface FightTile {
  /** Turns of silence left (0: none). */
  silenced: number;
  out: boolean;
  /** Its Store, 0 to 3 (0: none). */
  store: number;
  /** A hit lands on it in the beat on show. */
  hit: boolean;
  /** It is the creature acting in the beat on show. */
  acting: boolean;
  /** Its Knack gave up its hit in the beat on show: it still acts (a short hop and a glow), the Knack's name floats over it. */
  forgo?: boolean;
  /** It is the Guard of a save in this beat: its tile flashes (the pulse of protection starts from it, see `SlotModel.pulse`). */
  guarding?: boolean;
  /**
   * It carries a Support's Boost (until its next hit), for as long as the Boost lasts. `boostLook` is how it shows: `pattern`
   * (the default) is small yellow arrows drifting upwards in the tile's background; `glow` is a yellow inner glow flush to the tile's
   * border. Neither is the element ring, the Guard's flash or the hit's red.
   */
  boosted?: boolean;
  boostLook?: BoostLook;
  /**
   * A debuff lowers it (silence, today; the fold has no other creature debuff): the same pattern as a boost, flipped: red arrows drifting
   * downwards in the background. When it is also boosted, this one is drawn.
   */
  debuffed?: boolean;
  /** The numbers and tags that float over it, drawn by the screen. */
  overlay?: ComponentChildren;
}

/** One tile's part of a Guard's pulse of protection. */
export interface TilePulse {
  dir: 'left' | 'right';
  step: number;
  guard: boolean;
  end: boolean;
}

/** How a boosted creature's tile shows it (a Misa comparison): arrows in the background, or the inner glow. */
export type BoostLook = 'pattern' | 'glow';

/** The HP line of a tile: `ratio` (0 to 1) fills the bar, `state` colours it, `text` is the words. */
export interface SlotHp {
  ratio: number;
  state: 'ok' | 'low' | 'ko';
  text: string;
}

/** The rows of arrows in a tile's background pattern, a checkerboard of square cells (every other cell has an arrow): two identical halves of an even number of rows, so the drift loops without a seam. */
const PATTERN_ROWS = 16;

/** The state of a strip of slots, shared by every tile in it (`RaidBoard` draws the tiles). */
export interface SlotStripProps {
  /** What an empty slot says. */
  emptyLabel: string;
  disabled: boolean;
  /** The drag controller of a board things can be dragged on; absent: a board nobody drags on (the stage, How to play's picture). */
  drag?: DragDrop | undefined;
  /** Drop status of each slot while a creature is dragged, else null. */
  statuses: ReadonlyMap<number, DropStatus> | null;
  /** What to draw on each slot: the reaction pair and the influence shade (`slot-cue.ts`). */
  cues?: ReadonlyMap<number, SlotCue>;
  /** The mouse is over a slot, or a slot has the keyboard focus (null: neither). */
  onHoverSlot?: (slot: number | null) => void;
  /** Each seat's element as a small icon beside its role (`SEAT_CUES` B, `slot-cue.ts`); absent: not drawn (the element is the seat's ring). */
  elementIcon?: boolean;
  onTap: SlotTap;
}

/** A tap on a slot: its number, and the button, for anything that opens next to it. */
type SlotTap = (slot: number, button: HTMLElement) => void;

export interface SlotButtonProps {
  slot: SlotModel;
  /** Sprite scale: the layout shrinks the sprites when a zone is long. */
  scale: number;
  emptyLabel: string;
  disabled: boolean;
  status: DropStatus | null;
  over: boolean;
  shaking: boolean;
  dragging: string | null;
  /** What to draw on the tile besides its creature: the reaction ring and badge, the influence shade. */
  cue: SlotCue | undefined;
  /** Reports the mouse or the keyboard focus entering (the slot) or leaving (null) the tile. */
  onHover: ((slot: number | null) => void) | undefined;
  elementIcon?: boolean | undefined;
  onPointerDown: (creatureId: string, event: PointerEvent) => void;
  onTap: SlotTap;
}

/**
 * The one slot markup, for the raid board and the dungeon team: the slot number at the top (the
 * dungeon's row; the raid names places by row and lane instead), then the sprite, name and level, or
 * the empty label. In the raid the owner's initial sits in the corner in the owner's colour, and the
 * element colours the ring round the tile.
 */
export function SlotButton(props: SlotButtonProps) {
  const { slot, scale, status } = props;
  const c = slot.occupant;
  const own = c?.ownId ?? null;
  const classes = ['party-slot'];
  if (scale < 3) classes.push('compact');
  if (c === null) classes.push('empty');
  else {
    if (c.owner !== undefined) classes.push(`owner-${String(c.owner.colour)}`);
    const element = c.element === undefined ? '' : elementClass(c.element);
    if (element !== '') classes.push(element);
    if (c.mine) classes.push('mine');
    if (c.hp?.state === 'ko') classes.push('hp-ko');
    const fight = c.v2?.fight;
    if (fight?.out === true) classes.push('fight-out');
    if (fight?.hit === true) classes.push('fight-hit');
    if (fight?.acting === true) classes.push('fight-acting');
    if (fight?.forgo === true) classes.push('fight-forgo');
    if (fight?.guarding === true) classes.push('fight-guarding');
    if (fight?.boosted === true)
      classes.push('fight-boosted', `boost-${fight.boostLook ?? 'pattern'}`);
    if (fight?.debuffed === true) classes.push('fight-debuffed');
  }
  if (slot.pulse !== undefined) classes.push('pulsing');
  if (own !== null) classes.push('draggable');
  if (status === 'valid') classes.push('drop-valid');
  if (status === 'invalid') classes.push('drop-invalid');
  if (props.over && status !== null && status !== 'none') classes.push('drop-over');
  if (own !== null && own === props.dragging) classes.push('dragging-source');
  if (slot.selected === true) classes.push('selected');
  if (props.shaking) classes.push('shake');
  classes.push(...cueClasses(props.cue));
  const badge = props.cue?.reaction;
  const partner = props.cue?.partner;
  const hover = props.onHover;
  const fightLook = c?.v2?.fight;
  // The background pattern: a debuff's red downward arrows win over a boost's yellow upward ones.
  const pattern =
    fightLook?.debuffed === true
      ? 'down'
      : fightLook?.boosted === true && (fightLook.boostLook ?? 'pattern') === 'pattern'
        ? 'up'
        : null;
  const roleIcon = c?.v2 === undefined ? null : roleGlyphId(c.v2.role);
  const hitGlyph = props.cue?.hit === undefined ? undefined : combatGlyph(props.cue.hit.glyph);
  const plainGlyph = props.cue?.plain === true ? combatGlyph('attack') : undefined;
  return (
    <button
      type="button"
      class={classes.join(' ')}
      data-slot={slot.index}
      aria-label={
        partner === undefined
          ? slot.ariaLabel
          : `${slot.ariaLabel} ${partnerWords(partner, elementName)}`
      }
      disabled={props.disabled}
      onPointerDown={
        own === null
          ? undefined
          : (event) => {
              props.onPointerDown(own, event);
            }
      }
      onClick={(event) => {
        props.onTap(slot.index, event.currentTarget);
      }}
      onPointerEnter={
        hover === undefined
          ? undefined
          : (event) => {
              // A finger does not hover: only the mouse (and a pen) shows cues this way.
              if (event.pointerType !== 'touch') hover(slot.index);
            }
      }
      onPointerLeave={
        hover === undefined
          ? undefined
          : (event) => {
              if (event.pointerType !== 'touch') hover(null);
            }
      }
      onFocus={
        hover === undefined
          ? undefined
          : (event) => {
              // Keyboard focus counts like a selection; a click that focuses the button does not.
              if (event.currentTarget.matches(':focus-visible')) hover(slot.index);
            }
      }
      onBlur={
        hover === undefined
          ? undefined
          : () => {
              hover(null);
            }
      }
    >
      {slot.pulse !== undefined && (
        <span
          class={`slot-pulse ${slot.pulse.dir}${slot.pulse.guard ? ' guard' : ''}${slot.pulse.end ? ' end' : ''}`}
          aria-hidden="true"
          data-audit-clip
          ref={cssVars({ '--pulse-step': slot.pulse.step })}
        />
      )}
      {pattern !== null && (
        <span class={`slot-pattern ${pattern}`} aria-hidden="true" data-audit-clip>
          <span class="slot-pattern-field">
            {Array.from({ length: PATTERN_ROWS }, (_, row) => (
              <b key={row} class={row % 2 === 1 ? 'odd' : undefined}>
                <i />
                {row % 2 === 0 && <i />}
              </b>
            ))}
          </span>
        </span>
      )}
      {slot.hideNumber !== true && <span class="slot-num">{slot.index + 1}</span>}
      {c === null ? (
        <span class="slot-empty">{props.emptyLabel}</span>
      ) : (
        <>
          <CreatureFigure creature={c} scale={scale} />
          {slot.bare !== true && <span class="slot-species">{c.name}</span>}
          {slot.bare !== true && c.level !== null && <span class="slot-meta">Lv {c.level}</span>}
          {c.hp !== undefined && (
            <span class={`slot-hp ${c.hp.state}`}>
              <span class="slot-hp-bar" aria-hidden="true">
                <span ref={cssVars({ '--pct': `${String(percent(c.hp.ratio, 1))}%` })} />
              </span>
              <span class="slot-hp-text">{c.hp.text}</span>
            </span>
          )}
          {c.v2 !== undefined &&
            (slot.bare !== true || (c.v2.fight?.silenced ?? 0) > 0) &&
            (c.v2.knack !== null || (c.v2.fight?.silenced ?? 0) > 0) && (
              <span
                class={(c.v2.fight?.silenced ?? 0) > 0 ? 'slot-knack silenced' : 'slot-knack'}
                aria-hidden="true"
              >
                <span class="slot-knack-name">
                  {(c.v2.knack ?? 'Silenced').split(' ').map((word, i) => (
                    <Fragment key={i}>
                      {i > 0 && ' '}
                      <span class="slot-knack-word">{word}</span>
                    </Fragment>
                  ))}
                </span>
                {(c.v2.fight?.silenced ?? 0) > 0 && (
                  <span class="slot-knack-turns">{c.v2.fight?.silenced}</span>
                )}
              </span>
            )}
          {c.v2?.fight !== undefined && c.v2.fight.store > 0 && (
            <span class="slot-store" aria-hidden="true">
              {[1, 2, 3].map((n) => (
                <i key={n} class={n <= (c.v2?.fight?.store ?? 0) ? 'on' : undefined} />
              ))}
            </span>
          )}
          {c.v2?.carried != null && (
            <span class="slot-carried" aria-hidden="true">
              <TinyHp current={c.v2.carried.hp} max={c.v2.carried.max} />
            </span>
          )}
          {roleIcon !== null && (
            <span class="slot-role" aria-hidden="true">
              <Sprite sprite={glyphOrUnknown(roleIcon)} scale={1} />
            </span>
          )}
          {props.elementIcon === true &&
            c.element !== undefined &&
            elementIcon(c.element) !== undefined && (
              <span class="slot-element" aria-hidden="true">
                <Sprite sprite={elementIcon(c.element) ?? glyphOrUnknown('unknown')} scale={1} />
              </span>
            )}
          {c.owner !== undefined && (
            <span class="slot-owner" aria-hidden="true">
              {c.owner.initial}
            </span>
          )}
        </>
      )}
      {(hitGlyph !== undefined || plainGlyph !== undefined) && (
        <span class="slot-mark" aria-hidden="true">
          {plainGlyph !== undefined && <Sprite sprite={plainGlyph} scale={1} />}
          {hitGlyph !== undefined && <Sprite sprite={hitGlyph} scale={1} />}
        </span>
      )}
      {c?.v2?.fight?.overlay !== undefined && (
        <span class="slot-fx" aria-hidden="true">
          {c.v2.fight.overlay}
        </span>
      )}
      {slot.swap === true && (
        <span class="slot-swap" aria-hidden="true">
          <Sprite sprite={glyphOrUnknown('swap')} scale={2} />
        </span>
      )}
      {slot.badge !== undefined && (
        <span class="slot-state" aria-hidden="true">
          {slot.badge}
        </span>
      )}
      {badge !== undefined && (
        <span class="slot-cue-badge" aria-hidden="true">
          {badge.name}
        </span>
      )}
    </button>
  );
}
