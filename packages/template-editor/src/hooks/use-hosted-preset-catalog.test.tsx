import { renderHook, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { clearHostedPresetCatalogCache, useHostedPresetCatalog } from "./use-hosted-preset-catalog";

const source = {
  type: "remote" as const,
  version: "2026.12.1",
  manifestUrl: "https://cdn.example.com/presets/2026.12.1/manifest.json",
};

function jsonResponse(body: unknown): Response {
  return new Response(JSON.stringify(body), { status: 200 });
}

describe("useHostedPresetCatalog", () => {
  afterEach(() => {
    clearHostedPresetCatalogCache();
    vi.restoreAllMocks();
  });

  it("stays on bundled presets without fetching", () => {
    const fetch = vi.spyOn(globalThis, "fetch");
    const { result } = renderHook(() => useHostedPresetCatalog({ source: { type: "bundled" } }));

    expect(result.current).toEqual({ status: "bundled" });
    expect(fetch).not.toHaveBeenCalled();
  });

  it("loads a pinned catalog once and shares it between consumers", async () => {
    const fetch = vi.spyOn(globalThis, "fetch").mockImplementation(async () =>
      jsonResponse({
        schemaVersion: 1,
        version: "2026.12.1",
        text: { groups: [] },
        shapes: { groups: [] },
      }),
    );
    const first = renderHook(() => useHostedPresetCatalog({ source }));
    const second = renderHook(() => useHostedPresetCatalog({ source }));

    expect(first.result.current).toEqual({ status: "loading" });
    await waitFor(() => expect(first.result.current.status).toBe("ready"));
    await waitFor(() => expect(second.result.current.status).toBe("ready"));
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it("reports failure so panels fall back to bundled presets", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response("", { status: 503 }));
    const { result } = renderHook(() => useHostedPresetCatalog({ source }));

    await waitFor(() => expect(result.current).toEqual({ status: "failed" }));
  });
});
