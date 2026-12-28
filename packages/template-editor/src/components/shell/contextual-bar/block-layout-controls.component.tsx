import type { EditxEngine } from "@editx/engine";
import { Input } from "@editx/ui";
import type React from "react";
import { en } from "../../../i18n/en";
import { PropertyPopover } from "./property-popover.component";

interface BlockLayoutControlsProps {
  engine: EditxEngine;
  blockId: number;
  movable: boolean;
  resizable: boolean;
  rotatable: boolean;
  run: (action: () => void) => void;
}

function commit(
  event: React.FocusEvent<HTMLInputElement>,
  min: number,
  update: (value: number) => void,
) {
  const value = Number(event.currentTarget.value);
  if (Number.isFinite(value) && value >= min) update(value);
}

export const BlockLayoutControls: React.FC<BlockLayoutControlsProps> = (props) => {
  const { engine, blockId, movable, resizable, rotatable, run } = props;
  const position = engine.block.getPosition(blockId);
  const size = engine.block.getSize(blockId);
  const rotation = engine.block.getRotation(blockId);

  return (
    <PropertyPopover label={en.transform}>
      <Input
        type="number"
        aria-label={en.positionX}
        className="w-20"
        defaultValue={Math.round(position.x)}
        disabled={!movable}
        key={`${blockId}-x-${position.x}`}
        onBlur={(event) =>
          commit(event, -Infinity, (x) =>
            run(() => engine.block.setPosition(blockId, x, position.y)),
          )
        }
      />
      <Input
        type="number"
        aria-label={en.positionY}
        className="w-20"
        defaultValue={Math.round(position.y)}
        disabled={!movable}
        key={`${blockId}-y-${position.y}`}
        onBlur={(event) =>
          commit(event, -Infinity, (y) =>
            run(() => engine.block.setPosition(blockId, position.x, y)),
          )
        }
      />
      <Input
        type="number"
        aria-label={en.width}
        className="w-20"
        min={1}
        defaultValue={Math.round(size.width)}
        disabled={!resizable}
        key={`${blockId}-width-${size.width}`}
        onBlur={(event) =>
          commit(event, 1, (width) => run(() => engine.block.setSize(blockId, width, size.height)))
        }
      />
      <Input
        type="number"
        aria-label={en.height}
        className="w-20"
        min={1}
        defaultValue={Math.round(size.height)}
        disabled={!resizable}
        key={`${blockId}-height-${size.height}`}
        onBlur={(event) =>
          commit(event, 1, (height) => run(() => engine.block.setSize(blockId, size.width, height)))
        }
      />
      <Input
        type="number"
        aria-label={en.rotation}
        className="w-20"
        defaultValue={rotation}
        disabled={!rotatable}
        key={`${blockId}-rotation-${rotation}`}
        onBlur={(event) =>
          commit(event, -Infinity, (value) => run(() => engine.block.setRotation(blockId, value)))
        }
      />
    </PropertyPopover>
  );
};
