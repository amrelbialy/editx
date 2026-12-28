import type { EditxEngine } from "@editx/engine";
import { Input } from "@editx/ui";
import type React from "react";
import { replaceGraphicImageFill } from "../../../hooks/image-fill-actions";
import { en } from "../../../i18n/en";

interface GraphicImageFillProps {
  engine: EditxEngine;
  blockId: number;
  styleEditable: boolean;
  contentReplaceable: boolean;
  run: (action: () => void) => void;
}

export const GraphicImageFill: React.FC<GraphicImageFillProps> = (props) => {
  const { engine, blockId, styleEditable, contentReplaceable, run } = props;
  const fillId = engine.block.getFill(blockId);
  const fillKind = fillId === null ? null : engine.block.getKind(fillId);
  const source = fillKind === "image" ? engine.block.getFillImageSource(blockId) : null;
  const url = source?.type === "url" ? source.url : "";

  return (
    <Input
      type="url"
      aria-label={en.graphicImageFillUrl}
      className="w-40"
      placeholder={en.graphicImageFillUrl}
      defaultValue={url}
      key={`${blockId}-image-fill-${url}`}
      disabled={!styleEditable || !contentReplaceable}
      onBlur={(event) => {
        const nextUrl = event.currentTarget.value.trim();
        if (nextUrl && nextUrl !== url && event.currentTarget.validity.valid) {
          run(() => replaceGraphicImageFill(engine, blockId, { type: "url", url: nextUrl }));
        }
      }}
    />
  );
};
