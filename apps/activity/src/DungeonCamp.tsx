import { useRef, useState } from 'preact/hooks';
import type { Creature } from './api';
import { CampRow } from './CampRow';
import {
  campCreatureOf,
  canSwapIn,
  keepsakeAct,
  packBadges,
  orderAfterSwap,
  restAct,
  rowIds,
  swapAct,
  swapOptions,
  type CampRowCreature,
} from './dungeon-run';
import {
  CAMP_HOME_BUTTON,
  CAMP_ARRANGE_LINE,
  CAMP_INTRO,
  CAMP_TITLE,
  NO_SWAP_LINE,
  OUT_UNTIL_CAMP,
  campChoiceLines,
  isPackEmpty,
  runHpText,
} from './dungeon-text';
import type {
  DungeonAct,
  DungeonKeepsakeView,
  DungeonPack,
  DungeonRunCreature,
} from './dungeon-types';
import { creatureName, getSpecies } from './game';
import { IN_TEAM_NOTE } from './roster-picker';
import { ChoiceButton, ChoiceList } from './ui/ChoiceList';
import { CountBadgeList } from './ui/CountBadge';
import { CreatureList } from './ui/CreatureList';
import { RevealShell } from './ui/RevealShell';
import { RosterPicker } from './ui/RosterPicker';
import { useWizard, type WizardStep } from './ui/use-wizard';
import { WizardView } from './ui/Wizard';

type Step = 'menu' | 'keepsake' | 'who' | 'out' | 'arrange';

/**
 * The camp's steps on the shared wizard (`ui/Wizard`): a branching flow. The menu opens either the keepsake
 * step (a pick acts) or the swap chain (who comes in, from a picker, then `out`, then `arrange`). Back from
 * `out` is the menu, though `keepsake` stands before it in the list. The menu is drawn by the card itself
 * (no head); the other steps get the wizard's head, level 4 under the card's heading.
 */
const CAMP_STEPS: readonly WizardStep<Step>[] = [
  { id: 'menu', title: CAMP_TITLE, backLabel: 'to the camp' },
  { id: 'keepsake', title: 'Take a keepsake', backLabel: 'to the camp' },
  { id: 'out', title: 'Who goes home?', backLabel: 'to the camp', back: 'menu' },
  { id: 'arrange', title: 'Arrange your row', backLabel: 'to who goes home' },
];

/**
 * The same flow as a canvas drawer's body (`host="canvas"`, the Cave): who comes in is one more step of the wizard (a `CreatureList`),
 * not a sheet over the drawer (`ux-patterns.md`, "A place is a canvas"), and the first step has its own Back (it leaves the drawer).
 */
const CAMP_CANVAS_STEPS: readonly WizardStep<Step>[] = [
  { id: 'menu', title: 'Pick one', backLabel: 'to the cave' },
  { id: 'keepsake', title: 'Take a keepsake', backLabel: 'to the camp', back: 'menu' },
  { id: 'who', title: 'Choose who comes in', backLabel: 'to the camp', back: 'menu' },
  { id: 'out', title: 'Who goes home?', backLabel: 'to who comes in', back: 'who' },
  { id: 'arrange', title: 'Arrange your row', backLabel: 'to who goes home', back: 'out' },
];

interface Props {
  /** The row now, left to right. */
  team: readonly DungeonRunCreature[];
  pack: DungeonPack;
  /** The camp the run stands at: the two keepsakes on offer (stored by the server) and the Rest's share. */
  camp: { offers: readonly DungeonKeepsakeView[]; restBp: number };
  /** Everything the player owns: Swap brings one of those that are not in the row. */
  creatures: readonly Creature[];
  busy: boolean;
  /** 2 on a run of combat v2: a creature at 0 HP is out (greyed, "Out") until the camp swaps it. */
  rules?: 2 | undefined;
  /** The player chose: the act to send (a camp choice with the row's order, or heading home). */
  onAct: (act: DungeonAct) => void;
  /**
   * Open at this step (the workbench shows each one); `initialIncoming` is who is coming in for the
   * `out` and `arrange` steps, and `initialOut` who goes home for `arrange`.
   */
  initialStep?: Step;
  initialIncoming?: string;
  initialOut?: string;
  /**
   * Where the camp is drawn. `page` (default): a card with its own heading; who comes in opens a sheet. `canvas`: the body of a canvas
   * drawer (the Cave): no card, the head with Back on every step, and who comes in is a step, never a sheet.
   */
  host?: 'page' | 'canvas';
  /** `canvas` host: Back from the first step (close the drawer). */
  onExit?: () => void;
}

