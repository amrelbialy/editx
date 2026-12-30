import {
  EDITX_TEMPLATE_KIND,
  type EditxEngine,
  type TemplateImageBindingProperty,
} from "@editx/engine";
import { Button, Popover, PopoverContent, PopoverTrigger } from "@editx/ui";
import type React from "react";
import { useState } from "react";
import { en } from "../../../i18n/en";
import { VariableSelect } from "./variable-select.component";

interface ImageVariableControlProps {
  engine: EditxEngine;
  blockId: number;
  property: TemplateImageBindingProperty;
  disabled: boolean;
  run: (action: () => void) => void;
  children?: React.ReactNode;
}

export const ImageVariableControl: React.FC<ImageVariableControlProps> = (props) => {
  const { engine, blockId, property, disabled, run, children } = props;
  const [open, setOpen] = useState(false);
  const [variableId, setVariableId] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  if (engine.document.getProperties().kind !== EDITX_TEMPLATE_KIND) return <>{children}</>;
  const variables = engine.template.listVariables();
  const binding = engine.template.getImageBindingForTarget(blockId, property);

  const bind = async () => {
    setError("");
    setPending(true);
    try {
      await engine.template.createImageBinding({ blockId, property, variableId });
      setOpen(false);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause));
    } finally {
      setPending(false);
    }
  };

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
          aria-label={`${en.unlinkVariable}: ${en.imageBinding}`}
          onClick={() => run(() => engine.template.removeImageBinding(binding.id))}
        >
          {en.unlinkVariable}
        </Button>
      </div>
    );
  }
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {children}
      <Popover
        open={open}
        onOpenChange={(next) => {
          if (pending) return;
          if (next) {
            setVariableId("");
            setError("");
          }
          setOpen(next);
        }}
      >
        <PopoverTrigger asChild>
          <Button
            size="sm"
            variant="outline"
            disabled={disabled}
            aria-label={`${en.bindVariable}: ${en.imageBinding}`}
          >
            {en.bindVariable}
          </Button>
        </PopoverTrigger>
        <PopoverContent aria-label={en.imageBinding} className="flex w-64 flex-col gap-2 p-3">
          {variables.some(({ type }) => type === "image") ? (
            <>
              <VariableSelect
                label={en.imageBinding}
                type="image"
                value={variableId}
                variables={variables}
                onChange={setVariableId}
                disabled={pending}
              />
              <Button
                size="sm"
                disabled={
                  pending ||
                  !variables.some(({ id, type }) => id === variableId && type === "image")
                }
                onClick={() => void bind()}
              >
                {en.bind}
              </Button>
            </>
          ) : (
            <p className="text-muted-foreground text-sm">{en.createImageVariableHint}</p>
          )}
          {error && (
            <p role="alert" className="text-destructive text-xs">
              {error}
            </p>
          )}
        </PopoverContent>
      </Popover>
    </div>
  );
};
