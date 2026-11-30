import { elementClass } from '../art';
import { glyphOrUnknown } from '../glyphs';
import { Sprite } from '../sprites/Sprite';
import type { FxItem } from '../stage-fx';
import { fxRef } from './StageFx';

/**
 * A word with its two element colours put into its letters, as two parts (the first half in the mark's colour, the second in the
 * hitter's; never markup built from the word: each part is text). A reaction's name is drawn with it.
 */
function SplitName({
  text,
  elements,
}: {
  text: string;
  elements: readonly [string | null, string | null];
}) {
  const letters = Array.from(text);
  const half = Math.ceil(letters.length / 2);
  return (
    <>
      <span class={elementClass(elements[0])}>{letters.slice(0, half).join('')}</span>
      <span class={elementClass(elements[1])}>{letters.slice(half).join('')}</span>
    </>
  );
}

/**
 * The numbers and words that float over a creature or the boss. A creature's hit on the boss is a number in its element's colour, a
 * crit the same number ending with "!" in two hard halves (`crit-split`); a Blocked hit is the shield and 0; a reaction is one float:
 * its name in its two element colours with, under it on one line, the hit's total and the bonus ("452 +307"); a Guard's save is a
 * large shield (with what it kept off, when known; the Guard itself bursts a shield out, `GuardBursts`); a boost is rising arrows; a Knack's name is a small word. All of it is text and drawings, never markup built from a name.
 */
export function FloatsV2({ fx, target }: { fx: readonly FxItem[]; target: string | null }) {
  // The hits whose number rides in a reaction's callout, so they are not drawn twice.
  const taken = new Set<number>();
  for (const { cue } of fx)
    if (cue.kind === 'float' && cue.tone === 'reaction' && cue.hit !== undefined)
      taken.add(cue.hit.i);
  return (
    <>
      {fx.map((item) => {
        const { cue } = item;
        if (cue.kind !== 'float' || cue.target !== target) return null;
        if (cue.tone === 'hit' && taken.has(cue.i)) return null;
        const [markEl, hitEl] = cue.elements ?? [null, null];
        const merged = cue.tone === 'reaction' ? cue.hit : undefined;
        const colour =
          cue.tone === 'hit'
            ? elementClass(cue.element ?? null)
            : merged === undefined
              ? ''
              : elementClass(hitEl);
        return (
          <span
            key={`float-${cue.tone}-${String(cue.i)}`}
            class={`float float-${cue.tone}${cue.crit ? ' crit' : ''}${colour === '' ? '' : ` ${colour}`}${
              cue.tone === 'reaction' ? ' rx' : ''
            } lane-${String(item.lane)}`}
            ref={fxRef(item, { '--drift': cue.drift, '--lane': item.lane })}
          >
            <span class="float-body">
              {cue.tone === 'reaction' ? (
                <>
                  <span class="float-text rx-name">
                    {cue.elements === undefined ? (
                      cue.text
                    ) : (
                      <SplitName text={cue.text} elements={[markEl, hitEl]} />
                    )}
                  </span>
                  <span class="rx-numbers">
                    {merged !== undefined && (
                      <span class="rx-num">
                        {merged.crit ? (
                          <span class="crit-split">{`${merged.text}!`}</span>
                        ) : (
                          merged.text
                        )}
                      </span>
                    )}
                    {cue.sub !== undefined && <span class="rx-bonus">{cue.sub}</span>}
                  </span>
                </>
              ) : (
                <>
                  {cue.tone === 'boost' && (
                    <span class="float-arrows">
                      <i />
                      <i />
                    </span>
                  )}
                  <span class="float-text">
                    {(cue.tone === 'blocked' || cue.tone === 'save') && (
                      <Sprite sprite={glyphOrUnknown('shield')} scale={1} class="float-shield" />
                    )}
                    {cue.tone === 'hit' && cue.crit ? (
                      <span class="crit-split">{`${cue.text}!`}</span>
                    ) : cue.tone === 'save' ? (
                      <span class="save-num">{cue.text}</span>
                    ) : (
                      cue.text
                    )}
                  </span>
                  {cue.sub !== undefined && <span class="float-sub">{cue.sub}</span>}
                </>
              )}
            </span>
          </span>
        );
      })}
    </>
  );
}
