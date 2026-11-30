/**
 * What the camp shows, as plain pieces that take what to show and what to do: the choices, the keepsakes on offer, who comes in, who goes
 * home, the row to arrange. They know nothing of where they are drawn. The page (`DungeonCamp`: a card with a picker sheet) and the
 * Cave's drawer (`cave-canvas/CampPanel`: wizard steps) each put them together. `useCampSwap` holds the swap's choices.
 */
import type { Ref } from 'preact';
import { useState } from 'preact/hooks';
import type { Creature } from './api';
import { CampRow } from './CampRow';
import {
  campCreatureOf,
  canSwapIn,
  packBadges,
  orderAfterSwap,
  rowIds,
  swapOptions,
  type CampRowCreature,
} from './dungeon-run';
import {
  CAMP_ARRANGE_LINE,
  CAMP_HOME_BUTTON,
  CAMP_INTRO,
  NO_SWAP_LINE,
  OUT_UNTIL_CAMP,
  campChoiceLines,
  isPackEmpty,
  runHpText,
} from './dungeon-text';
import type { DungeonKeepsakeView, DungeonPack, DungeonRunCreature } from './dungeon-types';
import { creatureName, getSpecies } from './game';
import { IN_TEAM_NOTE } from './roster-picker';
import { ChoiceButton, ChoiceList } from './ui/ChoiceList';
import { CountBadgeList } from './ui/CountBadge';
import { CreatureList } from './ui/CreatureList';

/** The swap's choices so far: the row's order, who comes in, who goes home, the row as arranged. */
export function useCampSwap(
  team: readonly DungeonRunCreature[],
  initial: { incoming?: string | undefined; out?: string | undefined } = {},
) {
  const [order, setOrder] = useState(() => rowIds(team));
  const [incoming, setIncoming] = useState<string | null>(initial.incoming ?? null);
  const [outId, setOutId] = useState<string | null>(initial.out ?? null);
  const [arranged, setArranged] = useState<string[]>(() =>
    initial.out !== undefined && initial.incoming !== undefined
      ? orderAfterSwap(rowIds(team), initial.out, initial.incoming)
      : [],
  );
  return {
    order,
    setOrder,
    incoming,
    outId,
    arranged,
    setArranged,
    /** Who comes in is picked. */
    pickIncoming: (id: string): void => {
      setIncoming(id);
    },
    /** Who goes home is picked: the row as the swap leaves it, to arrange. */
    pickOut: (id: string): void => {
      if (incoming === null) return;
      setOutId(id);
      setArranged(orderAfterSwap(order, id, incoming));
    },
  };
}

/** The row on the camp's board: each creature of the run (the one coming in fresh), with its HP; rearranged by dragging. */
export function CampBoard({
  team,
  creatures,
  ids,
  busy,
  rules,
  onChange,
}: {
  team: readonly DungeonRunCreature[];
  creatures: readonly Creature[];
  ids: readonly string[];
  busy: boolean;
  rules?: 2 | undefined;
  onChange: (order: string[]) => void;
}) {
  const rowCreature = (id: string): CampRowCreature[] => {
    const found = team.find((c) => c.id === id);
    if (found !== undefined) return [campCreatureOf(found)];
    // The one that comes in: fresh, at full HP.
    const fresh = creatures.find((c) => c.id === id);
    if (fresh === undefined) return [];
    return [
      {
        id: fresh.id,
        name: creatureName(fresh),
        species: fresh.species,
        level: fresh.level,
        element: getSpecies(fresh.species)?.element ?? 'unknown',
        role: getSpecies(fresh.species)?.role ?? 'unknown',
        hp: null,
        gear: [],
      },
    ];
  };
  return (
    <>
      <CampRow
        creatures={ids.flatMap(rowCreature)}
        disabled={busy}
        onChange={onChange}
        rules={rules}
      />
      {rules === 2 && ids.some((id) => (team.find((c) => c.id === id)?.hp ?? 1) <= 0) && (
        <p class="muted prose camp-out-line">{OUT_UNTIL_CAMP}</p>
      )}
    </>
  );
}

