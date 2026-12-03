import { useState } from 'preact/hooks';
import { afterEach, describe, expect, it } from 'vitest';
import { byClass, byName, createPage, type Page } from '../test-dom';
import { useTrayOpen } from '../cave-canvas/tray-fold';
import { FoldedTray } from './Tray';

let page: Page | null = null;
afterEach(() => {
  page?.unmount();
  page = null;
});

/** The tray's handle with a stand-in for the tray inside it, and the open state it reports. */
function Harness({ log, live }: { log: boolean[]; live?: string | undefined }) {
  const [open, setOpen] = useState(false);
  return (
    <FoldedTray
      label="Your creatures"
      live={live}
      open={open}
      onToggle={(next) => {
        log.push(next);
        setOpen(next);
      }}
    >
      <p class="inside">a tray</p>
    </FoldedTray>
  );
}

function draw(log: boolean[] = [], live?: string) {
  const p = createPage();
  page = p;
  p.draw(<Harness log={log} live={live} />);
  const handle = () => byClass(p.root, 'vy-tray-handle')[0];
  const over = () => byClass(p.root, 'vy-tray-over')[0];
  return { p, handle, over, log };
}

describe('FoldedTray', () => {
  it('starts folded: the handle is there, the tray inside it is mounted but hidden', () => {
    const { handle, over } = draw();
    expect(handle()?.getAttribute('aria-expanded')).toBe('false');
    expect(handle()?.getAttribute('aria-label')).toMatch(/^Your creatures\. Opens them\./);
    expect(over()?.hasAttribute('hidden')).toBe(true);
    expect(byClass(page?.root as never, 'inside')).toHaveLength(1);
  });

  it('a tap on the handle opens the tray, a second one folds it away', () => {
    const { p, handle, over, log } = draw();
    p.click(handle() as never);
    expect(log).toEqual([true]);
    expect(over()?.hasAttribute('hidden')).toBe(false);
    expect(handle()?.getAttribute('aria-expanded')).toBe('true');
    p.click(handle() as never);
    expect(log).toEqual([true, false]);
    expect(over()?.hasAttribute('hidden')).toBe(true);
  });

  it('a drag started on the handle and pulled up opens the tray, and the click that ends it does not close it again', () => {
    const { p, handle, over, log } = draw();
    p.pointer(handle() as never, 'pointerdown', { x: 100, y: 600 });
    p.pointer(handle() as never, 'pointermove', { x: 100, y: 590 });
    expect(log).toEqual([true]);
    expect(over()?.hasAttribute('hidden')).toBe(false);
    p.pointer(handle() as never, 'pointerup', { x: 100, y: 590 });
    p.click(handle() as never);
    expect(log).toEqual([true]);
    expect(over()?.hasAttribute('hidden')).toBe(false);
  });

  it('a small wobble or a pull down does not open it', () => {
    const { p, handle, log } = draw();
    p.pointer(handle() as never, 'pointerdown', { x: 100, y: 600 });
    p.pointer(handle() as never, 'pointermove', { x: 100, y: 597 });
    p.pointer(handle() as never, 'pointermove', { x: 100, y: 640 });
    expect(log).toEqual([]);
    expect(byName(p.root, 'button', /Your creatures/)).toHaveLength(1);
  });
});

describe('FoldedTray: Escape and the announcement', () => {
  it('Escape folds an open tray away', () => {
    const { p, handle, over, log } = draw();
    p.click(handle() as never);
    expect(over()?.hasAttribute('hidden')).toBe(false);
    p.key(handle() as never, 'Escape');
    expect(log).toEqual([true, false]);
    expect(over()?.hasAttribute('hidden')).toBe(true);
  });

  it('Escape does nothing while it is folded', () => {
    const { p, handle, log } = draw();
    p.key(handle() as never, 'Escape');
    expect(log).toEqual([]);
  });

  it('the announcement is a live region outside the hidden tray, so it is heard while folded', () => {
    const { over } = draw([], 'Added Ember to the team.');
    const live = page?.root ? byClass(page.root, 'visually-hidden')[0] : undefined;
    expect(live?.getAttribute('role')).toBe('status');
    expect(live?.getAttribute('aria-live')).toBe('polite');
    expect(over()?.hasAttribute('hidden')).toBe(true);
    // Not inside the hidden wrapper (display none would silence it).
    expect(over()?.contains(live ?? null)).toBe(false);
    expect(live?.closest('[hidden]')).toBeNull();
  });
});

describe('useTrayOpen: the tray folds again by itself', () => {
  function Probe({
    drawer,
    out,
  }: {
    drawer: boolean;
    out: { current: ReturnType<typeof useTrayOpen> | null };
  }) {
    out.current = useTrayOpen(drawer);
    return <p class="state">{out.current.open ? 'open' : 'folded'}</p>;
  }
  const state = (p: Page) => byClass(p.root, 'state')[0]?.textContent;

  it('after a drop onto the mouth (close) and when a drawer opens', () => {
    const out: { current: ReturnType<typeof useTrayOpen> | null } = { current: null };
    const p = createPage();
    page = p;
    p.draw(<Probe drawer={false} out={out} />);
    expect(state(p)).toBe('folded');
    p.update(() => out.current?.setOpen(true));
    expect(state(p)).toBe('open');
    p.update(() => out.current?.close());
    expect(state(p)).toBe('folded');
    p.update(() => out.current?.setOpen(true));
    expect(state(p)).toBe('open');
    p.draw(<Probe drawer={true} out={out} />);
    expect(state(p)).toBe('folded');
  });
});
