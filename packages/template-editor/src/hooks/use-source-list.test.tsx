import { renderHook, waitFor } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { useSourceList } from "./use-source-list";

it("cancels stale catalog work and keeps the latest results", async () => {
  const pending = new Map<string, (value: { items: readonly string[] }) => void>();
  const source = {
    list: vi.fn(
      ({ query, signal }: { query?: string; signal: AbortSignal }) =>
        new Promise<{ items: readonly string[] }>((resolve) => {
          pending.set(query ?? "", resolve);
          signal.addEventListener("abort", () => pending.delete(query ?? ""));
        }),
    ),
  };
  const { result, rerender } = renderHook(({ query }) => useSourceList(source, query), {
    initialProps: { query: "old" },
  });

  rerender({ query: "new" });
  pending.get("new")?.({ items: ["latest"] });

  await waitFor(() => expect(result.current.items).toEqual(["latest"]));
  expect(pending.has("old")).toBe(false);
});
