import type { ComponentChildren } from 'preact';
import type { SpriteDef } from '../sprites/sprite-data';
import { Sprite } from '../sprites/Sprite';
import { Accordion } from './Accordion';

/** What the card is about: the boss of the stage, or the foe of the room the run ended in. */
export interface ResultHero {
  name: string;
  sprite?: SpriteDef | undefined;
  /** A boss that held (the stage was not cleared) is drawn plain; one that fell is drawn as `fallen`. */
  fell: boolean;
}

/**
 * One result, the same in every place: the outcome (a tag, said once) and the boss or room, the rewards, and one fold for the numbers
 * behind it. A part that has nothing (`rewards` null, no `fold`) is not drawn: no empty box, no zero. It is configuration only: the
 * caller says what to show, never where the card sits.
 */
export function ResultCard({
  hero,
  outcome,
  line,
  rewards,
  fold,
}: {
  hero: ResultHero;
  /** The outcome as a tag ("Cleared", "Home safe"). */
  outcome: ComponentChildren;
  /** One line under the name on how it went; plain text. */
  line?: string | null | undefined;
  /** The reward tiles (`Rewards` with `big`, the Cave's badges and loot); null: nothing was won. */
  rewards: ComponentChildren | null;
  /** The numbers behind the result, folded: the scoreboard, or the route. */
  fold?: { title: string; meta?: string; children: ComponentChildren } | undefined;
}) {
  return (
    <div class="result-card">
      <div class="result-top">
        {hero.sprite !== undefined && (
          <div class={hero.fell ? 'result-art fell' : 'result-art'} aria-hidden="true">
            <Sprite sprite={hero.sprite} scale={4} />
          </div>
        )}
        <p class="result-name pix">{hero.name}</p>
        <p class="result-outcome">{outcome}</p>
        {line !== undefined && line !== null && line !== '' && (
          <p class="result-line prose">{line}</p>
        )}
      </div>
      {rewards !== null && <div class="result-rewards">{rewards}</div>}
      {fold !== undefined && (
        <Accordion
          title={fold.title}
          {...(fold.meta === undefined ? {} : { meta: fold.meta })}
          variant="compact"
        >
          <div class="result-fold">{fold.children}</div>
        </Accordion>
      )}
    </div>
  );
}
