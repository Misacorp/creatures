/**
 * The raid canvas's scene, the arena (docs/design/combat/raid-screen.md, sections 1 and 6): the boss on top with its head line and HP bar,
 * the board of seats below, the same scene in every state. The now line is the canvas's caption (`PlaceCanvas`'s `caption`: a `Nameplate`
 * in a polite live region, drawn by `NowText`); up to three plates on its frame open the left drawer; while you can place, the boss's
 * moves sit beside it as small glyphs. While a stage plays, `stage` (the `StageV2` in canvas mode) takes the place of the boss and the
 * board, so the scene keeps its size and place. The scene never scrolls: `useFitScene` sizes the seats (and, last, the boss) to the room.
 *
 * Built from the game's own pieces: `Sprite` and `bossArt`, `SegmentBar`, `RaidBoard`/`SlotButton`, `PanHint`, `Nameplate`, `BossHead`.
 */
import type { ComponentChildren, RefObject } from 'preact';
import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import { caveVars } from '../cave-canvas/cave-art';
import { bossArt } from '../art';
import { combatGlyph, moveGlyphId } from '../combat-glyphs';
import { glyphOrUnknown } from '../glyphs';
import { bossHpWords } from '../raid-progress';
import type { BossMoveV2 } from '../raid-v2-api';
import { Sprite } from '../sprites/Sprite';
import { BossHead } from '../ui/BossHead';
import { Nameplate } from '../ui/Nameplate';
import { PanHint } from '../ui/PanHint';
import { SEAT_CUES, type SeatCues } from '../ui/slot-cue';
import { RaidBoard, type BoardRowModel } from '../ui/RaidBoard';
import { SegmentBar } from '../ui/SegmentBar';
import type { SlotStripProps } from '../ui/SlotButton';
import { stageTicks } from '../BossCardV2';
import {
  BOSS_PX,
  FIGHT_SCALE,
  grownBossScale,
  seatGrow,
  useFitScene,
  useGrow,
  type FightScale,
} from './fit';

/** One plate on the scene's frame: it opens a left drawer. */
export interface ScenePlate {
  id: string;
  label: string;
  open: boolean;
  onOpen: (button: HTMLElement) => void;
}

/** The board as the scene draws it: the rows of seats and the shared strip state (drag, cues, taps). */
export interface SceneBoard extends Omit<SlotStripProps, 'emptyLabel'> {
  rows: readonly BoardRowModel[];
  stripRef: RefObject<HTMLDivElement | null>;
  emptyLabel: string;
}

export interface RaidSceneProps {
  /** `placing`, `playing`, `finale`, `idle`, `resting` (no raid this week) or `over`: the state the scene is in (a hook for its look and for tests). */
  state: string;
  plates: readonly ScenePlate[];
  boss: { id: string; name: string; element: string; armour: number };
  hp: { current: number; max: number } | null;
  /** The boss has fallen: its picture stays, greyed, until the week ends. */
  fallen: boolean;
  onBoss: (button: HTMLElement) => void;
  /** The boss's picture scale (smaller on a phone, so the board has the room); default: the boss's own. */
  bossScale?: number;
  /** The boss's moves as glyphs beside it (while placing); null: none. */
  moves: readonly BossMoveV2[] | null;
  litMove: string | null;
  onMove: (move: BossMoveV2, button: HTMLElement) => void;
  /** The board (null: no party to show, as in a Festival week with nobody in). */
  board: SceneBoard | null;
  /** A stage playing takes the place of the boss and the board; it is given the boss's picture scale, so it is as big as while placing. */
  stage?: ((bossScale: number, grow: number) => ComponentChildren) | undefined;
  /** How big the fight is drawn (`fit.ts`, `FIGHT_SCALE`); default: the switch. */
  fightScale?: FightScale;
  /** How many cues a seat wears (`slot-cue.ts`, `SEAT_CUES`); default: the switch. */
  seatCues?: SeatCues;
  /** The reveal card over the scene (after the finale). */
  reveal?: ComponentChildren;
  /** Hints under the board (a refused drop). */
  hint?: string | null;
}

/** The now line's words: a `Nameplate`, or, when it names something to open, a button around one. Its caller supplies the live region. */
export function NowText({
  now,
  onNow,
}: {
  now: { text: string; tap: unknown };
  onNow: (button: HTMLElement) => void;
}) {
  return now.tap === null ? (
    <Nameplate size="md">{now.text}</Nameplate>
  ) : (
    <button
      type="button"
      class="rc-now-button"
      title={now.text}
      onClick={(event) => {
        onNow(event.currentTarget);
      }}
    >
      <Nameplate size="md" tone="gold">
        {now.text}
      </Nameplate>
    </button>
  );
}

/**
 * The frame of a canvas scene (the raid's, the Cave's): up to three plates that open the left drawer. The now line is not here: it is
 * `PlaceCanvas`'s `caption`, a 44 px button over the scene's top row. `label` names the plates for assistive technology.
 */
