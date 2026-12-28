import type { BoundImageUpdate } from "./controller/commands/set-template-data-command";
import type { DocumentState } from "./document-state";
import type { EngineCore } from "./engine-core";
import { assertImageSourceReady } from "./image-binding-readiness";
import type { ApplyDataError } from "./template-data-types";

export async function probeTemplateDataImages(
  engine: EngineCore,
  state: DocumentState,
  updates: readonly BoundImageUpdate[],
): Promise<ApplyDataError[]> {
  const distinct = new Map<string, BoundImageUpdate[]>();
  for (const update of updates) {
    if (update.source.type !== "asset") continue;
    const key = JSON.stringify([update.source.sourceId, update.source.assetId]);
    distinct.set(key, [...(distinct.get(key) ?? []), update]);
  }
  const outcomes = await Promise.all(
    [...distinct.values()].map(async (group) => {
      try {
        await assertImageSourceReady(engine, group[0].source);
        return [];
      } catch {
        return group.map((update) => readinessError(state, update));
      }
    }),
  );
  return outcomes.flat();
}

function readinessError(state: DocumentState, update: BoundImageUpdate): ApplyDataError {
  const binding = state.imageBindings.find(
    (item) =>
      item.blockId === update.target.ownerId &&
      item.property === (update.target.fill ? "fillImageSource" : "imageSource"),
  );
  const variable = state.variables.find((item) => item.id === binding?.variableId);
  return Object.freeze({
    key: variable?.key ?? "",
    code: "IMAGE_NOT_READY",
    message: "Image value is not ready",
    ...(binding ? { bindingId: binding.id } : {}),
  });
}
