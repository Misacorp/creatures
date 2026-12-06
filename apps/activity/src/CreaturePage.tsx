import { RULES } from '@creatures/game';
import { fallbackSlotOpens } from './live-flags';
import { useEffect, useRef, useState } from 'preact/hooks';
import type { Creature, GameState } from './api';
import {
  canLounge,
  cardDomId,
  explorerFacts,
  ribbonsHeldText,
  type PageFocus,
} from './creature-card-view';
import type { KnackWhere } from './combat-v2-api';
import { creatureNeeds, evolveShortfall } from './creature-needs';
import type { KnackSaved } from './creature-page/KnackPicker';
import { SHEET_FRAME, type PickerFrame } from './creature-page/picker-frame';
import {
  EQUIP_BEAT,
  PAGE_LAYOUT,
  SLOT_SHAPE,
  type EquipBeatLook,
  type PageLayout,
  type SlotShape,
} from './creature-page/taste';
import { expeditionRow } from './creature-page/stats-rows';
import {
  CreatureConfigurator,
  type ConfiguratorParts,
  type PageOpen,
} from './CreatureConfigurator';
import { CreatureIcon } from './CreatureIcon';
import { CreatureGamesRow } from './games/CreatureGamesRow';
import type { CreatureGames } from './games-types';
import type { GearSlot, GearState } from './gear-types';
import { RibbonLine } from './CreatureProgress';
import { scrollAndFocus, scrollToTop } from './scroll-to';
import {
  fusionProgressText,
  fusionStars,
  personalityLine,
  speciesAbout,
  speciesName,
} from './game';
import { GlossaryTag } from './Glossary';
import { Accordion } from './ui/Accordion';
import { ActionButton } from './ui/ActionButton';
import { ShortOfLine } from './ui/CountBadge';
import { essenceAmount } from './resource-count';
import { ArmchairIcon } from './ui/ArmchairIcon';
import { DataTable } from './ui/DataTable';
import { handleFlipKey } from './ui/flip-keys';
import type { FlipProps } from './ui/flip-logic';
import { DrillHead } from './ui/DrillHead';
import { FlipArea, FlipNav } from './ui/Flipper';

/** What a creature's buttons do; the screen that owns the cards supplies it (one action at a time). */
export interface CardActions {
  /** Wears an item or (null) takes it off; resolves true when the server accepted it. */
  onEquip: (gearId: string, creatureId: string | null) => Promise<boolean>;
  /** Earns the ribbon the creature waits for (materials only). */
  onRibbon: (creature: Creature) => void;
  /**
   * Evolves the creature, or opens the evolve screen first (the screen that owns the cards decides: every
   * evolve goes through it). `species` is the form picked there; none lets the server take the line's form.
   */
  onEvolve: (creature: Creature, species?: string) => void;
  onRename: (creature: Creature, nickname: string | null) => void;
  /** Saves the player's private note on the creature; null removes it. */
  onNote: (creature: Creature, note: string | null) => void;
  /** Makes this creature the one that lounges in the living room. */
  onLounge: (creature: Creature) => void;
  /** Puts a talent from a creature's Talent Book into a slot (for Bait). */
  onSlotTalent: (creature: Creature, talentId: string, golden: boolean, slot: number) => void;
  /**
   * Combat v2 (the three below are given only where the server's `COMBAT_V2` flag can be on; a creature without
   * v2 data never asks for them). Saves a creature's Knack (`null`: none) and says how it went: saved, locked
   * (it has fought this weekend) or failed (the notice line has the reason). Absent: the Knack can be seen, not changed.
   */
  onKnack?: (creature: Creature, knack: string | null, where: KnackWhere) => Promise<KnackSaved>;
  /** A creature learns a talent of its line's book for Bait (once). */
  onLearnTalentV2?: (creature: Creature, talentId: string) => void;
  /** Puts a learned talent into a slot (free), or (`null`) takes it out of its slot. */
  onSlotTalentV2?: (creature: Creature, talentId: string, slot: number | null) => void;
}

// The page's Stats helpers live in `creature-page/stats-rows` (the configurator draws the same table); old import paths keep working.
export { expeditionRow, statRow, statRows, statRowsV2 } from './creature-page/stats-rows';
export type { PageOpen };

/** Every part of the configurator: the page shows them all (its own blocks come around them). */
const PAGE_PARTS: ConfiguratorParts = {
  experience: true,
  explorer: true,
  crafting: true,
  stats: true,
  ability: true,
  knack: true,
  gear: true,
  talents: true,
};

