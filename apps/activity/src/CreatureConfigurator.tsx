import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import type { Creature, GameState } from './api';
import { creatureV2, savedKnack } from './combat-v2-view';
import type { KnackWhere } from './combat-v2-api';
import { CreatureIcon } from './CreatureIcon';
import { CreatureLoadout } from './CreatureLoadout';
import { cardDomId } from './creature-card-view';
import type { CardActions } from './CreaturePage';
import { itemPickerSlot } from './creature-page/ItemPicker';
import { KnackSection, knackSlot, type KnackSaved } from './creature-page/KnackPicker';
import { beatChanges, beatStats, type BeatStat } from './creature-page/equip-beat';
import { EquipBeat } from './creature-page/EquipBeat';
import { PageHeader } from './creature-page/PageHeader';
import { GearTiles, KnackTile, TalentTiles } from './creature-page/slot-tiles';
import {
  EQUIP_BEAT,
  PAGE_LAYOUT,
  SLOT_SHAPE,
  type EquipBeatLook,
  type PageLayout,
  type SlotShape,
} from './creature-page/taste';
import { TalentSlots } from './creature-page/PageSlots';
import { statRows } from './creature-page/stats-rows';
import { SHEET_FRAME, type PickerFrame, type PickerSlot } from './creature-page/picker-frame';
import { talentBookSlot } from './creature-page/TalentBookDrawer';
import { talentBookV2Slot } from './creature-page/TalentBookV2Drawer';
import { fallbackSlotOpens } from './live-flags';
import { GearList } from './GearList';
import { wornItemOf } from './gear-view';
import type { GearItem, GearSlot, GearState } from './gear-types';
import { GlossaryTag } from './Glossary';
import { abilityDef } from './live';
import { scrollAndFocus } from './scroll-to';
import { Accordion } from './ui/Accordion';
import { DataTable, type DataRow } from './ui/DataTable';

/**
 * What the configurator shows, part by part; a part left out is not drawn. The screen that uses it picks
 * the parts its task needs (a dungeon run: experience, stats, gear and talents).
 */
export interface ConfiguratorParts {
  /** The level and the experience bar (the card's row). */
  experience?: boolean;
  /** The explorer rank and its bar. */
  explorer?: boolean;
  /** The Crafting level and its bar (from the gear view's skills; nothing until it has loaded). */
  crafting?: boolean;
  /** The Stats table, gear folded in (the page's). */
  stats?: boolean;
  /** The finale ability, once unlocked (the page's). */
  ability?: boolean;
  /**
   * The Knack, in place of the ability (combat v2: finale abilities are gone, R11): drawn only for a creature with v2
   * data, so a game without the flag shows what it always did. A tap opens the Knack picker.
   */
  knack?: boolean;
  /** The Knack is locked: it shows what is saved, a tap does nothing. */
  knackLocked?: boolean;
  /** The gear list (`GearList`); a tap on a slot opens the item picker. */
  gear?: boolean;
  /** The gear list is locked: it shows what is worn, a tap does nothing. */
  gearLocked?: boolean;
  /** The talent slots; a tap opens the Talent Book. */
  talents?: boolean;
}

/** A button under the parts ("Creature page", "Remove from team"). */
export interface ConfiguratorButton {
  label: string;
  onAct: () => void;
  /** It takes something away (Remove from team): the red button. */
  danger?: boolean;
  /** The creature's small picture before the words, so a button far down the card says whose it is. */
  withCreature?: boolean;
}

/**
 * Which picker is up: an item picker for a gear slot, the Talent Book for a talent slot, the Knack picker (combat v2; `note` is what it
 * opens with, for the workbench), or none.
 */
export type PageOpen =
  | { kind: 'gear'; slot: GearSlot }
  | { kind: 'talent'; slot: number }
  | { kind: 'knack'; note?: KnackSaved }
  | null;

/**
 * A creature, small, to see what it is and get it ready for a task: the card's top (`PageHeader`: portrait, name, the tags in words,
 * the bars), then the parts asked for in `parts`, in the page's order and with the page's own pieces (the Stats table, the Knack, the
 * gear and talent slots and their pickers), then `buttons`. It knows nothing of the task: the screen decides the parts and the buttons.
 * Everything is in the pixel font (`.pix-panel`); the server decides every change. The creature page (`CreaturePage`) is built from
 * the same parts (`chrome="bare"`) and adds its own blocks around them.
 *
 * Where the pickers open is not its business: the screen that places it passes a `frame` (`creature-page/picker-frame`): `SHEET_FRAME`
 * (the default: a bottom sheet over a page) or `stepFrame()` (a canvas drawer: the picker replaces the card as a step with Back, never a
 * sheet over the drawer). The configurator builds the open picker's content from its props and hands it to `frame.place`.
 */
