import { useCallback, useEffect, useRef, useState } from 'react';
import type { DependencyList } from 'react';
type Resource<T> = { status: 'idle' | 'loading' | 'success' | 'error'; data: T | null; error: unknown; retry: () => void };
export const useAsyncResource = <T,>(load: () => Promise<T>, dependencies: DependencyList = []): Resource<T> => {
  const [attempt, setAttempt] = useState(0);
  const [resource, setResource] = useState<Omit<Resource<T>, 'retry'>>({ status: 'loading', data: null, error: null });
  const generation = useRef(0);
  const retry = useCallback(() => setAttempt((value) => value + 1), []);
  useEffect(() => {
    const current = ++generation.current;
    setResource((value) => ({ status: 'loading', data: value.data, error: null }));
    load().then((data) => { if (generation.current === current) setResource({ status: 'success', data, error: null }); }).catch((error: unknown) => { if (generation.current === current) setResource((value) => ({ status: 'error', data: value.data, error })); });
    return () => { generation.current += 1; };
  }, [attempt, ...dependencies]);
  return { ...resource, retry };
};
