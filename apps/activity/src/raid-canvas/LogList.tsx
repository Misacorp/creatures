/**
 * The Log drawer's body: the fight in player words, a small heading per round and under it one `DataTable` row per line (`logRounds`). A
 * row is the actor's picture (a creature's `CreatureFigure`, the boss's art), the words, and at the right the element's icon with the
 * number that landed. In a DEV build the engine's own text is folded under it.
 */
import { bossSprite } from '../sprites/creature-sprites';
import { Sprite } from '../sprites/Sprite';
import { Accordion } from '../ui/Accordion';
import { CreatureFigure } from '../ui/CreatureFigure';
import { DataTable, type DataRow } from '../ui/DataTable';
import { GameIcon } from '../ui/GameIcon';
import { SectionHead } from '../RaidSummaryParts';
import type { FightLog } from './log-feed';
import { logRounds, type LogActor, type LogLine } from './log-view';

function ActorArt({ actor }: { actor: LogActor | null }) {
  if (actor === null) return null;
  if (actor.kind === 'creature') {
    return (
      <span class="log-art" aria-hidden="true">
        <CreatureFigure creature={{ species: actor.species, shiny: actor.shiny }} scale={2} />
      </span>
    );
  }
  const sprite = bossSprite(actor.id);
  return sprite === undefined ? null : (
    <span class="log-art" aria-hidden="true">
      <Sprite sprite={sprite} scale={1} />
    </span>
  );
}

/** The right of a row: the element's icon and the number. */
function Landed({ line }: { line: LogLine }) {
  if (line.element === null && line.amount === null) return null;
  return (
    <span class="log-landed">
      {line.element !== null && (
        <GameIcon icon={{ kind: 'element', element: line.element }} scale={2} />
      )}
      {line.amount !== null && (
        <span class={line.crit ? 'log-amount special-text' : 'log-amount'}>
          {line.amount.heal ? '+' : ''}
          {line.amount.value}
        </span>
      )}
    </span>
  );
}

const rowOf = (line: LogLine): DataRow => ({
  icon: <ActorArt actor={line.actor} />,
  label: <span class="log-text">{line.text}</span>,
  value: <Landed line={line} />,
});

export function LogList({ log }: { log: FightLog }) {
  const rounds = logRounds(log.events, log.context);
  return (
    <>
      {rounds.map((round) => (
        <section key={round.round} class="log-round" aria-label={round.heading}>
          <SectionHead>{round.heading}</SectionHead>
          <DataTable class="log-table" bright rows={round.lines.map(rowOf)} />
        </section>
      ))}
      {__DEV_TOOLS_BUILD__ && log.raw.length > 0 && (
        <Accordion title="Raw log (dev build)" variant="compact">
          <ol class="replay-log rc-log" aria-label="Raw fight log">
            {log.raw.map((text, i) => (
              <li key={i}>{text}</li>
            ))}
          </ol>
        </Accordion>
      )}
    </>
  );
}