/**
 * The camp, halfway up the map. Pick one thing: Rest (standing creatures recover part of their HP),
 * take a keepsake (one of two), or Swap (a creature from the collection comes in at full HP, and
 * one of the row goes home; the knocked-out one is easy to see). The row sits above the choices on
 * the same board as the dungeon entry, each creature with its HP under it, and can be rearranged
 * for free by dragging (a tap opens a creature's popover); the order goes along with the choice. A Swap has one more step after
 * "who goes home": the row as it will stand, with the new creature in the place of the one that left,
 * which can be rearranged before the swap is confirmed, so the recruit can stand anywhere. Apart
 * from the three, the player may head home and keep the whole pack; that asks once more before it
 * ends the run. The steps run on the shared wizard (`ui/Wizard`, branching; see `CAMP_STEPS`). The server
 * checks every act again: this only builds them.
 */
export function DungeonCamp({
  team,
  pack,
  camp,
  creatures,
  busy,
  rules,
  onAct,
  initialStep,
  initialIncoming,
  initialOut,
  host = 'page',
  onExit,
}: Props) {
  const inCanvas = host === 'canvas';
  const [order, setOrder] = useState(() => rowIds(team));
  const wizard = useWizard(inCanvas ? CAMP_CANVAS_STEPS : CAMP_STEPS, {
    initial: initialStep,
    onExit,
  });
  const step = wizard.step;
  const [incoming, setIncoming] = useState<string | null>(initialIncoming ?? null);
  const [picking, setPicking] = useState(false);
  const [confirmHome, setConfirmHome] = useState(false);
  /** The creature that goes home, once picked (the swap's second step). */
  const [outId, setOutId] = useState<string | null>(initialOut ?? null);
  /** The row as a swap leaves it (the new creature in the place of the one that went home), as the player arranges it. */
  const [arranged, setArranged] = useState<string[]>(() =>
    initialOut !== undefined && initialIncoming !== undefined
      ? orderAfterSwap(rowIds(team), initialOut, initialIncoming)
      : [],
  );
  const swapButton = useRef<HTMLButtonElement>(null);

  const ordered = order.flatMap((id) => {
    const found = team.find((c) => c.id === id);
    return found === undefined ? [] : [found];
  });
  const lines = campChoiceLines(camp.restBp);
  const swappable = canSwapIn(creatures, order);
  const comesIn = creatures.find((c) => c.id === incoming);

  /** A creature of the run's row for the camp's board. */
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

  const row = (
    ids: readonly string[],
    onChange: (order: string[]) => void,
  ): ReturnType<typeof CampRow> => (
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

  const pickIncoming = (id: string): void => {
    setIncoming(id);
    wizard.goTo('out');
  };
  const menuView = (
    <>
      <>
        <p class="muted prose">{CAMP_INTRO}</p>
        {row(order, setOrder)}
        <ChoiceList label="Pick one">
          <ChoiceButton
            label={lines.rest.label}
            line={lines.rest.line}
            disabled={busy}
            onClick={() => {
              onAct(restAct(order));
            }}
          />
          <ChoiceButton
            label={lines.keepsake.label}
            line={lines.keepsake.line}
            disabled={busy || camp.offers.length === 0}
            onClick={() => {
              wizard.goTo('keepsake');
            }}
          />
          <ChoiceButton
            buttonRef={swapButton}
            label={lines.swap.label}
            line={swappable ? lines.swap.line : NO_SWAP_LINE}
            disabled={busy || !swappable}
            onClick={() => {
              if (inCanvas) wizard.goTo('who');
              else setPicking(true);
            }}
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
                  <CountBadgeList
                    items={packBadges(pack)}
                    label="Your pack"
                    class="run-pack-items"
                  />
                </>
              )}
              <p class="button-row">
                <button
                  type="button"
                  class="danger"
                  disabled={busy}
                  onClick={() => {
                    onAct({ type: 'home' });
                  }}
                >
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
            <>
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
            </>
          )}
        </div>
      </>
    </>
  );
  const stepView = (
    <>
      {step === 'keepsake' && (
        <ChoiceList label="Keepsakes on offer">
          {camp.offers.map((offer) => (
            <ChoiceButton
              key={offer.id}
              label={offer.name}
              line={offer.description}
              disabled={busy}
              onClick={() => {
                onAct(keepsakeAct(order, offer.id));
              }}
            />
          ))}
        </ChoiceList>
      )}

      {step === 'who' && (
        <CreatureList
          options={swapOptions(creatures, order)}
          showEffects={false}
          placedNote={IN_TEAM_NOTE}
          class="flat"
          selection={{
            mode: 'pick',
            label: 'Anyone you own that is not in the row',
            onPick: pickIncoming,
          }}
        />
      )}

      {step === 'out' && (
        <>
          <p class="muted prose">
            {comesIn === undefined ? 'A fresh creature' : creatureName(comesIn)} comes in at full
            HP.
          </p>
          <ChoiceList label="Pick who goes home">
            {ordered.map((creature) => (
              <ChoiceButton
                key={creature.id}
                class={`camp-out${creature.hp <= 0 ? ' ko' : ''}`}
                label={creature.name}
                line={`Level ${String(creature.level)} · ${runHpText(creature, rules)}`}
                disabled={busy || incoming === null}
                onClick={() => {
                  if (incoming === null) return;
                  setOutId(creature.id);
                  setArranged(orderAfterSwap(order, creature.id, incoming));
                  wizard.goTo('arrange');
                }}
              />
            ))}
          </ChoiceList>
        </>
      )}

      {step === 'arrange' && (
        <>
          <p class="muted prose">{CAMP_ARRANGE_LINE}</p>
          {row(arranged, setArranged)}
          <p class="button-row camp-arrange-actions">
            <button
              type="button"
              class="camp-confirm"
              disabled={busy || incoming === null || outId === null}
              onClick={() => {
                if (incoming !== null && outId !== null) onAct(swapAct(arranged, outId, incoming));
              }}
            >
              Swap and push on
            </button>
          </p>
        </>
      )}
    </>
  );

  if (inCanvas) {
    // The drawer's body: the wizard's head on every step (Back on the first leaves the drawer), no card, no sheet.
    return (
      <WizardView
        key={step}
        wizard={wizard}
        focus={step !== 'menu'}
        disabled={busy}
        class="dungeon-camp camp-step"
      >
        {step === 'menu' ? menuView : stepView}
      </WizardView>
    );
  }

  return (
    <RevealShell
      id="dungeon-camp-heading"
      title={CAMP_TITLE}
      class="dungeon-camp"
      pix
      arrive
      footer={<></>}
    >
      {step === 'menu' && menuView}

      {step !== 'menu' && (
        <WizardView key={step} wizard={wizard} level={4} focus disabled={busy} class="camp-step">
          {stepView}
        </WizardView>
      )}

      {picking && (
        <RosterPicker
          title="Choose who comes in"
          status="Anyone you own that is not in the row"
          options={swapOptions(creatures, order)}
          showEffects={false}
          placedNote={IN_TEAM_NOTE}
          anchor={() => swapButton.current}
          onPick={(id) => {
            setPicking(false);
            pickIncoming(id);
          }}
          onClose={() => {
            setPicking(false);
          }}
        />
      )}
    </RevealShell>
  );
}
