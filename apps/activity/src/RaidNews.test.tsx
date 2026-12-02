import { act } from 'preact/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { RaidNews } from './RaidNews';
import { createPage, visibleText, type Page } from './test-dom';
import type { RaidChannelState } from './raid-channel';

const state = vi.hoisted(() => ({ value: null as unknown as RaidChannelState }));

vi.mock('./raid-channel', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./raid-channel')>()),
  fetchRaidChannel: () => Promise.resolve(state.value),
}));

let page: Page | null = null;
afterEach(() => {
  page?.unmount();
  page = null;
});

async function drawWith(value: RaidChannelState): Promise<string> {
  state.value = value;
  page = createPage();
  page.draw(<RaidNews />);
  await act(async () => {
    await Promise.resolve();
  });
  return visibleText(page.root);
}

describe('the raid news box in the Weekend drawer', () => {
  it('shows nothing to a player who may not manage the server', async () => {
    const text = await drawWith({ pinned: true, here: true, canManage: false });
    expect(text).toBe('');
  });

  it('shows the channel and Stop pinning to a player who may', async () => {
    const text = await drawWith({ pinned: true, here: true, canManage: true });
    expect(text).toContain('Raid news posts here');
    expect(text).toContain('Stop pinning');
  });
});
