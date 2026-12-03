import { gearBase } from '@creatures/game';
import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import type { Creature } from './api';
import { TAKE_OFF_ID, WEARS_IT_NOTE, equipOptions } from './equip-picker';
import { creatureName } from './game';
import type { GearActions } from './gear-actions';
import type { GearItem } from './gear-types';
import { detailLines, setPiecesWith } from './gear-view';
import { ItemCard } from './ItemCard';
import { Accordion } from './ui/Accordion';
import { DrillHead } from './ui/DrillHead';
import { CreatureList } from './ui/CreatureList';
import { CreatureFigure } from './ui/CreatureFigure';

/**
 * Who wears the item (their sprite and name) with "Change", which opens the "Equip on" creature list to move it to another
 * creature. Drawn only for a worn item; the card's gold action is Equip (or Take off), pinned in its footer.
 */
function WornBy({
  wearer,
  busy,
  onChange,
}: {
  wearer: Creature;
  busy: boolean;
  onChange: () => void;
}) {
  return (
    <div class="equip-on">
      <span class="equip-on-label">Worn by</span>
      <span class="equip-wearer">
        <CreatureFigure creature={wearer} scale={2} />
        <span class="equip-name">{creatureName(wearer)}</span>
      </span>
      <button type="button" class="ghost equip-change tap-44" disabled={busy} onClick={onChange}>
        Change
      </button>
    </div>
  );
}

/**
 * The "Equip on" view: a drill-in of the item drawer, in the place of the item (never a sheet over the drawer).
 * "‹ Back" at the top left (or Escape) returns to the item with nothing changed; a pick asks the server and
 * returns too. The list is the creature picker's (`CreatureList`): Take off first for a worn item, who can wear it
 * first, a short reason on the rest. Left and Right do not flip the item behind it, and a swipe is ignored. Its head is the
 * only head while it shows (the card's own head is left out, `onDrill`).
 */
function EquipView({
  item,
  creatures,
  onPick,
  onBack,
}: {
  item: GearItem;
  creatures: readonly Creature[];
  onPick: (id: string) => void;
  onBack: () => void;
}) {
  return (
    <section
      class="item-detail equip-view dr-stack pix-panel"
      aria-label="Equip on"
      data-no-flip=""
      onKeyDown={(event) => {
        if (event.key === 'Escape') {
          // Back to the item, not out of the drawer.
          event.preventDefault();
          event.stopPropagation();
          onBack();
        } else if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
          event.stopPropagation();
        }
      }}
    >
      {/* The view starts at its top, whatever the item view had been scrolled to. */}
      <DrillHead title="Equip on" backLabel="to the item" scroll onBack={onBack} step />
      <CreatureList
        options={equipOptions(item, creatures)}
        selection={{ mode: 'pick', onPick }}
        placedNote={WEARS_IT_NOTE}
        chips={false}
        reasonSide
        class="flat"
      />
    </section>
  );
}

/**
 * One item of the bag: its card (image with its level, name, rarity, base stats, modifiers with their tiers), who wears it (with
 * "Change") and where it came from and who made it one tap away under "Details". Its actions are the card's footer
 * (`frame` places them: a step's pinned footer): the gold Equip (a worn item: Take off), which opens the "Equip on" creature
 * list as a view of this same drawer and equips right away, then, last, the red "Dismantle" (the destructive action comes last, and
 * gold is only for safe ones). Dismantle runs the same flow as dismantling from the bag for this one item, in the same frame (a
 * warning first when the item is worn, then who, then the confirmation); the card only has the button: the flow is the bag's own
 * `DismantleDrawer`, which the screen puts in this drawer's place (`onDismantle`). The font is set once on the section
 * (`.pix-panel`); only the Details text is body text.
 */