/** The camp's choices: Rest, a keepsake, Swap, or head home (asks once more). The row sits above them. */
export function CampChoices({
  team,
  creatures,
  pack,
  offers,
  restBp,
  order,
  busy,
  rules,
  onOrder,
  onRest,
  onKeepsake,
  onSwap,
  onHome,
  swapRef,
}: {
  team: readonly DungeonRunCreature[];
  creatures: readonly Creature[];
  pack: DungeonPack;
  offers: readonly DungeonKeepsakeView[];
  restBp: number;
  order: readonly string[];
  busy: boolean;
  rules?: 2 | undefined;
  onOrder: (order: string[]) => void;
  onRest: () => void;
  onKeepsake: () => void;
  onSwap: () => void;
  onHome: () => void;
  /** The Swap button (a sheet that opens from it returns the focus there). */
  swapRef?: Ref<HTMLButtonElement>;
}) {
  const [confirmHome, setConfirmHome] = useState(false);
  const lines = campChoiceLines(restBp);
  const swappable = canSwapIn(creatures, order);
  return (
    <>
      <p class="muted prose">{CAMP_INTRO}</p>
      <CampBoard
        team={team}
        creatures={creatures}
        ids={order}
        busy={busy}
        rules={rules}
        onChange={onOrder}
      />
      <ChoiceList label="Pick one">
        <ChoiceButton
          label={lines.rest.label}
          line={lines.rest.line}
          disabled={busy}
          onClick={onRest}
        />
        <ChoiceButton
          label={lines.keepsake.label}
          line={lines.keepsake.line}
          disabled={busy || offers.length === 0}
          onClick={onKeepsake}
        />
        <ChoiceButton
          {...(swapRef === undefined ? {} : { buttonRef: swapRef })}
          label={lines.swap.label}
          line={swappable ? lines.swap.line : NO_SWAP_LINE}
          disabled={busy || !swappable}
          onClick={onSwap}
        />
      </ChoiceList>
      <div class="camp-home">
        {confirmHome ? (
          <div class="confirm" role="group" aria-label="Head home">
            {isPackEmpty(pack) ? (
              <p>Head home now? Your pack is empty, but your experience is safe.</p>
            ) : (
              <>
                <p>Head home now? You keep your whole pack:</p>
                <CountBadgeList items={packBadges(pack)} label="Your pack" class="run-pack-items" />
              </>
            )}
            <p class="button-row">
              <button type="button" class="danger" disabled={busy} onClick={onHome}>
                Yes, head home
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  setConfirmHome(false);
                }}
              >
                Not yet
              </button>
            </p>
          </div>
        ) : (
          <button
            type="button"
            class="camp-home-button"
            disabled={busy}
            onClick={() => {
              setConfirmHome(true);
            }}
          >
            {CAMP_HOME_BUTTON}
          </button>
        )}
      </div>
    </>
  );
}

/** The keepsakes on offer; a pick takes one. */
export function CampKeepsakes({
  offers,
  busy,
  onPick,
}: {
  offers: readonly DungeonKeepsakeView[];
  busy: boolean;
  onPick: (id: string) => void;
}) {
  return (
    <ChoiceList label="Keepsakes on offer">
      {offers.map((offer) => (
        <ChoiceButton
          key={offer.id}
          label={offer.name}
          line={offer.description}
          disabled={busy}
          onClick={() => {
            onPick(offer.id);
          }}
        />
      ))}
    </ChoiceList>
  );
}

/** Who comes in: anyone owned that is not in the row, as the creature list. */
export function CampWho({
  creatures,
  order,
  onPick,
}: {
  creatures: readonly Creature[];
  order: readonly string[];
  onPick: (id: string) => void;
}) {
  return (
    <CreatureList
      options={swapOptions(creatures, order)}
      showEffects={false}
      placedNote={IN_TEAM_NOTE}
      class="flat"
      selection={{ mode: 'pick', label: 'Anyone you own that is not in the row', onPick }}
    />
  );
}

/** Who goes home: the row, each with its HP (the knocked-out one is easy to see). */
export function CampOut({
  team,
  order,
  comesIn,
  chosen,
  busy,
  rules,
  onPick,
}: {
  team: readonly DungeonRunCreature[];
  order: readonly string[];
  /** The creature that comes in, to name it (undefined: not among those owned). */
  comesIn: Creature | undefined;
  /** Someone has been picked to come in: without one nobody can be sent home. */
  chosen: boolean;
  busy: boolean;
  rules?: 2 | undefined;
  onPick: (id: string) => void;
}) {
  const ordered = order.flatMap((id) => team.filter((c) => c.id === id));
  return (
    <>
      <p class="muted prose">
        {comesIn === undefined ? 'A fresh creature' : creatureName(comesIn)} comes in at full HP.
      </p>
      <ChoiceList label="Pick who goes home">
        {ordered.map((creature) => (
          <ChoiceButton
            key={creature.id}
            class={`camp-out${creature.hp <= 0 ? ' ko' : ''}`}
            label={creature.name}
            line={`Level ${String(creature.level)} · ${runHpText(creature, rules)}`}
            disabled={busy || !chosen}
            onClick={() => {
              onPick(creature.id);
            }}
          />
        ))}
      </ChoiceList>
    </>
  );
}

/** The row as the swap leaves it, to arrange before it is confirmed. */
export function CampArrange({
  team,
  creatures,
  arranged,
  busy,
  rules,
  ready,
  onChange,
  onConfirm,
}: {
  team: readonly DungeonRunCreature[];
  creatures: readonly Creature[];
  arranged: readonly string[];
  busy: boolean;
  rules?: 2 | undefined;
  /** Both creatures are chosen. */
  ready: boolean;
  onChange: (order: string[]) => void;
  onConfirm: () => void;
}) {
  return (
    <>
      <p class="muted prose">{CAMP_ARRANGE_LINE}</p>
      <CampBoard
        team={team}
        creatures={creatures}
        ids={arranged}
        busy={busy}
        rules={rules}
        onChange={onChange}
      />
      <p class="button-row camp-arrange-actions">
        <button type="button" class="camp-confirm" disabled={busy || !ready} onClick={onConfirm}>
          Swap and push on
        </button>
      </p>
    </>
  );
}
