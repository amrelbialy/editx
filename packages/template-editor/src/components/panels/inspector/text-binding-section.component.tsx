import type { EditxEngine, TemplateVariable } from "@editx/engine";
import { Button, Section } from "@editx/ui";
import type React from "react";
import { useState } from "react";
import { en } from "../../../i18n/en";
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
    <Section label={en.binding} separator>
      <div className="flex flex-col gap-1.5">
        <span className="font-medium text-xs">{en.wholeTextBinding}</span>
        <p className="text-muted-foreground text-xs">{en.wholeTextBindingHint}</p>
        <VariableSelect
          label={en.wholeTextBinding}
          type="text"
          value={whole?.variableId ?? wholeVariable}
          variables={variables}
          disabled={Boolean(whole || inline)}
          onChange={setWholeVariable}
        />
        <Button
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
      </div>
      <div className="mt-2 flex flex-col gap-1.5">
        <span className="font-medium text-xs">{en.inlineTextBinding}</span>
        <p className="text-muted-foreground text-xs">{en.inlineTextBindingHint}</p>
        <VariableSelect
          label={en.inlineTextBinding}
          type="text"
          value={inlineVariable}
          variables={variables}
          disabled={Boolean(whole)}
          onChange={setInlineVariable}
        />
        <Button size="sm" disabled={!inlineVariable || Boolean(whole)} onClick={insertReference}>
          {en.insertReference}
        </Button>
        {inline && (
          <>
            <p className="text-muted-foreground text-xs">
              {inline.source
                .filter((segment) => segment.kind === "variable")
                .map(
                  (segment) =>
                    variables.find((variable) => variable.id === segment.variableId)?.key,
                )
                .filter(Boolean)
                .join(", ")}
            </p>
            <Button
              size="sm"
              variant="outline"
              onClick={() => run(() => engine.template.removeInlineTextBinding(inline.id))}
            >
              {en.removeInlineReferences}
            </Button>
          </>
        )}
      </div>
    </Section>
  );
};
