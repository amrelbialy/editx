import { EditxEngine } from "@editx/engine";
import { act, renderHook } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { useDocumentNavigation } from "./use-document-navigation";

it("refreshes once for a page change and reads one permission result per row", async () => {
  const engine = new EditxEngine();
  await engine.scene.create();
  const first = engine.scene.getCurrentPage()!;
  const initial = engine.block.addShape(first, "rect", "color", 0, 0, 10, 10);
  const second = engine.scene.addPage();
  const next = engine.block.addShape(second, "rect", "color", 0, 0, 10, 10);
  engine.scene.setActivePage(first);
  engine.block.select(initial);
  const { result, unmount } = renderHook(() => useDocumentNavigation(engine));
  const getEffective = vi.spyOn(engine.block, "getEffectiveCapabilities");

  try {
    await act(async () => {
      engine.scene.setActivePage(second);
      engine.block.select(next);
      engine.block.setName(next, "Updated");
    });
    expect(result.current.snapshot?.layers).toMatchObject([
      { id: next, label: "Updated", selected: true },
    ]);
    expect(getEffective.mock.calls.filter(([id]) => id === next)).toHaveLength(1);
  } finally {
    unmount();
    engine.dispose();
  }
});
