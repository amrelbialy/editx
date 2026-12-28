import type { BlockCapability, EditxEngine } from "@editx/engine";
import { Button, Section } from "@editx/ui";
import type React from "react";
import type { LayerRow } from "../../../hooks/use-document-navigation";
import { en } from "../../../i18n/en";

const constraints: readonly {
  key: BlockCapability;
  label: string;
  controlledByLock?: boolean;
  blockTypes?: readonly string[];
}[] = [
  { key: "movable", label: en.allowMove, controlledByLock: true },
  { key: "resizable", label: en.allowResize, controlledByLock: true },
  { key: "rotatable", label: en.allowRotate, controlledByLock: true },
  { key: "deletable", label: en.allowDelete, controlledByLock: true },
  { key: "textEditable", label: en.allowTextEdit, blockTypes: ["text"] },
  { key: "contentReplaceable", label: en.allowReplace, blockTypes: ["graphic", "image"] },
  { key: "styleEditable", label: en.allowStyleEdit },
];

interface TemplateConstraintsProps {
  engine: EditxEngine;
  layer: LayerRow;
  run: (action: () => void) => void;
}

export const TemplateConstraints: React.FC<TemplateConstraintsProps> = (props) => {
  const { engine, layer, run } = props;
  const own = engine.block.getCapabilities(layer.id);
  const effective = engine.block.getEffectiveCapabilities(layer.id);
  const blockType = engine.block.getType(layer.id);
  const visible = constraints.filter(
    ({ blockTypes }) => !blockTypes || (blockType !== undefined && blockTypes.includes(blockType)),
  );

  return (
    <Section label={en.templateConstraints} separator>
      <div className="grid grid-cols-2 gap-2">
        {visible.map(({ key, label, controlledByLock }) => (
          <Button
            key={key}
            variant={own[key] ? "default" : "outline"}
            size="sm"
            aria-pressed={own[key]}
            disabled={layer.canUnlock && controlledByLock}
            onClick={() => run(() => engine.block.setCapabilities(layer.id, { [key]: !own[key] }))}
          >
            {label}
          </Button>
        ))}
      </div>
      {layer.canUnlock && <p className="text-muted-foreground text-xs">{en.unlockToEditLimits}</p>}
      {visible.some(({ key }) => own[key] && !effective[key]) && (
        <p className="text-muted-foreground text-xs">{en.inheritedConstraints}</p>
      )}
    </Section>
  );
};
