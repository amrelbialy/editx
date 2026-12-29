import { EditxEngine } from "@editx/engine";
import { afterEach, expect, it, vi } from "vitest";
import { insertTextFragment } from "./insert-text-fragment";

afterEach(() => vi.restoreAllMocks());

it("inserts editable text without replacing the page and undoes it in one step", async () => {
  const engine = new EditxEngine();
  await engine.scene.create({ width: 800, height: 600 });
  const page = engine.scene.getCurrentPage();
  if (page === null) throw new Error("Expected an active page");
  const existing = engine.block.addText(page, 10, 20, 200, 40, "Brand headline");
  const fragment = engine.fragment.create([existing], {
    referenceFrame: { width: 800, height: 600 },
  });
  const fetch = vi
    .spyOn(globalThis, "fetch")
    .mockResolvedValue(new Response(JSON.stringify(fragment)));
  const fragmentUrl = "https://cdn.example.com/brand.editx-fragment.json";
  try {
    await insertTextFragment(
      engine,
      { origin: "hosted", id: "brand", label: "Brand", fragmentUrl },
      (action) => action(),
    );
    expect(fetch).toHaveBeenCalledWith(fragmentUrl);
    const children = engine.block.getChildren(page);
    expect(children).toHaveLength(2);
    expect(children[0]).toBe(existing);
    expect(engine.block.getType(children[1])).toBe("text");
    expect(engine.block.findAllSelected()).toEqual([children[1]]);
    engine.undo();
    expect(engine.block.getChildren(page)).toEqual([existing]);
  } finally {
    engine.dispose();
  }
});
