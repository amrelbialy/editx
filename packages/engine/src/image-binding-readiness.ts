import type { ImageSource } from "./block";
import type { EngineCore } from "./engine-core";
import { probeImageUrl } from "./image-dependency-probe";

export async function assertImageSourceReady(
  engine: EngineCore,
  source: ImageSource,
): Promise<void> {
  if (source.type === "none") return;
  let url: string;
  let release: (() => void) | undefined;
  try {
    if (source.type === "asset") {
      const lease = await engine.imageAsset._acquire(source);
      url = lease.url;
      release = lease.release;
    } else {
      url = source.url;
    }
    await probeImageUrl(url);
  } finally {
    release?.();
  }
}
