import { useCallback, useEffect, useRef, useState } from "react";
import type { SourceListRequest, SourceListResult } from "../template-editor.types";

interface ListSource<T> {
  list(request: SourceListRequest): SourceListResult<T> | Promise<SourceListResult<T>>;
}

export function useSourceList<T>(source: ListSource<T> | undefined, query: string) {
  const controllerRef = useRef<AbortController | null>(null);
  const [state, setState] = useState<{
    items: readonly T[];
    loading: boolean;
    error: string | null;
    nextCursor?: string;
  }>({ items: [], loading: Boolean(source), error: null });

  const request = useCallback(
    (cursor?: string) => {
      controllerRef.current?.abort();
      const controller = new AbortController();
      controllerRef.current = controller;
      if (!source) {
        setState({ items: [], loading: false, error: null });
        return;
      }
      setState((current) => ({ ...current, loading: true, error: null }));
      void Promise.resolve(
        source.list({ query: query || undefined, cursor, signal: controller.signal }),
      )
        .then((result) => {
          if (!controller.signal.aborted) {
            setState((current) => ({
              items: cursor ? [...current.items, ...result.items] : result.items,
              loading: false,
              error: null,
              nextCursor: result.nextCursor,
            }));
          }
        })
        .catch((cause: unknown) => {
          if (!controller.signal.aborted) {
            setState((current) => ({
              ...current,
              loading: false,
              error: cause instanceof Error ? cause.message : String(cause),
            }));
          }
        });
    },
    [source, query],
  );

  useEffect(() => {
    request();
    return () => controllerRef.current?.abort();
  }, [request]);

  return {
    ...state,
    loadMore: state.nextCursor ? () => request(state.nextCursor) : undefined,
  };
}
