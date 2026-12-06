import type { CreatureGames } from './games-types';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { Creature, GameState } from './api';
import { cardDomId, type PageFocus } from './creature-card-view';
import {
  ELEMENT_OPTIONS,
  FINDER_MIN_CREATURES,
  NO_FILTERS,
  ROLE_OPTIONS,
  applyFilters,
  browserFilterStorage,
  loadFilters,
  matchesFilters,
  saveFilters,
  type Filters,
} from './creature-find';
import { needyIds } from './creature-needs';
import { CreatureCard } from './CreatureCard';
import { CreatureFinder } from './CreatureFinder';
import { CreaturePage, type CardActions } from './CreaturePage';
import { EvolveDrawer } from './EvolveDrawer';
import type { CatchChoiceActions } from './find-view';
import { PENDING_CATCHES_ID, PendingCatches } from './PendingCatches';
import type { GearState } from './gear-types';
import { creatureName } from './game';
import { pageScrollY, scrollAndFocus, scrollPageTo, scrollToSoon } from './scroll-to';
import { flipOver, type FlipProps, type FlipStep } from './ui/flip-logic';
import { FlipLive } from './ui/Flipper';

interface Props extends CardActions {
  state: GameState;
  /** The gear view; null until it has loaded. */
  gear: GearState | null;
  busy: boolean;
  /** Answers the waiting duplicates. */
  catchActions: CatchChoiceActions;
  /** Who is looking (the element and role chips are remembered per viewer); without it nothing is kept. */
  viewerId?: string;
  /** Loads a creature's Valley Games medals and records for its page; absent: the page has no Games block. */
  loadGames?: (creatureId: string) => Promise<CreatureGames>;
  /** Start with the "Needs you" filter on (the Home notice for creatures that need you opened this view). */
  initialNeeds?: boolean;
  /** A creature whose page should open now (the popover's "View"); `onOpenHandled` says it did, once. */
  openRequest?: string | null;
  onOpenHandled?: (() => void) | undefined;
  /**
   * The waiting catches are answered somewhere else (the Paddock's gate): the list draws none of them, and a creature page's
   * "Answer a waiting catch" calls this instead of scrolling to them.
   */
  catchesElsewhere?: () => void;
  /**
   * A creature's page opens somewhere else (the Paddock's right drawer, the list staying in the left): a tap on a card calls this, no
   * page is drawn here, and the cards' one action is quiet (the page holds the gold Evolve).
   */
  openElsewhere?: (creatureId: string, focus: PageFocus, evolve?: boolean) => void;
}

/** How long a card the finder chose stays marked. */
const FOUND_MS = 4000;

/** The creature whose page is open and where it should land. */
interface OpenPage {
  id: string;
  focus: PageFocus;
  /** The way a flip came (1: from the next one, -1: from the previous one); null when the page was opened from the list. */
  enter: FlipStep | null;
  /** After a flip with an arrow button, that button gets the focus back on the new page. */
  focusButton: FlipStep | null;
}

/**
 * The Creatures tab: the waiting catches (when there are any), find and filter (from four creatures
 * up) and one small card per creature. Choosing a suggestion shows that card (clearing the chips if
 * they hid it), scrolls to it, moves focus to it and marks it for a few seconds.
 *
 * Tapping a card opens that creature's page in the list's place. The navigation is app state only (no
 * history entry, so the browser's or Discord's back gesture never leaves the Activity). The list stays
 * drawn but hidden while a page is open, so the search text, the chips and the card state are still there
 * on return; going back also restores the scroll position and focuses the card that was opened.
 */
