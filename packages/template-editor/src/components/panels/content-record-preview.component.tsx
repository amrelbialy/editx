import type { EditxEngine, TemplateVariable } from "@editx/engine";
import { Section } from "@editx/ui";
import type React from "react";
import { en } from "../../i18n/en";

interface ContentRecordPreviewProps {
  engine: EditxEngine;
  variables: readonly TemplateVariable[];
}

export const ContentRecordPreview: React.FC<ContentRecordPreviewProps> = (props) => {
  const { engine, variables } = props;
  const record = Object.fromEntries(
    variables.map((variable) => [variable.key, variable.currentValue]),
  );
  const report = engine.template.getPreflightReport();

  return (
    <>
      <Section label={en.contentRecord} separator>
        <pre className="overflow-x-auto rounded-md bg-muted p-2 text-xs">
          {JSON.stringify(record, null, 2)}
        </pre>
      </Section>
      <Section label={en.templateValidation} separator>
        {report.ready ? (
          <p className="text-muted-foreground text-xs">{en.templateReady}</p>
        ) : (
          <ul className="flex list-disc flex-col gap-1 pl-4 text-destructive text-xs">
            {report.errors.map((error) => (
              <li key={`${error.key}-${error.code}`}>
                {error.key}: {error.message}
              </li>
            ))}
          </ul>
        )}
      </Section>
    </>
  );
};
