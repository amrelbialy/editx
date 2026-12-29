import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type {
  ImageEditorConfig,
  PresetGroup,
  ShapePreset,
  TextPreset,
} from "../config/config.types";
import { usePresetCatalog } from "./use-preset-catalog";

const source = {
  type: "remote" as const,
  version: "v1",
  manifestUrl: "https://cdn.example.com/catalog/v1/manifest.json",
};

function textPreset(id: string): TextPreset {
  return { id, label: id, blocks: [{ text: id }] };
}

function shapePreset(id: string): ShapePreset {
  return {
    id,
    label: id,
    shape: { kind: "rect" },
    fill: { kind: "color", color: "#123456" },
  };
}

function manifest(
  version = "v1",
  text: PresetGroup<TextPreset>[] = [
    { id: "remote-text", label: "Text", presets: [textPreset("t")] },
  ],
  shapes: PresetGroup<ShapePreset>[] = [
    { id: "remote-shapes", label: "Shapes", presets: [shapePreset("s")] },
  ],
) {
  return { schemaVersion: 2, version, text: { groups: text }, shapes: { groups: shapes } };
}

function response(body: unknown, ok = true): Response {
  return { ok, status: ok ? 200 : 500, json: async () => body } as Response;
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("usePresetCatalog", () => {
  it("can opt into local definitions without fetching", () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const { result } = renderHook(() =>
      usePresetCatalog({ presetCatalog: { source: { type: "bundled" } } }),
    );

    expect(fetchMock).not.toHaveBeenCalled();
    expect(result.current.text?.presetGroups).toBeUndefined();
    expect(result.current.shapes?.presetGroups).toBeUndefined();
  });

  it("requests the hosted default while showing selectable local definitions", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(response({ ...manifest("2026.12.4"), schemaVersion: 2 }));
    vi.stubGlobal("fetch", fetchMock);
    const { result } = renderHook(() => usePresetCatalog({}));

    expect(result.current.text?.presetGroups?.[0].presets.length).toBeGreaterThan(1);
    expect(fetchMock).toHaveBeenCalledWith(
      "https://editxcatalog.blob.core.windows.net/presets/2026.12.4/manifest.json",
      { signal: expect.any(AbortSignal) },
    );
    await waitFor(() => expect(result.current.text?.presetGroups?.[0].id).toBe("remote-text"));
  });

  it("shows local definitions immediately, then atomically installs a remote catalog", async () => {
    let resolveFetch: (value: Response) => void = () => undefined;
    vi.stubGlobal(
      "fetch",
      vi.fn(() => new Promise<Response>((resolve) => (resolveFetch = resolve))),
    );
    const config: ImageEditorConfig = { presetCatalog: { source } };
    const { result } = renderHook(() => usePresetCatalog(config));

    expect(result.current.text?.presetGroups?.[0].presets.map((preset) => preset.id)).toContain(
      "body",
    );
    expect(result.current.shapes?.presetGroups?.[0].presets.map((preset) => preset.id)).toContain(
      "filled-rect",
    );

    act(() => resolveFetch(response(manifest())));
    await waitFor(() => expect(result.current.text?.presetGroups?.[0].id).toBe("remote-text"));
    expect(result.current.shapes?.presetGroups?.[0].id).toBe("remote-shapes");
  });

  it.each([
    ["network failure", () => Promise.reject(new Error("offline"))],
    ["malformed document", () => Promise.resolve(response({ schemaVersion: 1 }))],
    ["version mismatch", () => Promise.resolve(response(manifest("v2")))],
  ])("retains both local fallbacks after %s", async (_name, request) => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    vi.stubGlobal("fetch", vi.fn(request));
    const { result } = renderHook(() => usePresetCatalog({ presetCatalog: { source } }));

    await waitFor(() =>
      expect(warn).toHaveBeenCalledWith(
        "[editx] Could not load the remote preset catalog:",
        expect.any(Error),
      ),
    );
    const text = result.current.text?.presetGroups?.flatMap((group) => group.presets);
    const shapes = result.current.shapes?.presetGroups?.flatMap((group) => group.presets);
    expect(text?.some((preset) => preset.id === "body" && !preset.thumbnailUrl)).toBe(true);
    expect(shapes?.some((preset) => preset.id === "filled-rect" && !preset.thumbnailUrl)).toBe(
      true,
    );
  });

  it("keeps override precedence, merges additions, and skips an unnecessary fetch", () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const result = renderHook(() =>
      usePresetCatalog({
        presetCatalog: { source },
        text: {
          presetGroups: [],
          additionalPresetGroups: [{ id: "extra", label: "Extra", presets: [textPreset("x")] }],
        },
        shapes: { presetGroups: [{ id: "mine", label: "Mine", presets: [shapePreset("m")] }] },
      }),
    ).result;

    expect(fetchMock).not.toHaveBeenCalled();
    expect(result.current.text?.presetGroups?.map((group) => group.id)).toEqual(["extra"]);
    expect(result.current.shapes?.presetGroups?.map((group) => group.id)).toEqual(["mine"]);
  });

  it("does not let a stale response replace the current config snapshot", async () => {
    const resolvers: Array<(value: Response) => void> = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(() => new Promise<Response>((resolve) => resolvers.push(resolve))),
    );
    const { result, rerender } = renderHook(
      ({ config }: { config: ImageEditorConfig }) => usePresetCatalog(config),
      { initialProps: { config: { presetCatalog: { source } } } },
    );
    const nextSource = {
      ...source,
      version: "v2",
      manifestUrl: "https://cdn.example.com/catalog/v2/manifest.json",
    };
    rerender({ config: { presetCatalog: { source: nextSource } } });
    expect(vi.mocked(fetch).mock.calls[0][1]?.signal?.aborted).toBe(true);

    act(() =>
      resolvers[0](
        response(manifest("v1", [{ id: "stale", label: "Stale", presets: [textPreset("old")] }])),
      ),
    );
    expect(result.current.text?.presetGroups?.[0].id).toBe("plain");
    act(() => resolvers[1](response(manifest("v2"))));
    await waitFor(() => expect(result.current.text?.presetGroups?.[0].id).toBe("remote-text"));
    expect(result.current.presetCatalog?.source).toEqual(nextSource);
  });
});