export function SceneTop({ label, plates }: { label: string; plates: readonly ScenePlate[] }) {
  return (
    <div class="rc-top">
      <ul class="rc-plates" aria-label={label}>
        {plates.map((plate) => (
          <li key={plate.id}>
            <button
              type="button"
              class="rc-plate tap-32 tap-44"
              aria-expanded={plate.open}
              onClick={(event) => {
                plate.onOpen(event.currentTarget);
              }}
            >
              <Nameplate size="sm" tone={plate.open ? 'gold' : 'bone'}>
                {plate.label}
              </Nameplate>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function RaidScene(p: RaidSceneProps) {
  const art = bossArt(p.boss.id);
  const hp = p.hp === null ? null : bossHpWords(p.hp.current, p.hp.max);
  const sceneRef = useRef<HTMLDivElement>(null);
  const [small, setSmall] = useState(false);
  // The boss's picture: the screen's scale (smaller on a phone), and the smallest whole scale (2) when the seats would not fit otherwise.
  const fightScale = p.fightScale ?? FIGHT_SCALE;
  const seatCues = p.seatCues ?? SEAT_CUES;
  const [grow, setGrow] = useState(0);
  const baseScale = p.bossScale === undefined ? art.scale : Math.min(art.scale, p.bossScale);
  const bigScale = grownBossScale(baseScale, grow);
  const scale = small ? Math.min(2, bigScale) : bigScale;
  const playing = p.stage !== undefined;
  const recheck = useRef<() => void>(() => undefined);
  useFitScene(sceneRef, small, setSmall, Math.max(0, bigScale - 2) * BOSS_PX, playing, grow, () => {
    recheck.current();
  });
  recheck.current = useGrow(
    sceneRef,
    fightScale !== 'A',
    (el) => !el.hasAttribute('data-squeezed'),
    String(playing),
    grow,
    setGrow,
  );
  // C: the Arena's floor is the Cave's floor tile (`raid-canvas.css`, `data-fill='C'`).
  useLayoutEffect(() => {
    const el = sceneRef.current;
    if (el === null || fightScale !== 'C') return;
    for (const [name, value] of Object.entries(caveVars(2))) el.style.setProperty(name, value);
  }, [fightScale]);
  return (
    <div
      class="rc-scene"
      data-state={p.state}
      {...(fightScale === 'A' ? {} : { 'data-fill': fightScale })}
      {...(seatCues === 'A' ? {} : { 'data-cues': seatCues })}
      ref={sceneRef}
    >
      <SceneTop label="Raid overviews" plates={p.plates} />
      {p.stage !== undefined ? (
        <div class="rc-stage">{p.stage(scale, seatGrow(grow))}</div>
      ) : (
        <>
          <div class="rc-boss">
            <div class="rc-boss-row">
              <button
                type="button"
                class={`rc-boss-art${p.fallen ? ' fallen' : ''}`}
                aria-label={`${p.boss.name}${p.fallen ? ', fallen' : ''}. Opens the boss.`}
                onClick={(event) => {
                  p.onBoss(event.currentTarget);
                }}
              >
                <Sprite sprite={art.sprite} scale={scale} bob={!p.fallen} />
              </button>
            </div>
            <BossHead name={p.boss.name} element={p.boss.element} armour={p.boss.armour} />
            {p.moves !== null && p.moves.length > 0 && (
              <ul class="rc-moves" aria-label="Boss moves">
                {p.moves.map((move) => (
                  <li key={move.id}>
                    <button
                      type="button"
                      class={`rc-move${p.litMove === move.id ? ' lit' : ''}`}
                      aria-pressed={p.litMove === move.id}
                      aria-label={`${move.name}, ${move.label}`}
                      onClick={(event) => {
                        p.onMove(move, event.currentTarget);
                      }}
                    >
                      <Sprite
                        sprite={combatGlyph(moveGlyphId(move)) ?? glyphOrUnknown('unknown')}
                        scale={2}
                      />
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {hp !== null && p.hp !== null && (
              <div class="rc-hp">
                <SegmentBar
                  size="boss"
                  current={p.hp.current}
                  max={p.hp.max}
                  ticks={stageTicks()}
                  label={hp.label}
                  text={hp.text}
                />
              </div>
            )}
          </div>
          {p.board !== null && (
            <div class="rc-board">
              <RaidBoard
                v2
                grow={seatGrow(grow)}
                {...(seatCues === 'B' ? { elementIcon: true } : {})}
                rows={p.board.rows}
                stripRef={p.board.stripRef}
                emptyLabel={p.board.emptyLabel}
                disabled={p.board.disabled}
                drag={p.board.drag}
                statuses={p.board.statuses}
                {...(p.board.cues === undefined ? {} : { cues: p.board.cues })}
                onTap={p.board.onTap}
              />
              <PanHint target={p.board.stripRef} id="raid-canvas-board" />
            </div>
          )}
          {p.hint !== undefined && p.hint !== null && (
            <p class="rc-hint muted small" role="status">
              {p.hint}
            </p>
          )}
        </>
      )}
      {p.reveal !== undefined && p.reveal !== null && <div class="rc-reveal">{p.reveal}</div>}
    </div>
  );
}
