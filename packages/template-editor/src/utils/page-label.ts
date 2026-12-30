import { en } from "../i18n/en";

export function readPageLabel(id: number, index: number, name: string) {
  const ordinalLabel = en.pageName(index + 1);
  return { ordinalLabel, name: !name || name === `page-${id}` ? ordinalLabel : name };
}
