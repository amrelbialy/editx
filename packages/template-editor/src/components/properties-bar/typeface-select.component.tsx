import type {
  EditxEngine,
  FontFaceLease,
  FontFaceReference,
  TypefaceDefinition,
} from "@editx/engine";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@editx/ui";
import type React from "react";
import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "../../properties/i18n-context";
import { fontFaceReferencesEqual, referenceKey } from "../../properties/typeface-utils";

export interface TypefaceSelectProps {
  engine: EditxEngine;
  fontFamilies: readonly string[];
  fontFaces: readonly FontFaceReference[];
  definitions: readonly TypefaceDefinition[];
  fontFamily: string;
  fontFace?: FontFaceReference;
  className?: string;
  onFontFamily: (family: string) => void;
  onFontFace: (reference: FontFaceReference) => void;
}

export const TypefaceSelect: React.FC<TypefaceSelectProps> = (props) => {
  const {
    engine,
    fontFamilies,
    fontFaces,
    definitions,
    fontFamily,
    fontFace,
    className,
    onFontFamily,
    onFontFace,
  } = props;

  const { t } = useTranslation();
  const [, refresh] = useState(0);
  const entries = useMemo(
    () =>
      fontFaces.map((reference) => ({
        reference,
        value: faceValue(reference),
        label: faceLabel(definitions, reference),
      })),
    [fontFaces, definitions],
  );
  const selectedEntry = entries.find((entry) => fontFaceReferencesEqual(entry.reference, fontFace));
  const familyOptions = fontFamilies.includes(fontFamily)
    ? fontFamilies
    : [fontFamily, ...fontFamilies];
  const value = fontFace ? (selectedEntry?.value ?? faceValue(fontFace)) : familyValue(fontFamily);

  useEffect(() => {
    let active = true;
    const leases: FontFaceLease[] = [];
    queueMicrotask(() => {
      if (!active) return;
      for (const { reference } of entries) {
        void engine.typeface
          .acquire(reference)
          .then((lease) => {
            if (active) {
              leases.push(lease);
              refresh((current) => current + 1);
            } else {
              lease.release();
            }
          })
          .catch(() => {
            if (active) refresh((current) => current + 1);
          });
      }
      refresh((current) => current + 1);
    });
    return () => {
      active = false;
      for (const lease of leases) lease.release();
    };
  }, [engine, entries]);

  const handleChange = (next: string) => {
    const exact = entries.find((entry) => entry.value === next);
    if (exact) {
      onFontFace(exact.reference);
      return;
    }
    if (next.startsWith("family:")) onFontFamily(decodeURIComponent(next.slice(7)));
  };

  const renderFace = (reference: FontFaceReference, label: string, unlisted = false) => {
    const state = engine.typeface.getState(reference);
    const missing = unlisted || !findFace(definitions, reference) || state.status === "error";
    const suffix = missing
      ? ` — ${t("font.missing")}`
      : state.status === "loading"
        ? ` — ${t("font.loading")}`
        : "";
    return `${label}${suffix}`;
  };

  return (
    <Select value={value} onValueChange={handleChange}>
      <SelectTrigger className={className} aria-label={t("font.picker")}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {fontFace && !selectedEntry && (
          <SelectItem value={faceValue(fontFace)}>
            {renderFace(fontFace, faceLabel(definitions, fontFace), true)}
          </SelectItem>
        )}
        {entries.map((entry) => (
          <SelectItem key={referenceKey(entry.reference)} value={entry.value}>
            {renderFace(entry.reference, entry.label)}
          </SelectItem>
        ))}
        {familyOptions.map((family) => (
          <SelectItem key={familyValue(family)} value={familyValue(family)}>
            <span style={{ fontFamily }}>{family}</span>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
};

function findFace(definitions: readonly TypefaceDefinition[], reference: FontFaceReference) {
  const definition = definitions.find(
    (item) => item.sourceId === reference.sourceId && item.id === reference.typefaceId,
  );
  return definition?.faces.find((face) => face.id === reference.faceId);
}

function faceLabel(
  definitions: readonly TypefaceDefinition[],
  reference: FontFaceReference,
): string {
  const definition = definitions.find(
    (item) => item.sourceId === reference.sourceId && item.id === reference.typefaceId,
  );
  const face = definition?.faces.find((item) => item.id === reference.faceId);
  return definition && face
    ? `${definition.family} ${face.weight} ${face.style}`
    : `${reference.typefaceId} ${reference.faceId}`;
}

function faceValue(reference: FontFaceReference): string {
  return `face:${encodeURIComponent(reference.sourceId)}/${encodeURIComponent(
    reference.typefaceId,
  )}/${encodeURIComponent(reference.faceId)}`;
}

function familyValue(family: string): string {
  return `family:${encodeURIComponent(family)}`;
}
