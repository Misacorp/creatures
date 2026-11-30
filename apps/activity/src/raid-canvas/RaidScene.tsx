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
import { useRef, useState } from 'preact/hooks';
import { bossArt } from '../art';
import { combatGlyph, moveGlyphId } from '../combat-glyphs';
import { glyphOrUnknown } from '../glyphs';
import { bossHpWords } from '../raid-progress';
import type { BossMoveV2 } from '../raid-v2-api';
import { Sprite } from '../sprites/Sprite';
import { BossHead } from '../ui/BossHead';
import { Nameplate } from '../ui/Nameplate';
import { PanHint } from '../ui/PanHint';
import { RaidBoard, type BoardRowModel } from '../ui/RaidBoard';
import { SegmentBar } from '../ui/SegmentBar';
import type { SlotStripProps } from '../ui/SlotButton';
import { stageTicks } from '../BossCardV2';
import { BOSS_PX, useFitScene } from './fit';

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
  /** `placing`, `playing`, `finale`, `idle` or `over`: the state the scene is in (a hook for its look and for tests). */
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
  /** A stage playing takes the place of the boss and the board. */
  stage?: ComponentChildren;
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
 * The frame of a canvas scene (the raid's, the Cave's): up to three plates that open the left drawer. With `now` the now line sits under
 * them as a caption on the scene, a polite live region (a tap on it opens what it names), the Cave's way; the raid leaves `now` out and
 * gives its line to `PlaceCanvas`'s `caption`. `label` names the plates for assistive technology.
 */
export function SceneTop({
  label,
  plates,
  now,
  onNow,
}: {
  label: string;
  plates: readonly ScenePlate[];
  now?: { id: string; text: string; tap: unknown };
  onNow?: (button: HTMLElement) => void;
}) {
  return (
    <div class="rc-top">
      <ul class="rc-plates" aria-label={label}>
        {plates.map((plate) => (
          <li key={plate.id}>
            <button
              type="button"
              class="rc-plate"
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
      {now !== undefined && onNow !== undefined && (
        <div class="rc-now" role="status" aria-live="polite" data-now={now.id}>
          <NowText now={now} onNow={onNow} />
        </div>
      )}
    </div>
  );
}

export function RaidScene(p: RaidSceneProps) {
  const art = bossArt(p.boss.id);
  const hp = p.hp === null ? null : bossHpWords(p.hp.current, p.hp.max);
  const sceneRef = useRef<HTMLDivElement>(null);
  const [small, setSmall] = useState(false);
  // The boss's picture: the screen's scale (smaller on a phone), and the smallest whole scale (2) when the seats would not fit otherwise.
  const bigScale = p.bossScale === undefined ? art.scale : Math.min(art.scale, p.bossScale);
  const scale = small ? Math.min(2, bigScale) : bigScale;
  // A stage draws its own boss (`StageV2`'s `bossScale`, not given yet), so the boss gives way only on the placing scene.
  const playing = p.stage !== undefined && p.stage !== null;
  useFitScene(sceneRef, small, setSmall, playing ? 0 : Math.max(0, bigScale - 2) * BOSS_PX);
  return (
    <div class="rc-scene" data-state={p.state} ref={sceneRef}>
      <SceneTop label="Raid overviews" plates={p.plates} />
      {p.stage !== undefined && p.stage !== null ? (
        <div class="rc-stage">{p.stage}</div>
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
