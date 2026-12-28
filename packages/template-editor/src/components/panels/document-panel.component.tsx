import type { ComponentProps } from "react";
import { en } from "../../i18n/en";
import { PagePropertiesFields } from "./page-properties-fields.component";

export function DocumentPanel(props: ComponentProps<typeof PagePropertiesFields>) {
  return (
    <section aria-label={en.document} className="p-3">
      <PagePropertiesFields {...props} />
    </section>
  );
}