export function Collection({
  state,
  gear,
  busy,
  catchActions,
  viewerId,
  loadGames,
  initialNeeds = false,
  openRequest = null,
  onOpenHandled,
  catchesElsewhere,
  openElsewhere,
  ...actions
}: Props) {
  const [filters, setFilters] = useState<Filters>(() => {
    const kept =
      viewerId === undefined
        ? NO_FILTERS
        : loadFilters(
            browserFilterStorage(),
            viewerId,
            ELEMENT_OPTIONS.map((e) => e.id),
            ROLE_OPTIONS.map((r) => r.id),
          );
    // "Needs you" is never kept between visits, but a notice that points at creatures turns it on.
    return initialNeeds ? { ...kept, needs: true } : kept;
  });
  // The creature the finder chose, and a counter so choosing the same one twice scrolls twice.
  const [found, setFound] = useState<{ id: string; n: number } | null>(null);
  const [page, setPage] = useState<OpenPage | null>(null);
  // The creature whose evolve screen is up (every evolve opens it; a line with two forms asks which).
  const [evolvingId, setEvolvingId] = useState<string | null>(null);
  // How far the list was scrolled when the page opened, and the card to give the focus back to.
  const listScroll = useRef(0);
  const returnTo = useRef<string | null>(null);
  // The creature whose page was open last: its card is marked on the list until another page opens.
  const [lastViewed, setLastViewed] = useState<string | null>(null);
  const wasOpen = useRef(false);
  // "View" from a scene opened the page: scroll down to it (the scene's band stays above it) once it is drawn.
  const scrollToPage = useRef(false);
  // The page was flipped to other creatures: the list then scrolls to the one the page ended on.
  const flipped = useRef(false);
  // A creature that is gone (released, say) cannot have a page: show the list.
  const opened =
    page === null ? undefined : state.creatures.find((creature) => creature.id === page.id);
  const pageOpen = page !== null && opened !== undefined;
  const evolving =
    evolvingId === null
      ? undefined
      : state.creatures.find((creature) => creature.id === evolvingId);

  useLayoutEffect(() => {
    if (pageOpen && page !== null) {
      wasOpen.current = true;
      if (scrollToPage.current) {
        scrollToPage.current = false;
        scrollToSoon(`${cardDomId(page.id)}-page`);
      }
      return;
    }
    if (!wasOpen.current) return;
    wasOpen.current = false;
    const id = returnTo.current;
    setLastViewed(id);
    const card = id === null ? null : document.getElementById(cardDomId(id));
    if (flipped.current && card !== null) {
      // The page moved on to other creatures: show the card it ended on, not where the list was.
      flipped.current = false;
      scrollAndFocus(card, 'auto');
      return;
    }
    flipped.current = false;
    scrollPageTo(listScroll.current);
    // The list may have moved meanwhile (a card above it changed size): make sure the card is in view.
    if (typeof card?.scrollIntoView === 'function') card.scrollIntoView({ block: 'nearest' });
    card?.focus({ preventScroll: true });
  }, [pageOpen]);

  // The popover's "View": open that creature's page (a creature that is gone is ignored).
  useEffect(() => {
    if (openRequest === null) return;
    const creature = state.creatures.find((c) => c.id === openRequest);
    if (creature !== undefined) {
      listScroll.current = 0;
      returnTo.current = creature.id;
      flipped.current = false;
      scrollToPage.current = true;
      setPage({ id: creature.id, focus: null, enter: null, focusButton: null });
    }
    onOpenHandled?.();
  }, [openRequest]);

  useEffect(() => {
    if (found === null) return undefined;
    scrollAndFocus(document.getElementById(cardDomId(found.id)));
    const timer = setTimeout(() => {
      setFound(null);
    }, FOUND_MS);
    return () => {
      clearTimeout(timer);
    };
  }, [found]);

  if (state.creatures.length === 0) return <p class="muted">No creatures yet.</p>;

  function open(creature: Creature, focus: PageFocus): void {
    if (openElsewhere !== undefined) {
      openElsewhere(creature.id, focus);
      return;
    }
    listScroll.current = pageScrollY();
    returnTo.current = creature.id;
    flipped.current = false;
    setPage({ id: creature.id, focus, enter: null, focusButton: null });
  }

  function back(): void {
    setPage(null);
  }

  // Every evolve opens the evolve screen: a line with two forms asks which, a line with one shows it.
  const cardActions: CardActions = {
    ...actions,
    onEvolve: (creature) => {
      // Elsewhere the page is the way to Evolve (its gold button), so the card's quiet one opens the page on its evolve step.
      if (openElsewhere !== undefined) openElsewhere(creature.id, null, true);
      else setEvolvingId(creature.id);
    },
  };

  const needy = needyIds(state.creatures, state);
  // A short roster has no finder, so no chip (kept from an earlier visit) may hide a card.
  const showFinder = state.creatures.length >= FINDER_MIN_CREATURES;
  const shown = showFinder ? applyFilters(state.creatures, filters, needy) : state.creatures;

  // The page flips through the creatures in the order of the list it came from (the chips and search
  // as they are now); a creature those hide, which can happen when the game changes under an open page,
  // flips through the whole roster instead.
  const order =
    opened !== undefined && shown.some((c) => c.id === opened.id) ? shown : state.creatures;
  const at = opened === undefined ? -1 : order.findIndex((c) => c.id === opened.id);
  const pageFlip: FlipProps | undefined =
    page === null
      ? undefined
      : flipOver({
          list: order,
          at,
          noun: 'creature',
          nameOf: creatureName,
          extra: { enter: page.enter, focusButton: page.focusButton },
          pick: (target, step, via) => {
            returnTo.current = target.id;
            flipped.current = true;
            setPage({
              id: target.id,
              focus: null,
              enter: step,
              focusButton: via === 'button' ? step : null,
            });
          },
        });

  function changeFilters(next: Filters): void {
    setFilters(next);
    setFound(null);
    if (viewerId !== undefined) saveFilters(browserFilterStorage(), viewerId, next);
  }

  function pick(creature: Creature): void {
    // A creature the chips hide is shown by clearing them: the finder never leads nowhere.
    if (!matchesFilters(creature, filters, needy)) changeFilters(NO_FILTERS);
    setFound((current) => ({ id: creature.id, n: (current?.n ?? 0) + 1 }));
  }

  return (
    <>
      {page !== null && opened !== undefined && (
        <CreaturePage
          key={opened.id}
          creature={opened}
          state={state}
          gear={gear}
          busy={busy}
          actions={cardActions}
          focus={page.focus}
          flip={pageFlip}
          onBack={back}
          loadGames={loadGames}
          onAnswerCatch={() => {
            if (catchesElsewhere !== undefined) {
              catchesElsewhere();
              return;
            }
            back();
            // The list is drawn again by the time this runs; the catches are at its top.
            setTimeout(() => {
              scrollAndFocus(document.getElementById(PENDING_CATCHES_ID));
            }, 0);
          }}
        />
      )}
      {pageFlip !== undefined && <FlipLive flip={pageFlip} />}
      {evolving !== undefined && (
        <EvolveDrawer
          open
          creature={evolving}
          busy={busy}
          onClose={() => {
            setEvolvingId(null);
          }}
          onEvolve={(creature, species) => {
            setEvolvingId(null);
            actions.onEvolve(creature, species);
          }}
        />
      )}
      <div hidden={pageOpen}>
        {catchesElsewhere === undefined && (
          <PendingCatches
            cards={state.pending}
            creatures={state.creatures}
            busy={busy}
            actions={catchActions}
          />
        )}
        {showFinder && (
          <CreatureFinder
            creatures={state.creatures}
            needyCount={needy.size}
            filters={filters}
            shown={shown.length}
            onFilters={changeFilters}
            onPick={pick}
          />
        )}
        <ul class="cards creature-cards">
          {shown.map((creature) => (
            <CreatureCard
              key={creature.id}
              creature={creature}
              state={state}
              gear={gear}
              busy={busy}
              found={found?.id === creature.id}
              current={lastViewed === creature.id}
              actions={cardActions}
              quiet={openElsewhere !== undefined}
              onAnswerCatch={() => {
                if (catchesElsewhere !== undefined) catchesElsewhere();
                else scrollAndFocus(document.getElementById(PENDING_CATCHES_ID));
              }}
              onOpen={(focus) => {
                open(creature, focus);
              }}
            />
          ))}
        </ul>
      </div>
    </>
  );
}
