import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';

// Loads data every time the screen comes into focus (so lists refresh after going back),
// and again whenever `key` changes (e.g. filters). Responses for an outdated key are ignored.
export function useFetch<T>(load: () => Promise<T>, key = '') {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const loadRef = useRef(load);
  const latestKey = useRef(key);

  useEffect(() => {
    loadRef.current = load;
  });

  const run = useCallback(async (forKey: string) => {
    latestKey.current = forKey;
    setError(null);
    try {
      const result = await loadRef.current();
      if (latestKey.current === forKey) setData(result);
    } catch (e) {
      if (latestKey.current === forKey) setError((e as Error).message);
    } finally {
      if (latestKey.current === forKey) setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      run(key);
    }, [run, key]),
  );

  const reload = useCallback(() => run(latestKey.current), [run]);
  return { data, error, loading, reload, setData };
}