export function ItemDetail({
  item,
  creatures,
  busy,
  actions,
  focusName = true,
  initialPicking = false,
  onDrill,
  onDismantle,
  focusDismantle = false,
  frame = inlineFrame,
}: {
  item: GearItem;
  creatures: readonly Creature[];
  busy: boolean;
  actions: GearActions;
  /** Move the focus to the item's name when it is shown (not after a flip, which keeps the arrows' focus). */
  focusName?: boolean;
  /** The workbench shows the creature list ("Equip on") open. */
  initialPicking?: boolean;
  /** Told when the creature list opens and closes: the drawer turns its flipping off while it is shown. */
  onDrill?: (open: boolean) => void;
  /** Shows the red Dismantle button, and what it does (the screen opens the dismantle flow for this item). Absent: no button. */
  onDismantle?: () => void;
  /** Move the focus to the Dismantle button when shown (back from the flow). */
  focusDismantle?: boolean;
  /**
   * Where the card and its actions go: the step or drawer that holds them. `body` is the card (or the "Equip on" view), `footer`
   * the actions (absent while the creature list shows). The default draws the actions under the card.
   */
  frame?: (body: ComponentChildren, footer: ComponentChildren | null) => ComponentChildren;
}) {
  const [picking, setPicking] = useState(initialPicking);
  const heading = useRef<HTMLHeadingElement>(null);
  const equipButton = useRef<HTMLButtonElement | null>(null);
  const dismantleButton = useRef<HTMLButtonElement | null>(null);
  const shown = useRef(false);
  // Choosing another item starts clean and moves focus to its name.
  useEffect(() => {
    const again = shown.current;
    if (again) setPicking(false);
    shown.current = true;
    if (focusDismantle && !again) dismantleButton.current?.focus({ preventScroll: true });
    else if (focusName) heading.current?.focus({ preventScroll: true });
  }, [item.id]);
  // The drawer is told while a drill-in is shown (and when this goes away), and the button that opened it gets
  // the focus back.
  const was = useRef(false);
  useEffect(() => {
    onDrill?.(picking);
    if (!picking && was.current) equipButton.current?.focus();
    was.current = picking;
  }, [picking]);
  useEffect(
    () => () => {
      onDrill?.(false);
    },
    [],
  );

  const base = gearBase(item.baseId);
  const wearer = creatures.find((c) => c.id === item.equippedOn);

  if (picking) {
    return frame(
      <EquipView
        item={item}
        creatures={creatures}
        onBack={() => {
          setPicking(false);
        }}
        onPick={(id) => {
          setPicking(false);
          // The creature that wears it already: nothing to ask the server.
          if (id === item.equippedOn) return;
          void actions.equip(item.id, id === TAKE_OFF_ID ? null : id);
        }}
      />,
      null,
    );
  }

  // Taking a worn item off is frozen while its wearer is away or on a job: the picker's own reason, said above the buttons.
  const takeOffBlock =
    wearer === undefined
      ? null
      : (equipOptions(item, creatures).find((o) => o.id === TAKE_OFF_ID)?.disabled ?? null);

  const body = (
    <section class="item-detail dr-stack pix-panel" aria-labelledby={`item-${item.id}-name`}>
      <ItemCard
        item={item}
        heading
        nameId={`item-${item.id}-name`}
        nameRef={heading}
        spriteScale={6}
        wornInSet={wearer === undefined ? 0 : setPiecesWith(item, wearer.gear)}
      />
      {wearer !== undefined && (
        <WornBy
          wearer={wearer}
          busy={busy}
          onChange={() => {
            setPicking(true);
          }}
        />
      )}

      <Accordion title="Details" variant="compact" class="item-details prose">
        {base !== undefined && <p class="muted flavor">{base.flavor}</p>}
        <ul class="detail-list">
          {detailLines(item).map((line) => (
            <li key={line} class="muted">
              {line}
            </li>
          ))}
        </ul>
      </Accordion>
    </section>
  );
  const footer = (
    <div class="item-actions item-foot">
      {takeOffBlock !== null && <p class="item-actions-note muted">{takeOffBlock}</p>}
      <div class="item-foot-row">
        {wearer === undefined ? (
          <button
            ref={equipButton}
            type="button"
            class="primary item-equip"
            disabled={busy}
            onClick={() => {
              setPicking(true);
            }}
          >
            Equip
          </button>
        ) : (
          <button
            ref={equipButton}
            type="button"
            class="primary item-equip"
            disabled={busy || takeOffBlock !== null}
            onClick={() => {
              void actions.equip(item.id, null);
            }}
          >
            Take off
          </button>
        )}
        {onDismantle !== undefined && (
          <button
            ref={dismantleButton}
            type="button"
            class="danger item-dismantle"
            disabled={busy}
            onClick={onDismantle}
          >
            Dismantle
          </button>
        )}
      </div>
    </div>
  );
  return frame(body, footer);
}

/** The default frame: the card, then its actions under it. */
function inlineFrame(body: ComponentChildren, footer: ComponentChildren | null): ComponentChildren {
  return (
    <>
      {body}
      {footer}
    </>
  );
}
