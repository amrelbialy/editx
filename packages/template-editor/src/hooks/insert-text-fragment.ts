import type { EditxEngine } from "@editx/engine";
import type { HostedTextFragmentPreset } from "../config/hosted-preset.types";

export async function insertTextFragment(
  engine: EditxEngine,
  preset: HostedTextFragmentPreset,
  run: (action: () => void) => void,
): Promise<void> {
  const parentId = engine.scene.getCurrentPage();
  try {
    if (parentId === null) throw new Error("No active page.");
    const documentId = engine.document.getId();
    const response = await fetch(preset.fragmentUrl);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const value: unknown = await response.json();
    if (engine.document.getId() !== documentId || engine.scene.getCurrentPage() !== parentId)
      return;
    run(() => {
      const fragment = engine.fragment.parse(value);
      const { width, height } = engine.scene.getPageProperties(parentId);
      const { rootIds } = engine.fragment.insert(fragment, {
        target: { parentId, frame: { x: 0, y: 0, width, height } },
      });
      if (rootIds[0] !== undefined) engine.block.select(rootIds[0]);
    });
  } catch (error) {
    run(() => {
      throw new Error(`${preset.label}: ${error instanceof Error ? error.message : String(error)}`);
    });
  }
}
