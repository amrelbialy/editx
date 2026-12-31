import type { BlockData } from "../block/block.types";
import { capabilityKey } from "../block/block-capabilities";
import { refreshGroupContextAfterBlockSync } from "../renderer-block-sync";
import { applyGroupContext } from "./konva-group-affordance";
import type { KonvaRendererContext } from "./konva-renderer-context";

type CapabilityResolver = NonNullable<KonvaRendererContext["callbacks"]["resolveCapabilities"]>;
const modelResolvers = new WeakSet<CapabilityResolver>();
const movableKey = capabilityKey("movable");

export function modelCapabilityResolver(resolve: CapabilityResolver): CapabilityResolver {
  modelResolvers.add(resolve);
  return resolve;
}

interface DragInputs {
  parentId: number | null;
  movable: boolean;
  groupChildren: readonly number[];
}

const emptyIds: readonly number[] = [];
const sameIds = (a: readonly number[], b: readonly number[]) =>
  a.length === b.length && a.every((id, index) => id === b[index]);

export class KonvaGroupInteraction {
  readonly #inputs = new Map<number, DragInputs>();
  #dirty = true;
  #lastResolver?: CapabilityResolver;
  #lastGroup: number | null = null;
  #lastEnabled = true;
  #lastMultiSelection = emptyIds;

  reset(): void {
    this.#inputs.clear();
    this.#dirty = true;
  }

  record(resolve: CapabilityResolver | undefined, block: BlockData, nodeChanged = false): void {
    if (!resolve || !modelResolvers.has(resolve)) {
      this.reset();
      return;
    }
    const previous = this.#inputs.get(block.id);
    const movable = block.properties[movableKey] !== false;
    const children = block.type === "group" ? block.children : emptyIds;
    if (
      !previous ||
      previous.parentId !== block.parentId ||
      previous.movable !== movable ||
      !sameIds(previous.groupChildren, children)
    ) {
      this.#inputs.set(block.id, {
        parentId: block.parentId,
        movable,
        groupChildren: [...children],
      });
      this.#dirty = true;
    }
    if (nodeChanged) this.#dirty = true;
  }

  remove(id: number): void {
    if (this.#inputs.delete(id)) this.#dirty = true;
  }

  apply(context: KonvaRendererContext): void {
    refreshGroupContextAfterBlockSync(context.callbacks, () => this.#applyNow(context));
  }

  #applyNow(context: KonvaRendererContext): void {
    const { callbacks, groupOutline, groupContext, canvasInteractionEnabled } = context;
    if (!groupOutline) return;
    const resolve = callbacks.resolveCapabilities;
    const group = groupContext[groupContext.length - 1] ?? null;
    const selected = callbacks.getSelectedBlockIds?.() ?? emptyIds;
    const multiSelection = selected.length > 1 ? selected : emptyIds;
    // An adapter supplied by a host may resolve permissions from outside the block model.
    const refreshDraggability =
      !resolve ||
      !modelResolvers.has(resolve) ||
      this.#dirty ||
      resolve !== this.#lastResolver ||
      group !== this.#lastGroup ||
      canvasInteractionEnabled !== this.#lastEnabled ||
      !sameIds(multiSelection, this.#lastMultiSelection);
    if (!refreshDraggability && group === null) return;

    applyGroupContext({
      stack: groupContext,
      nodeMap: context.nodeMap,
      contentLayer: context.contentLayer,
      outline: groupOutline,
      interactionEnabled: canvasInteractionEnabled,
      canMove: (id) => resolve?.call(callbacks, id)?.movable !== false,
      getSelectedBlockIds: () => selected,
      refreshDraggability,
    });
    this.#dirty = false;
    this.#lastResolver = resolve;
    this.#lastGroup = group;
    this.#lastEnabled = canvasInteractionEnabled;
    this.#lastMultiSelection = [...multiSelection];
  }
}
