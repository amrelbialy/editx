import type { PostBuilder, PostPage } from "./page-playground/post-builder";

export const photoCategory = { id: "photo-templates", label: "Photo templates" };

type PhotoType = "image/jpeg" | "image/webp";

export interface PhotoPage extends Omit<PostPage, "build" | "group"> {
  readonly id: string;
  readonly imageUrl: string;
  readonly imageType?: PhotoType;
  readonly thumbnailUrl: string;
  readonly build: (post: PostBuilder, image: string) => void;
}

const photoTypeLabels: Record<PhotoType, string> = {
  "image/jpeg": "JPEG",
  "image/webp": "WebP",
};

async function embedPhoto(
  url: string,
  type: PhotoType,
  signal: AbortSignal,
  fetchPhoto: typeof fetch,
): Promise<string> {
  const response = await fetchPhoto(url, { signal });
  if (!response.ok) throw new Error(`Could not load template photo (${response.status}).`);
  if (response.headers.get("content-type") !== type) {
    throw new Error(`Expected a ${photoTypeLabels[type]} template photo.`);
  }
  const bytes = new Uint8Array(await response.arrayBuffer());
  signal.throwIfAborted();

  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return `data:${type};base64,${btoa(binary)}`;
}

export function photoTemplate(
  { id, imageUrl, imageType = "image/jpeg", thumbnailUrl, build, ...page }: PhotoPage,
  ...extraPages: PostPage[]
) {
  return {
    id,
    name: page.name,
    thumbnail: { url: thumbnailUrl, width: 480, height: 360 },
    async loadPages(
      signal: AbortSignal,
      fetchPhoto: typeof fetch,
    ): Promise<readonly [PostPage, ...PostPage[]]> {
      const image = await embedPhoto(imageUrl, imageType, signal, fetchPhoto);
      return [
        { ...page, group: photoCategory.label, build: (post) => build(post, image) },
        ...extraPages,
      ];
    },
  };
}
