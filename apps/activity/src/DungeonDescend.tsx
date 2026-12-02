import { useMemo } from 'preact/hooks';
import { groupSupplies } from './claim-view';
import { GlossaryTag } from './Glossary';
import { partCountItems, supplyCounts } from './count-items';
import { FindItems } from './ui/FindItem';
import {
  DESCEND_BUTTON,
  DESCEND_EMPTY_PACK_HELP,
  DESCEND_HOME_BUTTON,
  DESCEND_HOME_LINE,
  DESCEND_KEPT_HEADING,
  DESCEND_RISK_HEADING,
  DESCEND_RISK_LINE,
  DESCEND_UNDER_HEADING,
  descendTitle,
  descendWeighLine,
  packLine,
  undercroftLine,
} from './dungeon-text';
import { packItems } from './dungeon-run';
import type { DungeonAct, DungeonPack, DungeonPending } from './dungeon-types';
import { ActionButton } from './ui/ActionButton';
import { CountBadgeList, type CountItem } from './ui/CountBadge';
import { GameIcon } from './ui/GameIcon';
import { RevealShell } from './ui/RevealShell';

type Descent = Extract<NonNullable<DungeonPending>, { kind: 'descend' }>;

/** What the boss chest banked, as count badges: its supplies and its parts (shards, glimmer). The gear shows as item rows. */
export function bankedCounts(banked: Descent['banked']): CountItem[] {
  return [...supplyCounts(groupSupplies(banked.supplies)), ...partCountItems(banked.parts)];
}

/** True when the chest banked nothing at all. */
export function nothingBanked(banked: Descent['banked']): boolean {
  return banked.gear.length === 0 && bankedCounts(banked).length === 0;
}

/**
 * What the way down shows, as pieces that take what to show and what to do: `DescendBody` (the depth, two columns of badges, Kept and At
 * risk, and what the Undercroft is in one line with a "?" for its rules) and `DescendChoices` (Descend, then Head home, each with one
 * line). `DungeonDescend` is the page's card; the Cave's drawer puts the choices at its foot. Names and numbers are the server's.
 */
export function DescendBody({
  descent,
  pack,
  depth,
}: {
  descent: Descent;
  pack: DungeonPack;
  /** The run's depth (`state.depth`): the Undercroft's foes fight this much deeper (`depthBonus` a level). */
  depth: number;
}) {
  const counts = useMemo(() => bankedCounts(descent.banked), [descent.banked]);
  const items = packItems(pack);
  return (
    <>
      <div class="descend-ledger">
        <section class="descend-part" aria-label={DESCEND_KEPT_HEADING}>
          <h4>{DESCEND_KEPT_HEADING}</h4>
          {nothingBanked(descent.banked) ? (
            <p class="muted">Nothing new.</p>
          ) : (
            <>
              {descent.banked.gear.length > 0 && (
                <div class="loot" role="group" aria-label="Banked by the chest">
                  <FindItems pieces={descent.banked.gear} label="Items" />
                </div>
              )}
              {counts.length > 0 && (
                <CountBadgeList
                  items={counts}
                  label="Supplies and parts banked"
                  class="descend-counts"
                />
              )}
            </>
          )}
        </section>

        <section class="descend-part" aria-label={DESCEND_RISK_HEADING}>
          <h4>
            {DESCEND_RISK_HEADING} <GlossaryTag entry="dungeon-pack" look="help" />
          </h4>
          {items.length === 0 ? (
            <p class="muted">{DESCEND_EMPTY_PACK_HELP}</p>
          ) : (
            <CountBadgeList items={items} label={packLine(pack)} class="run-pack-items" />
          )}
        </section>
      </div>

      <section class="descend-part descend-under" aria-label="The Undercroft below">
        <h4 class="descend-under-heading">
          <GameIcon icon={{ kind: 'glyph', id: 'map-descend' }} scale={2} />
          <span>{DESCEND_UNDER_HEADING}</span>
          <GlossaryTag entry="undercroft" look="help" />
        </h4>
        <p class="descend-line">{undercroftLine(descent, depth)}</p>
        <p class="descend-line">{descendWeighLine(descent)}</p>
      </section>
    </>
  );
}

/** Descend (the gold one), then heading home (plain, last), each with the one line that says what it costs or keeps. */
export function DescendChoices({
  busy,
  onAct,
}: {
  busy: boolean;
  onAct: (act: DungeonAct) => void;
}) {
  return (
    <div class="descend-choices">
      <div class="descend-choice">
        <ActionButton
          label={DESCEND_BUTTON}
          wide
          disabled={busy}
          onClick={() => {
            onAct({ type: 'descend' });
          }}
        />
        <p class="muted small">{DESCEND_RISK_LINE}</p>
      </div>
      <div class="descend-choice">
        <ActionButton
          label={DESCEND_HOME_BUTTON}
          wide
          quiet
          disabled={busy}
          onClick={() => {
            onAct({ type: 'home' });
          }}
        />
        <p class="muted small">{DESCEND_HOME_LINE}</p>
      </div>
    </div>
  );
}

/** The descent card of the page, after the floor boss (or an Undercroft floor boss on a cracked floor) has fallen. */
export function DungeonDescend({
  descent,
  pack,
  depth,
  busy,
  onAct,
}: {
  descent: Descent;
  pack: DungeonPack;
  depth: number;
  busy: boolean;
  onAct: (act: DungeonAct) => void;
}) {
  return (
    <RevealShell
      id="dungeon-descend-heading"
      title={descendTitle(descent)}
      class="dungeon-descend"
      pix
      arrive
      footer={<></>}
    >
      <DescendBody descent={descent} pack={pack} depth={depth} />
      <DescendChoices busy={busy} onAct={onAct} />
    </RevealShell>
  );
}
