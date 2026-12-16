import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';

export function useApiQuery(key, fetcher, { refetchInterval, keepPreviousData = false } = {}) {
  const fetcherRef = useRef(fetcher);
  useLayoutEffect(() => {
    fetcherRef.current = fetcher;
  });

  const [result, setResult] = useState({ key: null, data: undefined, error: null, updatedAt: null });
  const [tick, setTick] = useState(0);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    if (!key) return undefined;
    const controller = new AbortController();
    fetcherRef.current(controller.signal).then(
      (data) => {
        if (controller.signal.aborted) return;
        setResult({ key, data, error: null, updatedAt: Date.now() });
        setRefreshing(false);
      },
      (error) => {
        if (controller.signal.aborted || error?.isCanceled) return;
        setResult((prev) => ({ key, data: prev.key === key ? prev.data : undefined, error, updatedAt: prev.updatedAt }));
        setRefreshing(false);
      },
    );
    return () => controller.abort();
  }, [key, tick]);

  useEffect(() => {
    if (!key || !refetchInterval) return undefined;
    const id = setInterval(() => {
      if (document.visibilityState === 'visible') setTick((t) => t + 1);
    }, refetchInterval);
    return () => clearInterval(id);
  }, [key, refetchInterval]);

  const refetch = useCallback(() => {
    setRefreshing(true);
    setTick((t) => t + 1);
  }, []);

  const isCurrent = Boolean(key) && result.key === key;
  const placeholder = !isCurrent && keepPreviousData && result.data !== undefined;
  return {
    data: isCurrent || placeholder ? result.data : undefined,
    isPlaceholder: placeholder,
    error: isCurrent ? result.error : null,
    isLoading: Boolean(key) && !placeholder && (!isCurrent || (result.data === undefined && !result.error)),
    isRefreshing: isCurrent && refreshing,
    
    isStale: isCurrent && Boolean(result.error) && result.data !== undefined,
    updatedAt: isCurrent ? result.updatedAt : null,
    refetch,
  };
}
