import {
  EDITX_TEMPLATE_KIND,
  type EditxEngine,
  type TemplateBindableProperty,
} from "@editx/engine";
import { Button, Input, Popover, PopoverContent, PopoverTrigger } from "@editx/ui";
import type React from "react";
import { useState } from "react";
import { en } from "../../../i18n/en";
import { VariableSelect } from "./variable-select.component";

interface PropertyVariableControlProps {
  engine: EditxEngine;
  blockId: number;
  property: TemplateBindableProperty;
  disabled?: boolean;
  run: (action: () => void) => void;
  children: React.ReactNode;
}

export const PropertyVariableControl: React.FC<PropertyVariableControlProps> = (props) => {
  const { engine, blockId, property, disabled, run, children } = props;
  const [open, setOpen] = useState(false);
  const [variableId, setVariableId] = useState("");
  const [key, setKey] = useState("");
  const info = engine.template
    .listBindableProperties(blockId)
    .find((item) => item.property === property);
  if (!info || engine.document.getProperties().kind !== EDITX_TEMPLATE_KIND) return <>{children}</>;
  const variables = engine.template.listVariables();
  const binding = engine.template.getPropertyBindingForTarget(blockId, property);
  const label = en.propertyName(property);
  const bind = (id: string) =>
    engine.template.createPropertyBinding({ blockId, property, variableId: id });

  function create() {
    run(() => {
      const { block } = engine;
      const name = key.trim();
      engine.beginBatch();
      try {
        const id =
          property === "fillColor" || property === "strokeColor"
            ? engine.template.createVariable({
                key: name,
                type: "color",
                required: false,
                defaultValue:
                  property === "fillColor"
                    ? block.getType(blockId) === "page"
                      ? engine.scene.getPageProperties(blockId).backgroundColor
                      : block.getFillSolidColor(blockId)
                    : block.getStrokeColor(blockId),
              })
            : property === "visible"
              ? engine.template.createVariable({
                  key: name,
                  type: "boolean",
                  required: false,
                  defaultValue: block.isVisible(blockId),
                })
              : engine.template.createVariable({
                  key: name,
                  type: "number",
                  required: false,
                  defaultValue:
                    property === "opacity"
                      ? block.getOpacity(blockId)
                      : block.getStrokeWidth(blockId),
                });
        try {
          bind(id);
        } catch (cause) {
          engine.template.removeVariable(id);
          throw cause;
        }
      } finally {
        engine.endBatch();
      }
      setOpen(false);
    });
  }

  if (binding) {
    return (
      <div className="flex min-w-0 flex-wrap items-center gap-1.5">
        <span className="rounded bg-muted px-2 py-1 text-xs wrap-anywhere">
          {variables.find(({ id }) => id === binding.variableId)?.key ?? en.missingVariable}
        </span>
        <Button
          size="sm"
          variant="outline"
          disabled={disabled}
          aria-label={property === "fillColor" ? undefined : `${en.unlinkVariable}: ${label}`}
          onClick={() => run(() => engine.template.removePropertyBinding(binding.id))}
        >
          {en.unlinkVariable}
        </Button>
      </div>
    );
  }

  return (
    <div className="flex min-w-0 flex-wrap items-center gap-1.5">
      <div className="min-w-0">{children}</div>
      <Popover
        open={open}
        onOpenChange={(next) => {
          if (next) {
            setKey("");
            setVariableId("");
          }
          setOpen(next);
        }}
      >
        <PopoverTrigger asChild>
          <Button
            size="sm"
            variant="outline"
            disabled={disabled}
            aria-label={property === "fillColor" ? undefined : `${en.bindVariable}: ${label}`}
          >
            {en.bindVariable}
          </Button>
        </PopoverTrigger>
        <PopoverContent
          aria-label={`${en.bindVariable}: ${label}`}
          className="flex w-64 flex-col gap-2 p-3"
        >
          {variables.some(({ type }) => type === info.variableType) && (
            <>
              <VariableSelect
                label={info.variableType === "color" ? en.colorVariable : en.variable}
                type={info.variableType}
                value={variableId}
                variables={variables}
                onChange={setVariableId}
              />
              <Button
                size="sm"
                variant="outline"
                disabled={
                  !variables.some(({ id, type }) => id === variableId && type === info.variableType)
                }
                onClick={() =>
                  run(() => {
                    bind(variableId);
                    setOpen(false);
                  })
                }
              >
                {en.bind}
              </Button>
            </>
          )}
          <Input
            aria-label={en.variableKey}
            placeholder={en.variableKey}
            value={key}
            onChange={(event) => setKey(event.currentTarget.value)}
          />
          <Button size="sm" disabled={!key.trim()} onClick={create}>
            {info.variableType === "color" ? en.createFromCurrentColor : en.createFromCurrentValue}
          </Button>
        </PopoverContent>
      </Popover>
    </div>
  );
};
