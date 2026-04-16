"use client";

import { DependencyList, useCallback, useEffect, useRef, useState } from "react";

export type ResourceStatus = "loading" | "ready" | "error";

export function useMergedResource<T>(loader: () => Promise<T>, fallback: T, dependencies: DependencyList = []) {
  const [data, setData] = useState<T>(fallback);
  const [status, setStatus] = useState<ResourceStatus>("loading");
  const [error, setError] = useState<string | null>(null);
  const [source, setSource] = useState<"api" | "fallback">("fallback");
  const mountedRef = useRef(true);
  const loaderRef = useRef(loader);
  const fallbackRef = useRef(fallback);

  useEffect(() => {
    loaderRef.current = loader;
  }, [loader]);

  useEffect(() => {
    fallbackRef.current = fallback;
  }, [fallback]);

  const refresh = useCallback(async () => {
    setStatus("loading");
    setError(null);

    try {
      const next = await loaderRef.current();

      if (!mountedRef.current) {
        return;
      }

      setData(next);
      setSource("api");
      setStatus("ready");
    } catch (nextError) {
      if (!mountedRef.current) {
        return;
      }

      setData(fallbackRef.current);
      setSource("fallback");
      setError(nextError instanceof Error ? nextError.message : "Failed to load data");
      setStatus("error");
    }
  }, dependencies);

  useEffect(() => {
    mountedRef.current = true;
    void refresh();

    return () => {
      mountedRef.current = false;
    };
  }, [refresh]);

  return {
    data,
    error,
    refresh,
    source,
    status
  };
}
