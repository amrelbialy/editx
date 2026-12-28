import type { ResolvedImageFill } from "./block";
import { getDocumentState } from "./document-state";
import { EDITX_TEMPLATE_KIND } from "./document-types";
import type { EngineCore } from "./engine-core";
import { resolveImageBindingTarget } from "./image-binding-target";
import { ImagePlaceholderError } from "./image-placeholder-types";

export function assertImagePlaceholderCropAllowed(engine: EngineCore, blockId: number): void {
  const state = getDocumentState(engine);
  if (state.properties.kind !== EDITX_TEMPLATE_KIND) return;
  const store = engine._getBlockStore();
  const block = store.get(blockId);
  const targetId = block?.type === "graphic" && block.fillId !== null ? block.fillId : blockId;
  const placeholder = state.imagePlaceholders.find((candidate) => {
    try {
      const target = resolveImageBindingTarget(store, candidate);
      return target.targetId === targetId;
    } catch {
      return false;
    }
  });
  if (placeholder && !placeholder.permissions.crop)
    throw new ImagePlaceholderError(
      "CROP_NOT_ALLOWED",
      `Placeholder ${placeholder.key} does not allow cropping`,
      placeholder.key,
    );
}

export function assertImageFillCropUpdateAllowed(
  engine: EngineCore,
  blockId: number,
  current: ResolvedImageFill,
  next: ResolvedImageFill,
): void {
  if (
    current.mode !== next.mode ||
    current.alignment !== next.alignment ||
    current.offsetX !== next.offsetX ||
    current.offsetY !== next.offsetY ||
    current.scale !== next.scale ||
    current.rotation !== next.rotation ||
    current.flipHorizontal !== next.flipHorizontal ||
    current.flipVertical !== next.flipVertical
  )
    assertImagePlaceholderCropAllowed(engine, blockId);
}
