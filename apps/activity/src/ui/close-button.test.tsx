import { afterEach, describe, expect, it, vi } from 'vitest';
import { byClass, byName, createPage, type Page } from '../test-dom';
import { Alert } from './Alert';
import { CloseButton } from './CloseButton';
import { Drawer } from './Drawer';
import { SidePanel } from './SidePanel';

let page: Page | null = null;
afterEach(() => {
  page?.unmount();
  page = null;
});

function draw(node: preact.ComponentChild): Page {
  page = createPage();
  page.draw(node);
  return page;
}

describe('the close button', () => {
  it('is a named button of the panel size by default and calls back', () => {
    const onClick = vi.fn();
    const p = draw(<CloseButton onClick={onClick} />);
    const button = byName(p.root, 'button', 'Close')[0];
    expect(button?.getAttribute('class')).toBe('close-button close-panel');
    p.click(button as NonNullable<typeof button>);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('takes a size, a label and the place hook, and can be switched off', () => {
    const p = draw(
      <CloseButton size="inline" label="Dismiss" class="alert-close" disabled onClick={vi.fn()} />,
    );
    const button = byName(p.root, 'button', 'Dismiss')[0];
    expect(button?.getAttribute('class')).toBe('close-button close-inline alert-close');
    expect(button?.hasAttribute('disabled')).toBe(true);
  });

  it('is the one close button of the drawer, the side panel and the alert', () => {
    const drawer = draw(
      <Drawer open title="T" onClose={vi.fn()}>
        x
      </Drawer>,
    );
    expect(byClass(drawer.root, 'drawer-close')[0]?.getAttribute('class')).toContain(
      'close-button close-panel',
    );
    drawer.unmount();
    const side = draw(
      <SidePanel title="T" onClose={vi.fn()}>
        x
      </SidePanel>,
    );
    expect(byClass(side.root, 'side-panel-close')[0]?.getAttribute('class')).toContain(
      'close-button close-panel',
    );
    side.unmount();
    const alert = draw(
      <Alert level="info" onDismiss={vi.fn()}>
        x
      </Alert>,
    );
    expect(byClass(alert.root, 'alert-close')[0]?.getAttribute('class')).toContain(
      'close-button close-inline',
    );
  });
});
