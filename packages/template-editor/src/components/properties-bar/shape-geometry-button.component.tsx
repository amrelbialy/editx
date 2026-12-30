import type { EditxEngine, ShapeType } from "@editx/engine";
import { ArrowRight, Hexagon, Radius, Star } from "lucide-react";
import type React from "react";
import { useEffect, useState } from "react";
import type { PropertySidePanel } from "../../properties/property-store";
import { PanelButton } from "./panel-button.component";

interface ShapeGeometryButtonProps {
  engine: EditxEngine;
  blockId: number;
  active: boolean;
  onToggle: (panel: PropertySidePanel) => void;
}

const controls = {
  rect: { label: "Corner Radius", icon: Radius },
  polygon: { label: "Sides", icon: Hexagon },
  star: { label: "Star", icon: Star },
  line: { label: "Arrow", icon: ArrowRight },
} as const;

function readKind(engine: EditxEngine, blockId: number): ShapeType {
  const shapeId = engine.block.getShape(blockId);
  return engine.block.getKind(shapeId ?? blockId) as ShapeType;
}

export const ShapeGeometryButton: React.FC<ShapeGeometryButtonProps> = (props) => {
  const { engine, blockId, active, onToggle } = props;
  const [kind, setKind] = useState(() => readKind(engine, blockId));

  useEffect(() => setKind(readKind(engine, blockId)), [engine, blockId]);
  useEffect(
    () => engine.onHistoryChanged(() => setKind(readKind(engine, blockId))),
    [engine, blockId],
  );

  const control = controls[kind as keyof typeof controls];
  if (!control) return null;
  const Icon = control.icon;

  return (
    <PanelButton
      panel="shape"
      label={control.label}
      icon={<Icon className="h-4 w-4" />}
      active={active}
      onToggle={onToggle}
    />
  );
};
