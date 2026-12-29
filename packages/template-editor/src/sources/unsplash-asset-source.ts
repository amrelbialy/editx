import type { ImageAssetItem, ImageAssetSource } from "@editx/engine";

interface UnsplashPhoto {
  id: string;
  description?: string | null;
  alt_description?: string | null;
  width: number;
  height: number;
  urls: { small: string };
  links: { html: string };
  user: { name: string; links: { html: string } };
}

interface UnsplashSearchResult {
  results: UnsplashPhoto[];
  total_pages: number;
}

export interface UnsplashAssetSourceOptions {
  /** Source id saved in documents. Defaults to `"unsplash"`. */
  id?: string;
  label?: string;
  /** URL of your server-side Unsplash proxy. Never put an Unsplash key in the browser. */
  apiUrl: string;
  fetch?: typeof globalThis.fetch;
}

function toAsset(photo: UnsplashPhoto): ImageAssetItem {
  const profile = new URL(photo.user.links.html);
  profile.searchParams.set("utm_source", "editx");
  profile.searchParams.set("utm_medium", "referral");
  return {
    id: photo.id,
    label: photo.description || photo.alt_description || "Unsplash photo",
    thumbnailUrl: photo.urls.small,
    width: photo.width,
    height: photo.height,
    attribution: { label: `Photo by ${photo.user.name} on Unsplash`, url: profile.toString() },
  };
}

/** Create an Unsplash image source backed by the host app's secure API routes. */
export function createUnsplashAssetSource(options: UnsplashAssetSourceOptions): ImageAssetSource {
  const fetcher = options.fetch ?? globalThis.fetch;
  const apiUrl = options.apiUrl.replace(/\/+$/, "");
  const request = async <T>(url: string, init: RequestInit = {}): Promise<T> => {
    const response = await fetcher(url, init);
    if (!response.ok) throw new Error(`Unsplash request failed (${response.status}).`);
    if (response.status === 204) return undefined as T;
    return (await response.json()) as T;
  };

  return {
    kind: "image",
    id: options.id ?? "unsplash",
    label: options.label ?? "Unsplash",
    async list({ query, cursor, signal }) {
      const url = new URL(`${apiUrl}/search`, globalThis.location?.origin ?? "http://localhost");
      url.searchParams.set("query", query ?? "");
      const page = Number(cursor ?? "1");
      url.searchParams.set("page", String(Number.isInteger(page) && page > 0 ? page : 1));
      const result = await request<UnsplashSearchResult>(url.toString(), { signal });
      return {
        items: result.results.map(toAsset),
        nextCursor: page < result.total_pages ? String(page + 1) : undefined,
      };
    },
    async resolve({ assetId }, signal, { purpose }) {
      if (purpose === "archive") {
        throw new Error(
          "Unsplash photos must remain hotlinked and cannot be embedded in archives.",
        );
      }
      const result = await request<{ url: string }>(
        `${apiUrl}/photos/${encodeURIComponent(assetId)}`,
        { signal },
      );
      return { url: result.url };
    },
    async onUse(asset, signal) {
      await request<void>(`${apiUrl}/photos/${encodeURIComponent(asset.id)}/use`, {
        method: "POST",
        signal,
      });
    },
  };
}
