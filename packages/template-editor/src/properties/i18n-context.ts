import { en, type TranslationKey } from "./translations/en";

const dictionary = en as Record<string, string>;

function t(key: TranslationKey, fallback?: string): string {
  return dictionary[key] ?? fallback ?? key;
}

/** Dictionary lookup for the property panels ported from the image editor. */
export function useTranslation() {
  return { locale: "en", t };
}