export function CreatureConfigurator({
  creature,
  state,
  gear,
  busy,
  parts,
  actions,
  buttons = [],
  frame = SHEET_FRAME,
  knackWhere = 'raid',
  chrome = 'panel',
  idBase,
  initialOpen = null,
  focusFallback = null,
  headExtra,
  statsExtra = [],
  layout = PAGE_LAYOUT,
  slotShape = SLOT_SHAPE,
  equipBeat = EQUIP_BEAT,
}: {
  creature: Creature;
  state: Pick<
    GameState,
    'loungerId' | 'loungeXp' | 'serverFirsts' | 'creatures' | 'bookSlotBait' | 'balances'
  >;
  /** The gear view; null until it has loaded (the picker then says "Loading..."). */
  gear: GearState | null;
  busy: boolean;
  parts: ConfiguratorParts;
  actions: Pick<
    CardActions,
    'onEquip' | 'onSlotTalent' | 'onKnack' | 'onLearnTalentV2' | 'onSlotTalentV2'
  >;
  buttons?: readonly ConfiguratorButton[];
  /** How the open picker is laid out beside the card (`picker-frame`): a sheet over a page (default) or a step of a canvas drawer. */
  frame?: PickerFrame;
  /**
   * The screen a Knack is saved from (the server counts it, nothing else): `raid` (the default: what this configurator always sent,
   * for the raid, the dungeon and the Cave) or `page` (the creature page).
   */
  knackWhere?: KnackWhere;
  /**
   * What the parts are drawn in: `panel` (default) a card of their own (`.card-item .configurator`), or `bare` the parts alone, as blocks
   * of whatever holds them (the creature page, which draws its own card).
   */
  chrome?: 'panel' | 'bare';
  /** The ids of the name and the section headings are built from this (`-name`, `-knack`, `-gear`, `-talents`). */
  idBase?: string;
  /** A picker that is up at the start (the creature page opens on the item picker its card's icon asked for; the workbench). */
  initialOpen?: PageOpen;
  /** A sheet gives the focus back to the slot that was tapped, or to this when there is none (the page). */
  focusFallback?: HTMLElement | null;
  /** `bare` chrome: under the head, inside its block (the buttons of what is ready). */
  headExtra?: ComponentChildren;
  /** More rows at the end of the Stats table (the page's Expeditions). */
  statsExtra?: readonly DataRow[];
  /** Taste CG02 (`PAGE_LAYOUT`): `B` gives a `bare` page the creature's big picture, one loadout strip and a folded Stats. */
  layout?: PageLayout;
  /** Taste CG03 (`SLOT_SHAPE`): `B` draws the Knack, gear and talents as one tile with an icon. */
  slotShape?: SlotShape;
  /** Taste CG08 (`EQUIP_BEAT`): `B` ends putting a piece on with a short beat. */
  equipBeat?: EquipBeatLook;
}) {
  const [open, setOpen] = useState<PageOpen>(initialOpen);
  // The beat after a piece goes on (taste CG08 B): the piece and the stats from before it went on.
  const [beat, setBeat] = useState<{ gearId: string; before: readonly BeatStat[] } | null>(null);
  // The slot that was tapped gets the focus back when its picker closes.
  const opener = useRef<HTMLElement | null>(null);
  const id = idBase ?? `${cardDomId(creature.id)}-configure`;
  const v2 = creatureV2(creature);
  const ability =
    creature.ability !== null && creature.ability.unlocked
      ? abilityDef(creature.ability.id)
      : undefined;
  const close = (): void => {
    setOpen(null);
  };
  const returnFocusTo = opener.current ?? focusFallback;

  async function equip(gearId: string, creatureId: string | null): Promise<void> {
    const before = beatStats(creature);
    setBeat(null);
    if (await actions.onEquip(gearId, creatureId)) {
      setOpen(null);
      if (equipBeat === 'B' && creatureId !== null) setBeat({ gearId, before });
    }
  }

  // A beat whose piece never reaches the creature (the view did not change) is dropped, so its "before" never goes stale.
  useEffect(() => {
    if (beat === null || creature.gear.some((worn) => worn.id === beat.gearId)) return undefined;
    const timer = setTimeout(() => {
      setBeat(null);
    }, 5000);
    return () => {
      clearTimeout(timer);
    };
  }, [beat, creature]);

  const picker: PickerSlot | null =
    open?.kind === 'gear'
      ? itemPickerSlot({
          onClose: close,
          slot: open.slot,
          creature,
          creatures: state.creatures,
          items: gear === null ? null : gear.items,
          busy,
          onEquip: (item: GearItem) => {
            void equip(item.id, creature.id);
          },
          onTakeOff: (item: GearItem) => {
            void equip(item.id, null);
          },
          returnFocusTo,
        })
      : open?.kind === 'talent' && v2 !== null
        ? talentBookV2Slot({
            onClose: close,
            creature,
            v2,
            slot: open.slot,
            bait: state.balances.bait,
            busy,
            onLearn: (c, talentId) => {
              actions.onLearnTalentV2?.(c, talentId);
            },
            onSlot: (c, talentId, slot) => {
              actions.onSlotTalentV2?.(c, talentId, slot);
              if (slot !== null) setOpen(null);
            },
            returnFocusTo,
          })
        : open?.kind === 'talent'
          ? talentBookSlot({
              onClose: close,
              creature,
              slot: open.slot,
              bookSlotBait: state.bookSlotBait,
              bait: state.balances.bait,
              busy,
              onSlot: (c, talentId, golden, slot) => {
                actions.onSlotTalent(c, talentId, golden, slot);
                setOpen(null);
              },
              returnFocusTo,
            })
          : open?.kind === 'knack' && v2 !== null && actions.onKnack !== undefined
            ? knackSlot({
                onClose: close,
                creature,
                v2,
                busy,
                onPick: (knack) =>
                  actions.onKnack?.(creature, knack, knackWhere) ?? Promise.resolve('failed'),
                returnFocusTo,
                initialNote: open.note ?? null,
              })
            : null;

  const hero = chrome === 'bare' && layout === 'B';
  const knackSaved = v2 === null ? null : savedKnack(v2);
  const canPickKnack =
    v2 !== null &&
    parts.knackLocked !== true &&
    actions.onKnack !== undefined &&
    v2.knownKnacks.length > 0;
  const pickGear =
    parts.gearLocked === true
      ? undefined
      : (slot: GearSlot, button: HTMLButtonElement): void => {
          opener.current = button;
          setOpen({ kind: 'gear', slot });
        };
  const openTalent = (slot: number, button: HTMLButtonElement): void => {
    opener.current = button;
    setOpen({ kind: 'talent', slot });
  };
  const openKnack = (button: HTMLButtonElement): void => {
    opener.current = button;
    setOpen({ kind: 'knack' });
  };
  // The beat shows once the server's view has the piece on the creature (the numbers it changed come from the creature then).
  const beatPiece =
    beat === null ? undefined : creature.gear.find((worn) => worn.id === beat.gearId);
  const statsTable = <DataTable tabular rows={[...statRows(creature), ...statsExtra]} />;

  const blocks = (
    <>
      {chrome === 'bare' ? (
        <div class="cp-block">
          <PageHeader
            creature={creature}
            state={state}
            nameId={`${id}-name`}
            skills={gear?.skills}
            parts={parts}
            hero={hero}
          />
          {headExtra}
        </div>
      ) : (
        <PageHeader
          creature={creature}
          state={state}
          nameId={`${id}-name`}
          skills={gear?.skills}
          parts={parts}
        />
      )}

      {hero && parts.gear === true && (
        <div class="cp-block cp-loadout">
          <CreatureLoadout
            creature={creature}
            slotOpens={gear?.slotOpens ?? fallbackSlotOpens()}
            onGear={(slot, button) => {
              if (pickGear === undefined) scrollAndFocus(document.getElementById(`${id}-gear`));
              else pickGear(slot, button);
            }}
            onTalents={() => {
              scrollAndFocus(document.getElementById(`${id}-talents`));
            }}
            knack={
              parts.knack === true && v2 !== null
                ? {
                    name: knackSaved?.name ?? null,
                    onTap: (button) => {
                      if (canPickKnack) openKnack(button);
                      else scrollAndFocus(document.getElementById(`${id}-knack`));
                    },
                  }
                : undefined
            }
          />
        </div>
      )}

      {parts.stats === true &&
        (hero ? (
          <Accordion title="Stats" headingLevel={3} class="cp-block">
            {statsTable}
          </Accordion>
        ) : (
          <div class="cp-block">
            <h3 class="cp-title">Stats</h3>
            {statsTable}
          </div>
        ))}

      {parts.knack === true && v2 !== null && (
        <div class="cp-block creature-knack">
          <h3 id={`${id}-knack`} class="cp-title">
            Knack
          </h3>
          {slotShape === 'B' ? (
            <KnackTile
              creature={creature}
              v2={v2}
              open={open?.kind === 'knack'}
              canPick={canPickKnack}
              onOpen={openKnack}
            />
          ) : (
            <KnackSection
              creature={creature}
              v2={v2}
              busy={busy}
              openNow={open?.kind === 'knack'}
              onOpen={(button) => {
                opener.current = button;
                setOpen({ kind: 'knack' });
              }}
              onPick={
                parts.knackLocked === true || actions.onKnack === undefined
                  ? undefined
                  : (knack) =>
                      actions.onKnack?.(creature, knack, knackWhere) ?? Promise.resolve('failed')
              }
            />
          )}
        </div>
      )}

      {parts.ability === true && v2 === null && ability !== undefined && (
        <div class="cp-block creature-ability">
          <h3 class="cp-title">Finale ability</h3>
          <p class="prose">
            <GlossaryTag ability={ability.id}>{ability.name}</GlossaryTag>: {ability.description}
          </p>
        </div>
      )}

      {parts.gear === true && (
        <div class="cp-block">
          <h3 id={`${id}-gear`} class="cp-title">
            <GlossaryTag entry="gear" look="text">
              Gear
            </GlossaryTag>
          </h3>
          {slotShape === 'B' ? (
            <GearTiles
              creature={creature}
              worn={creature.gear.map((g) => wornItemOf(g, gear?.items, v2 !== null))}
              slotOpens={gear?.slotOpens}
              openSlot={open?.kind === 'gear' ? open.slot : null}
              onPick={pickGear}
            />
          ) : (
            <GearList
              level={creature.level}
              worn={creature.gear.map((g) => wornItemOf(g, gear?.items, v2 !== null))}
              slotOpens={gear?.slotOpens}
              openSlot={open?.kind === 'gear' ? open.slot : null}
              onPick={pickGear}
            />
          )}
          {beat !== null && beatPiece !== undefined && (
            <EquipBeat
              key={beat.gearId}
              piece={wornItemOf(beatPiece, gear?.items, v2 !== null)}
              changes={beatChanges(beat.before, beatStats(creature))}
              onDone={() => {
                setBeat(null);
              }}
            />
          )}
        </div>
      )}

      {parts.talents === true && (
        <div class="cp-block">
          <h3 id={`${id}-talents`} class="cp-title" tabIndex={-1}>
            <GlossaryTag entry="talent" look="text">
              Talents
            </GlossaryTag>
          </h3>
          {slotShape === 'B' ? (
            <TalentTiles
              creature={creature}
              openSlot={open?.kind === 'talent' ? open.slot : null}
              onOpen={openTalent}
            />
          ) : (
            <TalentSlots
              creature={creature}
              openSlot={open?.kind === 'talent' ? open.slot : null}
              onOpen={openTalent}
            />
          )}
        </div>
      )}

      {buttons.length > 0 && (
        <p class="configurator-buttons">
          {buttons.map((b) => (
            <button
              key={b.label}
              type="button"
              {...(b.danger === true ? { class: 'danger' } : {})}
              disabled={busy}
              onClick={b.onAct}
            >
              {b.withCreature === true && <CreatureIcon creature={creature} />}
              {b.label}
            </button>
          ))}
        </p>
      )}
    </>
  );

  if (chrome === 'bare') return frame.place(blocks, picker);
  return frame.place(
    <section class="card-item configurator pix-panel" aria-labelledby={`${id}-name`}>
      {blocks}
    </section>,
    picker,
  );
}
