/**
 * The one playback path of a v2 stage (`use-stage-playback.ts`): the hook folds the fight and plays it, the three callers (the raid
 * canvas's scene, the Cave's room and the replay page, and the dungeon's room) all go through it, and the stage's creature popover is
 * the shared one (`openCreature`), not a hand-built one.
 */
import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { foldSetupOf, stageModelOf } from '../fight-v2';
import { PopoverHost } from '../PopoverHost';
import { StageV2 } from '../StageV2';
import { FakeElement, byClass, createPage, find, visibleText, type Page } from '../test-dom';
import { replaySample } from '../workbench/fight-v2-sample';
import { REPLAY_PACE } from '../playback-v2';
import { useStagePlayback, type StagePlayback } from './use-stage-playback';

let page: Page | null = null;
beforeEach(() => {
  Reflect.set(FakeElement.prototype, 'scrollTo', () => undefined);
  Reflect.set(globalThis, 'window', {
    innerHeight: 800,
    innerWidth: 400,
    matchMedia: () => ({ matches: true }),
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  });
});
afterEach(() => {
  page?.unmount();
  page = null;
  Reflect.deleteProperty(globalThis, 'window');
  Reflect.deleteProperty(FakeElement.prototype, 'scrollTo');
});

const sample = replaySample({ slot: 1, players: 4, stage: 1, seed: 'fold' });

function Probe({ out }: { out: { current: StagePlayback | null } }) {
  out.current = useStagePlayback({
    fighters: sample.fighters,
    card: sample.card,
    bossHpStart: sample.bossHpStart,
    events: sample.events,
    rounds: sample.boss.rounds,
    speed: 1,
    ...REPLAY_PACE,
    mode: 'replay',
    autoplay: false,
  });
  return null;
}

describe('useStagePlayback', () => {
  it('folds the fight into the same beats as the fold itself and starts at the beginning', () => {
    const out: { current: StagePlayback | null } = { current: null };
    page = createPage();
    page.draw(<Probe out={out} />);
    const expected = stageModelOf(
      foldSetupOf({
        fighters: sample.fighters,
        card: sample.card,
        bossHpStart: sample.bossHpStart,
      }),
      sample.events,
    );
    expect(out.current?.model.beats).toEqual(expected.beats);
    expect(out.current?.playback.total).toBe(expected.beats.length);
    expect(out.current?.playback.beat).toBe(0);
    expect(out.current?.shown).toBe(0);
    expect(out.current?.playback.playing).toBe(false);
  });

  it('counts the events that have landed once a beat is shown', () => {
    const out: { current: StagePlayback | null } = { current: null };
    page = createPage();
    page.draw(<Probe out={out} />);
    out.current?.playback.move(2);
    page.draw(<Probe out={out} />);
    const to = out.current?.model.beats[1]?.to;
    expect(to).toBeGreaterThan(0);
    expect(out.current?.shown).toBe(to);
  });
});

describe('who plays through it', () => {
  const read = (path: string): string => readFileSync(new URL(path, import.meta.url), 'utf8');
  const callers = [
    '../raid-canvas/play.tsx',
    '../cave-canvas/CavePlayback.tsx',
    '../ReplayV2.tsx',
    '../DungeonPlayback.tsx',
  ];

  it.each(callers)('%s plays through useStagePlayback, with no fold of its own', (path) => {
    const source = read(path);
    expect(source).toContain('useStagePlayback(');
    expect(source).not.toContain('usePlaybackV2(');
    expect(source).not.toContain('stageModelOf(');
    expect(source).not.toContain('foldSetupOf(');
  });

  it('the held answer stays in each canvas (hold.ts), not in the shared hook', () => {
    expect(read('./use-stage-playback.ts')).not.toMatch(/hold/i);
  });
});

describe('the stage’s creature popover', () => {
  it('never hand-builds one: it goes through the shared openCreature', () => {
    const source = readFileSync(new URL('../StageV2.tsx', import.meta.url), 'utf8');
    expect(source).toContain('popovers.openCreature(');
    expect(source).not.toContain('openCustom(');
  });

  it('opens the shared creature popover with the fight’s lines (HP, out, Knack)', () => {
    const noLevel = sample.fighters.map((f) => ({ ...f, level: null }));
    const setup = foldSetupOf({
      fighters: noLevel,
      card: sample.card,
      bossHpStart: sample.bossHpStart,
    });
    const model = stageModelOf(setup, sample.events);
    page = createPage();
    page.draw(
      <PopoverHost onOpenHowTo={() => undefined}>
        <StageV2
          boss={sample.boss}
          card={sample.card}
          fighters={noLevel}
          names={sample.names}
          you={sample.you}
          model={model}
          playback={{
            beat: 0,
            total: model.beats.length,
            finished: false,
            playing: false,
            setPlaying: () => undefined,
            move: () => undefined,
            show: null,
            fx: [],
            intro: null,
          }}
          place="Stage 1 / 3"
          hpMax={sample.bossHpMax}
          rounds={sample.boss.rounds}
        />
      </PopoverHost>,
    );
    const tile = byClass(page.root, 'party-slot').find((el) => el.localName === 'button');
    if (tile === undefined) throw new Error('no creature tile');
    page.click(tile);
    const text = visibleText(page.root);
    const first = noLevel[0];
    expect(text).toContain(`${String(first?.maxHp ?? 0)} HP`);
    // A fight does not always keep a level: the popover's label never says "level undefined".
    expect(text).not.toContain('undefined');
    expect(
      find(page.root, (el) => el.getAttribute('aria-label')?.includes('undefined') === true),
    ).toEqual([]);
    // The shared popover's facts table: the owner row.
    expect(text).toContain('Owner');
    expect(text).not.toContain('Level');
    expect(byClass(page.root, 'pop-effect').length).toBeGreaterThan(0);
  });
});