export function RenameForm({
  creature,
  busy,
  onRename,
}: {
  creature: Creature;
  busy: boolean;
  onRename: CardActions['onRename'];
}) {
  const [draft, setDraft] = useState(creature.nickname ?? '');
  const inputId = `nickname-${creature.id}`;
  return (
    <Accordion title="Rename" class="rename" keepMounted>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          // Empty means "clear the nickname"; the server does the real cleaning and validation.
          onRename(creature, draft.trim() === '' ? null : draft);
        }}
      >
        <label for={inputId}>Nickname</label>
        <input
          id={inputId}
          type="text"
          value={draft}
          maxLength={40}
          autoComplete="off"
          onInput={(event) => {
            setDraft(event.currentTarget.value);
          }}
        />
        <button type="submit" disabled={busy}>
          Save
        </button>
      </form>
    </Accordion>
  );
}

/** The longest note, in characters (the server counts code points: `RULES.creatureNote`). */
const NOTE_MAX = RULES.creatureNote.maxCodePoints;

/**
 * A short private note on the creature (#76), next to Rename: plans for how to grow it, for example.
 * Open when there is a note, so it can be read at a glance. Only the owner ever sees it.
 */
export function NoteForm({
  creature,
  busy,
  onNote,
}: {
  creature: Creature;
  busy: boolean;
  onNote: CardActions['onNote'];
}) {
  const [draft, setDraft] = useState(creature.note ?? '');
  const inputId = `note-${creature.id}`;
  const used = Array.from(draft).length;
  return (
    <Accordion title="Note" class="note" defaultOpen={creature.note !== null} keepMounted>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          // Empty means "no note"; the server does the real cleaning and validation.
          onNote(creature, draft.trim() === '' ? null : draft);
        }}
      >
        <label for={inputId}>Only you can see it</label>
        <textarea
          id={inputId}
          class="prose"
          value={draft}
          rows={4}
          maxLength={NOTE_MAX}
          onInput={(event) => {
            setDraft(event.currentTarget.value);
          }}
        />
        <p class="note-foot">
          <span class="muted">{`${String(used)} / ${String(NOTE_MAX)}`}</span>
          <button type="submit" disabled={busy || draft === (creature.note ?? '')}>
            Save
          </button>
        </p>
      </form>
    </Accordion>
  );
}

/**
 * The drawer a page opens with. A gear icon of the card opens that slot's picker (when the slot is open;
 * a locked one has nothing to pick); everything else opens none.
 */
export function startingDrawer(
  focus: PageFocus,
  creature: Pick<Creature, 'level'>,
  slotOpens: Readonly<Record<GearSlot, number>>,
): PageOpen {
  if (focus?.part !== 'gear') return null;
  return creature.level >= slotOpens[focus.slot] ? { kind: 'gear', slot: focus.slot } : null;
}

/**
 * A creature's page: everything about it in one place that takes the list's spot on the Creatures tab.
 * One head (`DrillHead`): Back at the top left with "Creature", the flip arrows at its right; Escape goes back too. Lounge is one of the buttons under the name. Top to
 * bottom: who it is (one row of name, element and level; the name in its rarity colour;
 * the experience bar; tags) with the buttons for what is ready (the ribbon once the creature waits for
 * one, evolution, a waiting catch), stats with the gear's share, the finale ability (once unlocked), gear
 * as a list (`GearList`) and the talents as slots (a tap opens a bottom drawer: the item picker, or the Talent Book), About and
 * Rename. Nothing on it looks forward: a locked slot says its own level, nothing else does. It opens at
 * the top, or on the picker or the talents when the card's icon or chips were tapped.
 */
