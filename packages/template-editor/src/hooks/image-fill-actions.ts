import type { EditxEngine, ImageSource } from "@editx/engine";

export function replaceGraphicImageFill(engine: EditxEngine, blockId: number, source: ImageSource) {
  const fillId = engine.block.getFill(blockId);
  const fillKind = fillId === null ? null : engine.block.getKind(fillId);
  engine.beginBatch();
  try {
    if (fillKind !== "image") {
      const nextFill = engine.block.createFill("image");
      engine.block.setFill(blockId, nextFill);
      engine.block.setFillImage(blockId, {
        src: source.type === "url" ? source.url : "",
        source,
        mode: "cover",
        offsetX: 0,
        offsetY: 0,
        scale: 1,
      });
      if (fillId !== null) engine.block.destroy(fillId);
    } else {
      engine.block.setFillImageSource(blockId, source);
    }
    engine.block.setFillEnabled(blockId, true);
  } finally {
    engine.endBatch();
  }
}
