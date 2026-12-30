import type { EditxEngine, TemplateVariable } from "@editx/engine";
import { Button, Separator } from "@editx/ui";
import type React from "react";
import { useState } from "react";
import { en } from "../../../i18n/en";
import { InspectorHelp } from "./inspector-help.component";
import { InspectorRow } from "./inspector-row.component";
import { VariableSelect } from "./variable-select.component";

interface TextBindingSectionProps {
  engine: EditxEngine;
  blockId: number;
  variables: readonly TemplateVariable[];
  run: (action: () => void) => void;
}

export const TextBindingSection: React.FC<TextBindingSectionProps> = (props) => {
  const { engine, blockId, variables, run } = props;
  const whole = engine.template.getBindingForBlock(blockId);
  const inline = engine.template.getInlineTextBindingForBlock(blockId);
  const [wholeVariable, setWholeVariable] = useState(whole?.variableId ?? "");
  const [inlineVariable, setInlineVariable] = useState("");

  const insertReference = () =>
    run(() => {
      const runs = engine.block.getTextRuns(blockId);
      const segment = {
        kind: "variable" as const,
        variableId: inlineVariable,
        stylePattern: [{ weight: 1, style: runs[runs.length - 1]?.style ?? {} }],
      };
      if (inline) {
        engine.template.setInlineTextBindingSource(inline.id, [...inline.source, segment]);
      } else {
        engine.template.createInlineTextBinding({
          blockId,
          property: "text",
          source: [
            ...runs.map((run) => ({ kind: "literal" as const, text: run.text, style: run.style })),
            segment,
          ],
        });
      }
    });

  return (
    <>
      <section aria-label={en.wholeTextBinding} className="flex min-w-0 flex-col gap-2">
        <div className="flex items-center gap-1.5">
          <h4 className="font-medium text-sm">{en.wholeTextBinding}</h4>
          <InspectorHelp topic={en.wholeTextBinding} hint={en.wholeTextBindingHint} />
        </div>
        <InspectorRow label={whole ? en.boundVariable : en.variable}>
          <VariableSelect
            label={en.wholeTextBinding}
            type="text"
            value={whole?.variableId ?? wholeVariable}
            variables={variables}
            disabled={Boolean(whole || inline)}
            onChange={setWholeVariable}
          />
        </InspectorRow>
        <Button
          className="self-end"
          size="sm"
          variant={whole ? "outline" : "default"}
          disabled={!whole && (!wholeVariable || Boolean(inline))}
          onClick={() =>
            run(() =>
              whole
                ? engine.template.removeBinding(whole.id)
                : engine.template.createBinding({
                    blockId,
                    property: "text",
                    variableId: wholeVariable,
                  }),
            )
          }
        >
          {whole ? en.unbind : en.bind}
        </Button>
      </section>
      <Separator />
      <section aria-label={en.inlineTextBinding} className="flex min-w-0 flex-col gap-2">
        <div className="flex items-center gap-1.5">
          <h4 className="font-medium text-sm">{en.inlineTextBinding}</h4>
          <InspectorHelp topic={en.inlineTextBinding} hint={en.inlineTextBindingHint} />
        </div>
        <InspectorRow label={en.variable}>
          <VariableSelect
            label={en.inlineTextBinding}
            type="text"
            value={inlineVariable}
            variables={variables}
            disabled={Boolean(whole)}
            onChange={setInlineVariable}
          />
        </InspectorRow>
        <Button
          className="self-end"
          size="sm"
          disabled={!inlineVariable || Boolean(whole)}
          onClick={insertReference}
        >
          {en.insertReference}
        </Button>
        {inline && (
          <>
            <InspectorRow label={en.usedVariables}>
              <span className="wrap-anywhere">
                {inline.source
                  .filter((segment) => segment.kind === "variable")
                  .map(
                    (segment) =>
                      variables.find((variable) => variable.id === segment.variableId)?.key,
                  )
                  .filter(Boolean)
                  .join(", ")}
              </span>
            </InspectorRow>
            <Button
              size="sm"
              variant="outline"
              onClick={() => run(() => engine.template.removeInlineTextBinding(inline.id))}
            >
              {en.removeInlineReferences}
            </Button>
          </>
        )}
      </section>
    </>
  );
};
