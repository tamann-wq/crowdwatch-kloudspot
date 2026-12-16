import { describe, expect, it, vi } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import { useApiQuery } from './useApiQuery';

const deferred = () => {
  let resolve, reject;
  const promise = new Promise((res, rej) => ((resolve = res), (reject = rej)));
  return { promise, resolve, reject };
};

describe('useApiQuery', () => {
  it('hides data from a previous key immediately (no stale cross-site data)', async () => {
    const fetcher = vi.fn((signal, key) => Promise.resolve(key));
    const { result, rerender } = renderHook(({ k }) => useApiQuery(k, (signal) => fetcher(signal, k)), { initialProps: { k: 'site-A' } });
    await waitFor(() => expect(result.current.data).toBe('site-A'));
    rerender({ k: 'site-B' });
    expect(result.current.data).toBeUndefined();
    expect(result.current.isLoading).toBe(true);
    await waitFor(() => expect(result.current.data).toBe('site-B'));
  });

  it('ignores a slow response for a key that is no longer current', async () => {
    const slow = deferred();
    const { result, rerender } = renderHook(({ k }) => useApiQuery(k, () => (k === 'p1' ? slow.promise : Promise.resolve('page-2'))), {
      initialProps: { k: 'p1' },
    });
    rerender({ k: 'p2' });
    await waitFor(() => expect(result.current.data).toBe('page-2'));
    await act(async () => slow.resolve('page-1'));
    expect(result.current.data).toBe('page-2');
  });

  it('keepPreviousData shows the old page as a placeholder while the next loads', async () => {
    const next = deferred();
    const { result, rerender } = renderHook(({ k }) => useApiQuery(k, () => (k === 'p1' ? Promise.resolve('page-1') : next.promise), { keepPreviousData: true }), {
      initialProps: { k: 'p1' },
    });
    await waitFor(() => expect(result.current.data).toBe('page-1'));
    rerender({ k: 'p2' });
    expect(result.current).toMatchObject({ data: 'page-1', isPlaceholder: true, isLoading: false });
    await act(async () => next.resolve('page-2'));
    expect(result.current).toMatchObject({ data: 'page-2', isPlaceholder: false });
  });

  it('a failed background refresh keeps data and flags it stale; success clears it', async () => {
    let mode = 'ok';
    const { result } = renderHook(() => useApiQuery('k', () => (mode === 'ok' ? Promise.resolve('fresh') : Promise.reject(new Error('Network down')))));
    await waitFor(() => expect(result.current.data).toBe('fresh'));
    expect(result.current.isStale).toBe(false);

    mode = 'fail';
    act(() => result.current.refetch());
    await waitFor(() => expect(result.current.isStale).toBe(true));
    expect(result.current.data).toBe('fresh');
    expect(result.current.error.message).toBe('Network down');

    mode = 'ok';
    act(() => result.current.refetch());
    await waitFor(() => expect(result.current.isStale).toBe(false));
    expect(result.current.error).toBeNull();
  });
});
