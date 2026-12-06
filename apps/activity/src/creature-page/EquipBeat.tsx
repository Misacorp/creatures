import { useEffect, useState } from 'preact/hooks';
import { ItemThumb } from '../GearArt';
import { gearName, slotName, type WornItem } from '../gear-view';
import { usePrefersReducedMotion } from '../hooks';
import { BEAT_FRAMES, BEAT_HOLD_MS, BEAT_STEP_MS, tickValue, type BeatChange } from './equip-beat';

/**
 * The short beat when a piece goes on (taste CG08 B): the piece's tile drops into a well that is the slot, then the stats it changed tick up
 * (a number holds until the tile has landed). `data-frame` says where it is, so a still can show any frame. With reduced motion the end
 * state shows at once. It never blocks anything: it is a line in the page, not a layer. A tap or key anywhere skips to the end state, and
 * the next tap clears it; it clears itself after a few seconds. The words are in one polite sentence; the ticking numbers are decoration.
 */
export function EquipBeat({
  piece,
  changes,
  onDone,
  startFrame,
}: {
  piece: WornItem;
  changes: readonly BeatChange[];
  onDone: () => void;
  /** Hold the beat at this frame and do not run (the workbench's stills). */
  startFrame?: number;
}) {
  const reduced = usePrefersReducedMotion();
  const still = startFrame !== undefined;
  const [frame, setFrame] = useState(still ? startFrame : reduced ? BEAT_FRAMES : 0);
  const ended = frame >= BEAT_FRAMES;

  // The frames: one step at a time to the end. (Reduced motion starts at the end, so this never runs.)
  useEffect(() => {
    if (still || ended) return undefined;
    const timer = setTimeout(() => {
      setFrame((f) => f + 1);
    }, BEAT_STEP_MS);
    return () => {
      clearTimeout(timer);
    };
  }, [frame, ended, still]);

  // The end state stays a little, then clears.
  useEffect(() => {
    if (still || !ended) return undefined;
    const timer = setTimeout(onDone, BEAT_HOLD_MS);
    return () => {
      clearTimeout(timer);
    };
  }, [ended, still]);

  // Skip: the first tap or key anywhere jumps to the end state, the next one clears it. Neither is stopped, so the tap does its own work.
  useEffect(() => {
    if (still || typeof document === 'undefined') return undefined;
    const skip = (): void => {
      if (frame < BEAT_FRAMES) setFrame(BEAT_FRAMES);
      else onDone();
    };
    document.addEventListener('pointerdown', skip, true);
    document.addEventListener('keydown', skip, true);
    return () => {
      document.removeEventListener('pointerdown', skip, true);
      document.removeEventListener('keydown', skip, true);
    };
  }, [frame, still]);

  const name = gearName(piece.baseId);
  const said = [
    `${name} is on.`,
    ...changes.map((c) => `${c.label} ${String(c.from)} to ${String(c.to)}.`),
  ].join(' ');
  return (
    <div class="equip-beat" data-frame={frame} role="status">
      <span class="visually-hidden">{said}</span>
      <span class="eb-well" aria-hidden="true">
        <span class="eb-tile">
          <ItemThumb item={piece} scale={3} />
        </span>
      </span>
      <div class="eb-text pix" aria-hidden="true">
        <strong class="eb-title">
          {name} on the {slotName(piece.slot).toLowerCase()}
        </strong>
        {changes.length > 0 && (
          <ul class="eb-stats">
            {changes.map((c) => {
              const now = tickValue(c.from, c.to, frame);
              const gain = c.to - c.from;
              return (
                <li key={c.label}>
                  <span class="eb-label">{c.label}</span>
                  <span class="eb-num">{now}</span>
                  {now === c.to && (
                    <span class={gain > 0 ? 'eb-delta up' : 'eb-delta down'}>
                      {gain > 0 ? `+${String(gain)}` : String(gain)}
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
