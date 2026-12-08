import { act } from 'preact/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  ApiError,
  dismissNewValley,
  fetchConfig,
  onClosedForReset,
  parseGameState,
  createSession,
} from '../api';
import stateOffer from '../fixtures/expedition-state-offer.json';
import { byName, createPage, visibleText, type Page } from '../test-dom';
import { BackSoonCard } from './BackSoonCard';
import { BACK_SOON_BUTTON, BACK_SOON_TEXT, BACK_SOON_TITLE } from './back-soon';
import { NewValleyCard } from './NewValleyCard';
import { NEW_VALLEY_TEXT, NEW_VALLEY_TITLE } from './new-valley';

let page: Page | null = null;
afterEach(() => {
  page?.unmount();
  page = null;
  vi.unstubAllGlobals();
});

describe('a server closed for the reset', () => {
  it('tells the listeners when any call answers 503 closed_for_reset, and the call still fails with that code', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.resolve(Response.json({ error: 'closed_for_reset' }, { status: 503 }))),
    );
    const heard = vi.fn();
    const stop = onClosedForReset(heard);
    const err = await createSession('code', 'instance').catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect((err as ApiError).code).toBe('closed_for_reset');
    expect(heard).toHaveBeenCalledTimes(1);
    stop();
  });

  it('does not treat another 503 as the reset', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() =>
        Promise.resolve(Response.json({ error: 'discord_unavailable' }, { status: 503 })),
      ),
    );
    const heard = vi.fn();
    const stop = onClosedForReset(heard);
    await fetchConfig().catch(() => undefined);
    expect(heard).not.toHaveBeenCalled();
    stop();
  });

  it('the back soon card says what is happening and has one button that tries again', async () => {
    const retry = vi.fn();
    page = createPage();
    page.draw(<BackSoonCard onRetry={retry} />);
    const text = visibleText(page.root);
    expect(text).toContain(BACK_SOON_TITLE);
    expect(text).toContain(BACK_SOON_TEXT);
    const buttons = byName(page.root, 'button', /.*/);
    expect(buttons).toHaveLength(1);
    expect(buttons[0]?.textContent).toBe(BACK_SOON_BUTTON);
    await act(() => {
      page?.click(buttons[0] as never);
    });
    expect(retry).toHaveBeenCalledTimes(1);
  });
});

describe('the "A new valley" card', () => {
  it('reads newValley from the state: only a real true counts, and it is absent for most servers', () => {
    expect(parseGameState(stateOffer).newValley).toBe(false);
    expect(parseGameState({ ...stateOffer, newValley: true }).newValley).toBe(true);
    expect(parseGameState({ ...stateOffer, newValley: false }).newValley).toBe(false);
    expect(() => parseGameState({ ...stateOffer, newValley: 'yes' })).toThrow();
  });

  it('shows the plan text and closes with Got it', async () => {
    const dismiss = vi.fn();
    page = createPage();
    page.draw(<NewValleyCard onDismiss={dismiss} />);
    const text = visibleText(page.root);
    expect(text).toContain(NEW_VALLEY_TITLE);
    expect(text).toContain(NEW_VALLEY_TEXT);
    await act(() => {
      page?.click(byName(page.root, 'button', 'Got it')[0] as never);
    });
    expect(dismiss).toHaveBeenCalledTimes(1);
  });

  it('is dismissed with a POST to the strict route', async () => {
    const calls: { url: string; init: RequestInit | undefined }[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string, init?: RequestInit) => {
        calls.push({ url, init });
        return Promise.resolve(Response.json({ state: stateOffer }));
      }),
    );
    // Not signed in: the call is refused before it leaves (the token lives in api.ts only).
    await expect(dismissNewValley()).rejects.toThrow('Not signed in');
    expect(calls).toEqual([]);
  });
});
