import { describe, expect, it, vi } from "vitest";
import { createUnsplashAssetSource } from "./unsplash-asset-source";

const photo = {
  id: "photo-1",
  description: "Morning light",
  width: 1200,
  height: 800,
  urls: { small: "https://images.unsplash.com/photo-1?fit=crop" },
  links: { html: "https://unsplash.com/photos/photo-1" },
  user: {
    name: "A Photographer",
    links: { html: "https://unsplash.com/@photographer" },
  },
};

describe("createUnsplashAssetSource", () => {
  it("maps paginated search results and keeps the photo credit", async () => {
    const fetch = vi.fn<typeof globalThis.fetch>().mockResolvedValue(
      new Response(JSON.stringify({ results: [photo], total_pages: 2 }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );
    const source = createUnsplashAssetSource({
      apiUrl: "/api/unsplash",
      fetch,
    });

    const result = await source.list({
      query: "morning light",
      signal: new AbortController().signal,
    });

    expect(fetch).toHaveBeenCalledWith(
      "http://localhost:3000/api/unsplash/search?query=morning+light&page=1",
      expect.objectContaining({ signal: expect.any(AbortSignal) }),
    );
    expect(result.nextCursor).toBe("2");
    expect(result.items[0]).toMatchObject({
      id: "photo-1",
      label: "Morning light",
      thumbnailUrl: photo.urls.small,
      attribution: {
        label: "Photo by A Photographer on Unsplash",
        url: "https://unsplash.com/@photographer?utm_source=editx&utm_medium=referral",
      },
    });
  });

  it("resolves stored image IDs and tracks use through the host API", async () => {
    const fetch = vi
      .fn<typeof globalThis.fetch>()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ url: "https://images.unsplash.com/photo-1" }), {
          status: 200,
        }),
      )
      .mockResolvedValueOnce(new Response(null, { status: 204 }));
    const source = createUnsplashAssetSource({
      apiUrl: "https://app.example.test/api/unsplash",
      fetch,
    });
    const signal = new AbortController().signal;

    await expect(
      source.resolve({ sourceId: source.id, assetId: "photo-1" }, signal, {
        purpose: "render",
      }),
    ).resolves.toEqual({ url: "https://images.unsplash.com/photo-1" });
    await expect(source.onUse?.({ id: "photo-1", label: "Morning light" }, signal)).resolves.toBe(
      undefined,
    );
    expect(fetch).toHaveBeenNthCalledWith(
      1,
      "https://app.example.test/api/unsplash/photos/photo-1",
      expect.objectContaining({ signal }),
    );
    expect(fetch).toHaveBeenNthCalledWith(
      2,
      "https://app.example.test/api/unsplash/photos/photo-1/use",
      expect.objectContaining({ method: "POST", signal }),
    );
  });

  it("does not embed Unsplash images in portable archives", async () => {
    const fetch = vi.fn<typeof globalThis.fetch>();
    const source = createUnsplashAssetSource({ apiUrl: "/api/unsplash", fetch });

    await expect(
      source.resolve({ sourceId: source.id, assetId: "photo-1" }, new AbortController().signal, {
        purpose: "archive",
      }),
    ).rejects.toThrow("Unsplash photos must remain hotlinked and cannot be embedded in archives.");
    expect(fetch).not.toHaveBeenCalled();
  });

  it("surfaces host API errors", async () => {
    const source = createUnsplashAssetSource({
      apiUrl: "/api/unsplash",
      fetch: vi
        .fn<typeof globalThis.fetch>()
        .mockResolvedValue(new Response(null, { status: 503 })),
    });

    await expect(source.list({ signal: new AbortController().signal })).rejects.toThrow(
      "Unsplash request failed (503).",
    );
  });
});
