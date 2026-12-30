import type { BlockCapability, EditxEngine } from "@editx/engine";
import { SwitchField } from "@editx/ui";
import type React from "react";
import type { LayerRow } from "../../../hooks/use-document-navigation";
import { en } from "../../../i18n/en";
import { InspectorSection } from "./inspector-section.component";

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
    <InspectorSection label={en.templateConstraints} hint={en.templateConstraintsHint} separator>
      <ul className="flex flex-col gap-2">
        {visible.map(({ key, label, controlledByLock }) => (
          <li key={key} className="flex items-center justify-between gap-2 text-sm">
            <span>{label}</span>
            <SwitchField
              label={label}
              hideLabel
              checked={own[key]}
              disabled={layer.canUnlock && controlledByLock}
              onChange={(next) =>
                run(() => engine.block.setCapabilities(layer.id, { [key]: next }))
              }
            />
          </li>
        ))}
      </ul>
      {layer.canUnlock && <p className="text-muted-foreground text-xs">{en.unlockToEditLimits}</p>}
      {visible.some(({ key }) => own[key] && !effective[key]) && (
        <p className="text-muted-foreground text-xs">{en.inheritedConstraints}</p>
      )}
    </InspectorSection>
  );
};
