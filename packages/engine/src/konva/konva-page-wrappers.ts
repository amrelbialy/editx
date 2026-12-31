import Konva from "konva";
import type { PageViewBounds, RendererPageViewPage } from "../page-view";
import type { KonvaRendererContext } from "./konva-renderer-context";

const WRAPPER_PAGE_ID = "pageViewPageId";

/** Owns transient layout groups without exposing their offsets to document nodes. */
export class KonvaPageWrappers {
  readonly #wrappers = new Map<number, Konva.Group>();

  constructor(private readonly context: KonvaRendererContext) {}

  apply(pages: readonly RendererPageViewPage[], bounds: ReadonlyMap<number, PageViewBounds>): void {
    const presented = new Set(pages.map((page) => page.id));
    for (const [pageId, wrapper] of this.#wrappers) {
      if (!presented.has(pageId)) this.#removeWrapper(pageId, wrapper);
    }

    for (const page of pages) {
      const frame = bounds.get(page.id);
      if (!frame) continue;
      const wrapper = this.#ensureWrapper(page.id);
      wrapper.position({ x: frame.x, y: frame.y });
      this.#orderPage(page.id, wrapper, true);
      wrapper.moveToTop();
    }
  }

  unwrap(): void {
    for (const [pageId, wrapper] of [...this.#wrappers]) {
      this.#removeWrapper(pageId, wrapper);
    }
  }

  syncRoot(pageId: number, node: Konva.Node, frame: PageViewBounds): void {
    const wrapper = this.#ensureWrapper(pageId);
    if (node.getParent() === wrapper) return;
    wrapper.position({ x: frame.x, y: frame.y });
    node.moveTo(wrapper);
    this.#orderPage(pageId, wrapper);
  }

  dispose(): void {
    this.unwrap();
  }

  restoreLegacyPageDrawOrder(): void {
    const { callbacks, nodeMap } = this.context;
    const scenes = new Set<number>();
    for (const id of nodeMap.keys()) {
      const block = callbacks.resolveBlock?.(id);
      if (block?.type === "page" && block.parentId !== null) scenes.add(block.parentId);
    }
    for (const id of scenes) {
      const scene = callbacks.resolveBlock?.(id);
      if (scene?.type !== "scene") continue;
      for (const pageId of scene.children) {
        if (callbacks.resolveBlock?.(pageId)?.type === "page") nodeMap.get(pageId)?.moveToTop();
      }
    }
  }

  static pageIdFromNode(node: Konva.Node): number | null {
    let current: Konva.Node | null = node;
    while (current) {
      const pageId = current.getAttr(WRAPPER_PAGE_ID);
      if (typeof pageId === "number") return pageId;
      if (current.getAttr("isPage")) {
        const blockId = current.getAttr("blockId");
        return typeof blockId === "number" ? blockId : null;
      }
      current = current.getParent();
    }
    return null;
  }

  #ensureWrapper(pageId: number): Konva.Group {
    let wrapper = this.#wrappers.get(pageId);
    if (wrapper) return wrapper;
    wrapper = new Konva.Group({ name: `page-view-${pageId}` });
    wrapper.setAttr(WRAPPER_PAGE_ID, pageId);
    this.context.contentLayer.add(wrapper);
    this.#wrappers.set(pageId, wrapper);
    return wrapper;
  }

  #orderPage(pageId: number, wrapper: Konva.Group, adopt = false): void {
    const pageNode = this.context.nodeMap.get(pageId);
    if (adopt && pageNode && pageNode.getParent() !== wrapper) pageNode.moveTo(wrapper);
    if (pageNode?.getParent() === wrapper) pageNode.moveToBottom();
    const page = this.context.callbacks.resolveBlock?.(pageId);
    if (page?.type !== "page") return;
    for (const childId of page.children) {
      const child = this.context.nodeMap.get(childId);
      if (adopt && child && child.getParent() !== wrapper) child.moveTo(wrapper);
      if (child?.getParent() === wrapper) child.moveToTop();
    }
  }

  #removeWrapper(pageId: number, wrapper: Konva.Group): void {
    for (const child of [...wrapper.getChildren()]) child.moveTo(this.context.contentLayer);
    wrapper.destroy();
    this.#wrappers.delete(pageId);
  }
}