export function CreaturePage({
  creature,
  state,
  gear,
  busy,
  actions,
  focus,
  initialOpen,
  onBack,
  onAnswerCatch,
  flip,
  backLabel = 'Creatures',
  hideBack = false,
  teamAction,
  loadGames,
  frame = SHEET_FRAME,
  layout = PAGE_LAYOUT,
  slotShape = SLOT_SHAPE,
  equipBeat = EQUIP_BEAT,
}: {
  creature: Creature;
  state: GameState;
  /** The gear view; null until it has loaded (the picker then says "Loading..."). */
  gear: GearState | null;
  busy: boolean;
  actions: CardActions;
  /** Where to land when the page opens. */
  focus: PageFocus;
  /** The drawer that is up when the page opens (the workbench shows one; the game derives it from `focus`). */
  initialOpen?: PageOpen;
  /** Back to the list. */
  onBack: () => void;
  /** Back to the list, at the waiting catches at the top. */
  onAnswerCatch: () => void;
  /**
   * Flip between the creatures of the list the player came from: the arrows with the position at the top,
   * a swipe on the page, Left and Right. Without it (one creature, the workbench) the page does not flip.
   * The owner draws the next creature's page anew, so scroll, drawers and expansions start clean.
   */
  flip?: FlipProps | undefined;
  /** Where Back returns to ("Creatures"): said to screen readers ("Back to Creatures"); the head shows only "Back". */
  backLabel?: string;
  /** The page is a drawer's first step, whose X closes it: no Back button (Escape still calls `onBack`). */
  hideBack?: boolean;
  /** A button for the team the page was opened from ("Remove from team"), last on the page. */
  teamAction?: { label: string; onAct: () => void } | undefined;
  /** Loads the creature's Valley Games medals and records (a block after its talents); absent: no block. */
  loadGames?: ((creatureId: string) => Promise<CreatureGames>) | undefined;
  /**
   * Where the pickers (gear, Talent Book, Knack) open: `SHEET_FRAME` (default: bottom sheets over this page) or, when the page is
   * a step of a canvas drawer, `stepFrame()` (steps with Back). With a step frame the top row (Back, arrows, Lounge) is part of the
   * page's list, so an open picker replaces it and only the picker's Back shows.
   */
  frame?: PickerFrame;
  /** Taste CG02 (`PAGE_LAYOUT`): `B` leads with a big picture and one loadout strip, has no frame of its own and folds Stats, Valley Games and About. */
  layout?: PageLayout;
  /** Taste CG03 (`SLOT_SHAPE`): `B` draws the Knack, gear and talents as one tile with an icon. */
  slotShape?: SlotShape;
  /** Taste CG08 (`EQUIP_BEAT`): `B` ends putting a piece on with a short beat. */
  equipBeat?: EquipBeatLook;
}) {
  const id = `${cardDomId(creature.id)}-page`;
  const rootRef = useRef<HTMLElement>(null);
  const about = speciesAbout(creature.species);
  const personality = personalityLine(creature.quirk);
  // The same needs, in the same words, as the card's gold button (the server decides what is ready).
  const needs = creatureNeeds(creature, state);
  const evolveNeed = needs.find((n) => n.kind === 'evolve');
  const waitingCatch = needs.find((n) => n.kind === 'duplicate');
  // At its evolution level but short of Essence: the Evolve button greyed, with the price and what is had.
  // (The page draws it with its own note; the need's card wording is not used here.)
  const evolveShort = evolveShortfall(creature, state.balances.essence);
  // The server sends a ribbon only for a creature that stands at the level that asks for one.
  const hasActions =
    creature.ribbon !== null ||
    evolveNeed !== undefined ||
    evolveShort !== null ||
    waitingCatch !== undefined;
  const slotOpens = gear?.slotOpens ?? fallbackSlotOpens();

  const start = initialOpen ?? startingDrawer(focus, creature, slotOpens);

  // Opening: the top of the page (focus on the page itself, so a screen reader starts at the name), or
  // on the talents. A jump, not a glide: the list that was here is gone. A drawer that opens with the
  // page takes the focus itself.
  useEffect(() => {
    if (focus?.part === 'talents') {
      scrollAndFocus(document.getElementById(`${id}-talents`), 'auto');
    } else {
      scrollToTop();
      // After a flip with a button, that button (drawn anew with the page) keeps the focus instead.
      if (start === null && (flip?.focusButton ?? null) === null) {
        rootRef.current?.focus({ preventScroll: true });
      }
    }
  }, [id, focus]);

  const inStep = frame !== SHEET_FRAME;
  // The page's one head: Back at the top left with the step's name, the flip arrows at the right of the same row. The creature's own
  // name is the page's heading below it, so the head says what the page is, not who.
  // As a drawer's first step (`hideBack`) the drawer's own title and X are the head, so the page draws only its flip arrows, if any.
  const topBar = hideBack ? (
    flip === undefined ? null : (
      <div class="cp-flip-row">
        <FlipNav flip={flip} compact />
      </div>
    )
  ) : (
    <DrillHead title="Creature" backLabel={`to ${backLabel}`} onBack={onBack} step>
      {flip !== undefined && <FlipNav flip={flip} compact />}
    </DrillHead>
  );
  const lounges = canLounge(creature, state);
  // What follows the card: the games, About, Rename, the note and the team button. In a step frame they are part of the list, so an
  // open picker replaces them with the card.
  const rest = (
    <>
      {loadGames !== undefined && (
        <CreatureGamesRow creatureId={creature.id} load={loadGames} fold={layout === 'B'} />
      )}

      <Accordion title="About" headingLevel={3} defaultOpen={layout !== 'B'} class="cp-block">
        {about !== null && (
          <>
            <p class="prose">{about.description}</p>
            <ul class="tags traits" aria-label="Traits">
              {about.traits.map((trait) => (
                <li class="tag" key={trait}>
                  {trait}
                </li>
              ))}
            </ul>
          </>
        )}
        {personality !== null && <p class="muted prose">{personality}</p>}
        <DataTable
          class="sheet-facts"
          rows={[
            // Layout B's head says the name once; the species is here.
            ...(layout === 'B' ? [{ label: 'Species', value: speciesName(creature.species) }] : []),
            {
              label: <GlossaryTag entry="fusion">Fusion</GlossaryTag>,
              value: (
                <>
                  <span class="stars" aria-hidden="true">
                    {fusionStars(creature.fusionCount)}
                  </span>{' '}
                  {fusionProgressText(creature.fusionPoints)}
                </>
              ),
            },
            {
              label: <GlossaryTag entry="ribbon">Ribbons</GlossaryTag>,
              value: ribbonsHeldText(creature.ribbons),
            },
            ...explorerFacts(creature.explorer),
          ]}
        />
      </Accordion>

      <RenameForm creature={creature} busy={busy} onRename={actions.onRename} />
      <NoteForm creature={creature} busy={busy} onNote={actions.onNote} />
      {teamAction !== undefined && (
        <p class="cp-team-action">
          <button type="button" class="danger" disabled={busy} onClick={teamAction.onAct}>
            <CreatureIcon creature={creature} />
            {teamAction.label}
          </button>
        </p>
      )}
    </>
  );
  const framed: PickerFrame = inStep
    ? {
        place: (list, picker) =>
          frame.place(
            <>
              {topBar}
              {list}
              {rest}
            </>,
            picker,
          ),
      }
    : frame;

  return (
    <section
      id={id}
      ref={rootRef}
      class={`${inStep ? 'creature-page cp-stepped pix-panel' : 'creature-page pix-panel'}${layout === 'B' ? ' cp-b' : ''}`}
      tabIndex={-1}
      aria-labelledby={`${id}-name`}
      onKeyDown={(event) => {
        // Left and Right flip to the previous and next creature (a drawer keeps them for itself).
        if (handleFlipKey(event, flip)) return;
        if (event.key !== 'Escape' || event.defaultPrevented) return;
        // A text field (Rename) keeps Escape for itself; a drawer stops it before it gets here.
        const target = event.target;
        if (target !== null && 'localName' in target && target.localName === 'input') return;
        onBack();
      }}
    >
      {inStep ? null : topBar}

      <FlipArea flip={flip} class={inStep ? 'cp-stepped-area' : undefined}>
        <CreatureConfigurator
          chrome="bare"
          idBase={id}
          creature={creature}
          state={state}
          gear={gear}
          busy={busy}
          parts={PAGE_PARTS}
          actions={actions}
          knackWhere="page"
          frame={framed}
          initialOpen={start}
          focusFallback={rootRef.current}
          statsExtra={[expeditionRow(creature)]}
          layout={layout}
          slotShape={slotShape}
          equipBeat={equipBeat}
          headExtra={
            (hasActions || lounges) && (
              <div class="cp-actions">
                <RibbonLine creature={creature} busy={busy} onRibbon={actions.onRibbon} large />
                {evolveNeed !== undefined && evolveShort === null && (
                  <ActionButton
                    wide
                    large
                    label={evolveNeed.label}
                    detail={evolveNeed.detail}
                    {...(evolveNeed.cost === undefined ? {} : { cost: evolveNeed.cost })}
                    disabled={busy || evolveNeed.blocked !== undefined}
                    onClick={() => {
                      actions.onEvolve(creature);
                    }}
                  />
                )}
                {evolveShort !== null && (
                  <div class="evolve-line">
                    <ActionButton
                      wide
                      large
                      label="Evolve"
                      cost={[essenceAmount(evolveShort.cost)]}
                      disabled
                      onClick={() => undefined}
                    />
                    <p class="muted ribbon-note">
                      <ShortOfLine
                        short={{
                          have: [essenceAmount(evolveShort.have)],
                          cost: [essenceAmount(evolveShort.cost)],
                        }}
                      />{' '}
                      <GlossaryTag entry="essence" look="help" class="ribbon-help" />
                    </p>
                  </div>
                )}
                {waitingCatch !== undefined && (
                  <ActionButton
                    wide
                    large
                    label={waitingCatch.label}
                    detail={waitingCatch.detail}
                    disabled={busy}
                    onClick={onAnswerCatch}
                  />
                )}
                {lounges && (
                  <button
                    type="button"
                    class="lounge-button"
                    disabled={busy}
                    onClick={() => {
                      actions.onLounge(creature);
                    }}
                  >
                    <ArmchairIcon /> Lounge
                  </button>
                )}
              </div>
            )
          }
        />

        {inStep ? null : rest}
      </FlipArea>
    </section>
  );
}
