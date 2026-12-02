import { useState } from 'preact/hooks';
import { combatGlyph } from '../combat-glyphs';
import { glyphOrUnknown } from '../glyphs';
import { everyShort } from '../raid-board-v2';
import type { TurnChip } from '../replay';
import { Sprite } from '../sprites/Sprite';

/** A move's picture on a boss step, with how often it is due (every this many rounds) and its name for a screen reader. */
export interface StepMove {
  glyph: string;
  every: number;
  label: string;
}

/** One step of the strip: a creature (or a row of the board) and, for a boss step, the moves due on it. */
export interface TurnStripChip extends TurnChip {
  /** A step of the boss: it takes a turn after each row, and these moves land on it (empty: only its plain attack). */
  boss?: { moves: readonly StepMove[] };
}

interface TurnStripProps {
  /** The steps in the order they happen, from `turnChips` (the replay) or `boardTurnSteps` (a week's board). */
  chips: readonly TurnStripChip[];
  /** What a screen reader calls the strip. */
  label: string;
  /**
   * Draw each step as a small pip instead of a labelled chip: the current one lit, the label for a screen reader and, on a tap, a hover
   * or the keyboard, in a line under the pips (the current step's by default). A boss step's moves are left out of the pips.
   */
  pips?: boolean;
}

/** A step's words for a screen reader and the line under the pips. */
const stepLabel = (chip: TurnStripChip): string =>
  `${chip.label}${chip.current ? ', acting now' : chip.done ? ', acted' : ''}${chip.ko ? ', knocked out' : ''}`;

function TurnPips({ chips, label }: { chips: readonly TurnStripChip[]; label: string }) {
  const [picked, setPicked] = useState<string | null>(null);
  const current = chips.find((chip) => chip.current);
  const shown = chips.find((chip) => chip.id === picked) ?? current;
  // One tab stop: the pip that was last picked, or the current one, or the first; the arrow keys move between pips.
  const stop = (chips.find((chip) => chip.id === picked) ?? current ?? chips[0])?.id;
  const move = (event: KeyboardEvent, at: number): void => {
    const to =
      event.key === 'ArrowRight' || event.key === 'ArrowDown'
        ? at + 1
        : event.key === 'ArrowLeft' || event.key === 'ArrowUp'
          ? at - 1
          : event.key === 'Home'
            ? 0
            : event.key === 'End'
              ? chips.length - 1
              : null;
    const target = to === null ? undefined : chips[Math.min(chips.length - 1, Math.max(0, to))];
    if (target === undefined) return;
    event.preventDefault();
    setPicked(target.id);
    const list = (event.currentTarget as HTMLElement).closest('ol');
    list?.querySelectorAll('button')[chips.indexOf(target)]?.focus();
  };
  return (
    <div class="turn-pips">
      <ol class="turn-strip pips" aria-label={label}>
        {chips.map((chip, at) => {
          const classes = ['turn-pip', 'tap-44'];
          if (chip.current) classes.push('current');
          else if (chip.done) classes.push('done');
          if (chip.ko) classes.push('ko');
          if (chip.boss !== undefined) classes.push('boss-step');
          return (
            <li key={chip.id}>
              <button
                type="button"
                class={classes.join(' ')}
                tabIndex={chip.id === stop ? 0 : -1}
                aria-label={stepLabel(chip)}
                aria-current={chip.current ? 'step' : undefined}
                onClick={() => {
                  setPicked(chip.id);
                }}
                onMouseEnter={() => {
                  setPicked(chip.id);
                }}
                onFocus={() => {
                  setPicked(chip.id);
                }}
                onKeyDown={(event) => {
                  move(event, at);
                }}
              >
                <i aria-hidden="true"></i>
              </button>
            </li>
          );
        })}
      </ol>
      <p class="turn-pip-label" aria-hidden="true">
        {shown?.label ?? ''}
      </p>
    </div>
  );
}

/**
 * The strip of who acts in what order: one chip per step, the one acting now outlined in gold, those that
 * already acted dimmed and a knocked-out creature struck through. On a combat v2 raid board it reads one round:
 * row 1, boss, row 2, boss, row 3, boss (the boss takes a turn after every row), and a boss step carries the
 * pictures of the moves due on it, each with how often it comes ("Every 3"). Names are drawn as text only.
 */
export function TurnStrip({ chips, label, pips = false }: TurnStripProps) {
  if (pips) return <TurnPips chips={chips} label={label} />;
  return (
    <ol
      class={chips.some((chip) => chip.boss !== undefined) ? 'turn-strip wrap' : 'turn-strip'}
      aria-label={label}
    >
      {chips.map((chip) => {
        const classes = ['turn-chip'];
        if (chip.current) classes.push('current');
        else if (chip.done) classes.push('done');
        if (chip.ko) classes.push('ko');
        if (chip.boss !== undefined) classes.push('boss-step');
        return (
          <li
            key={chip.id}
            class={classes.join(' ')}
            aria-current={chip.current ? 'step' : undefined}
          >
            <span class="turn-name">{chip.label}</span>
            {chip.boss?.moves.map((move) => (
              <span key={move.label} class="turn-move" title={move.label}>
                <Sprite sprite={combatGlyph(move.glyph) ?? glyphOrUnknown('unknown')} scale={1} />
                <span class="turn-every" aria-hidden="true">
                  {everyShort(move.every)}
                </span>
                <span class="visually-hidden">
                  {`, ${move.label}, every ${String(move.every)} rounds`}
                </span>
              </span>
            ))}
            {chip.ko && <span class="visually-hidden">, knocked out</span>}
          </li>
        );
      })}
    </ol>
  );
}
