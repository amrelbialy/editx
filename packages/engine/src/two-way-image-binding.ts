import { SetTemplateDataCommand } from "./controller/commands";
import { type DocumentState, getDocumentState } from "./document-state";
import type { EngineCore } from "./engine-core";
import type { ImageAssetReference } from "./image-asset";
import { assertImageSourceReady } from "./image-binding-readiness";
import {
  type ResolvedImageBindingTarget,
  readTargetSource,
  validateImageBindingTarget,
} from "./image-binding-target";
import type { TemplateImageBinding } from "./image-binding-types";
import { TemplateError } from "./template-variable-types";
import { createVariableSnapshot } from "./template-variable-validation";

interface TargetSnapshot {
  readonly binding: TemplateImageBinding;
  readonly target: ResolvedImageBindingTarget;
  readonly source: ReturnType<typeof readTargetSource>;
}

export async function replaceTwoWayBoundImage(
  engine: EngineCore,
  state: DocumentState,
  bindingId: string,
  reference: ImageAssetReference | null,
): Promise<void> {
  const binding = state.imageBindings.find((candidate) => candidate.id === bindingId);
  if (!binding)
    throw new TemplateError("BINDING_NOT_FOUND", `Image binding ${bindingId} was not found`);
  if (binding.direction !== "two-way")
    throw new TemplateError("BOUND_PROPERTY", "One-way image bindings cannot be replaced directly");
  const variable = state.variables.find((candidate) => candidate.id === binding.variableId);
  if (!variable || variable.type !== "image")
    throw new TemplateError("INVALID_BINDING", "Two-way image binding variable is invalid");
  const value = readStableReference(reference);
  const store = engine._getBlockStore();
  const snapshots = state.imageBindings
    .filter((candidate) => candidate.variableId === variable.id)
    .map((candidate) => ({
      binding: candidate,
      target: validateImageBindingTarget(store, candidate),
      source: readTargetSource(store, candidate),
    }));
  assertUniqueTargets(snapshots);
  const source = value ? ({ type: "asset", ...value } as const) : null;
  const changed = snapshots.filter(
    ({ binding: candidate, source: current }) =>
      !sameSource(current, source ?? candidate.authoredSource),
  );
  if (sameReference(variable.currentValue, value) && changed.length === 0) return;
  if (source && changed.length > 0) await assertImageSourceReady(engine, source);
  if (getDocumentState(engine) !== state)
    throw new TemplateError("INVALID_BINDING", "Template changed while image media was resolving");
  for (const snapshot of snapshots) {
    const target = validateImageBindingTarget(store, snapshot.binding);
    if (
      !sameTarget(target, snapshot.target) ||
      !sameSource(readTargetSource(store, snapshot.binding), snapshot.source)
    )
      throw new TemplateError(
        "INVALID_BINDING",
        "Image binding target changed while image media was resolving",
      );
  }
  const variables = state.variables.map((candidate) =>
    candidate.id === variable.id
      ? createVariableSnapshot(candidate, candidate.id, value)
      : candidate,
  );
  engine.exec(
    new SetTemplateDataCommand(
      engine,
      {
        properties: state.properties,
        variables: Object.freeze(variables),
        bindings: state.bindings,
        inlineTextBindings: state.inlineTextBindings,
        propertyBindings: state.propertyBindings,
        imageBindings: state.imageBindings,
        imagePlaceholders: state.imagePlaceholders,
      },
      [],
      [],
      changed.map((snapshot) => ({
        target: snapshot.target,
        source: source ?? snapshot.binding.authoredSource,
      })),
    ),
  );
}

function readStableReference(value: ImageAssetReference | null): ImageAssetReference | null {
  if (value === null) return null;
  if (
    typeof value !== "object" ||
    value === undefined ||
    typeof value.sourceId !== "string" ||
    value.sourceId.length === 0 ||
    typeof value.assetId !== "string" ||
    value.assetId.length === 0 ||
    Object.keys(value).some((key) => key !== "sourceId" && key !== "assetId")
  )
    throw new TypeError("Bound image replacement requires a stable image asset reference or null");
  return Object.freeze({ sourceId: value.sourceId, assetId: value.assetId });
}

function assertUniqueTargets(snapshots: readonly TargetSnapshot[]): void {
  const ids = new Set<string>();
  for (const { target } of snapshots) {
    const key = `${target.fill}/${target.targetId}`;
    if (ids.has(key))
      throw new TemplateError(
        "INVALID_BINDING",
        "Image bindings contain a duplicate physical target",
      );
    ids.add(key);
  }
}

function sameTarget(a: ResolvedImageBindingTarget, b: ResolvedImageBindingTarget): boolean {
  return a.ownerId === b.ownerId && a.targetId === b.targetId && a.fill === b.fill;
}

function sameSource(a: unknown, b: unknown): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

function sameReference(a: ImageAssetReference | null, b: ImageAssetReference | null): boolean {
  return a === b || (!!a && !!b && a.sourceId === b.sourceId && a.assetId === b.assetId);
}
