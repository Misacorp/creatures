import { useState } from 'preact/hooks';
import { afterEach, describe, expect, it } from 'vitest';
import { byClass, byName, createPage, type Page } from '../test-dom';
import { FoldedTray } from './Tray';

let page: Page | null = null;
afterEach(() => {
  page?.unmount();
  page = null;
});

/** The tray's handle with a stand-in for the tray inside it, and the open state it reports. */
function Harness({ log }: { log: boolean[] }) {
  const [open, setOpen] = useState(false);
  return (
    <FoldedTray
      label="Your creatures"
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

function draw(log: boolean[] = []) {
  const p = createPage();
  page = p;
  p.draw(<Harness log={log} />);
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
