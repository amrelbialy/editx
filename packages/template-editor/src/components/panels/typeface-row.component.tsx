import type {
  EditxEngine,
  FontFaceLease,
  FontFaceReference,
  TypefaceDefinition,
} from "@editx/engine";
import { Button, cn, IconButton } from "@editx/ui";
import { Check, ChevronRight } from "lucide-react";
import type React from "react";
import { useEffect, useId, useRef, useState } from "react";
import { en } from "../../i18n/en";
import { fontFaceReferencesEqual } from "../../properties/typeface-utils";
import { fontWeightsEqual } from "../../utils/apply-text-font-toggle";

interface TypefaceRowProps {
  engine: EditxEngine;
  family: string;
  definition?: TypefaceDefinition;
  selected: boolean;
  selectedFace?: FontFaceReference;
  fontWeight?: string;
  fontStyle?: string;
  onSelect: (reference?: FontFaceReference) => void;
}

export const TypefaceRow: React.FC<TypefaceRowProps> = (props) => {
  const { engine, family, definition, selected, selectedFace, fontWeight, fontStyle, onSelect } =
    props;
  const rowRef = useRef<HTMLDivElement>(null);

  const defaultFace =
    definition?.faces.find(({ weight, style }) => weight === "400" && style === "normal") ??
    definition?.faces[0];
  const sourceId = definition?.sourceId;
  const typefaceId = definition?.id;
  const faceId = defaultFace?.id;
  const matchingFace = definition?.faces.find(
    ({ weight, style }) =>
      fontWeightsEqual(weight, fontWeight ?? "normal") && style === (fontStyle ?? "normal"),
  );
  const chosenFaceId = (selected ? selectedFace?.faceId : matchingFace?.id) ?? faceId;
  const expandable = !!definition && definition.faces.length > 1;
  const stylesId = useId();

  const [preview, setPreview] = useState<{ family?: string; error?: string }>({});
  const [expanded, setExpanded] = useState(selected);
  const [seen, setSeen] = useState(() => typeof IntersectionObserver === "undefined");

  useEffect(() => {
    if (selected) setExpanded(true);
  }, [selected]);

  useEffect(() => {
    const row = rowRef.current;
    if (!row || !faceId || seen) return;
    const observer = new IntersectionObserver((entries) => {
      if (entries.some(({ isIntersecting }) => isIntersecting)) {
        setSeen(true);
        observer.disconnect();
      }
    });
    observer.observe(row);
    return () => observer.disconnect();
  }, [faceId, seen]);

  useEffect(() => {
    if (!seen || !definition || !sourceId || !typefaceId || !faceId) return;
    let active = true;
    let lease: FontFaceLease | undefined;
    void Promise.resolve()
      .then(() => {
        if (!active) return;
        if (!engine.typeface.get(sourceId, typefaceId)) engine.typeface.register(definition);
        return engine.typeface.acquire({ sourceId, typefaceId, faceId });
      })
      .then((result) => {
        if (!result) return;
        if (!active) {
          result.release();
          return;
        }
        lease = result;
        setPreview({ family: result.family });
      })
      .catch((error: unknown) => {
        if (active) setPreview({ error: error instanceof Error ? error.message : String(error) });
      });
    return () => {
      active = false;
      lease?.release();
    };
  }, [engine, definition, sourceId, typefaceId, faceId, seen]);

  return (
    <div ref={rowRef} className="flex flex-col">
      <div className="flex items-center gap-1">
        {expandable ? (
          <IconButton
            label={en.toggleTypefaceStyles(family)}
            icon={
              <ChevronRight
                className={cn("h-4 w-4 transition-transform", expanded && "rotate-90")}
              />
            }
            variant="ghost"
            className="h-7 w-7 shrink-0"
            aria-expanded={expanded}
            aria-controls={stylesId}
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => setExpanded((value) => !value)}
          />
        ) : (
          <span aria-hidden className="w-7 shrink-0" />
        )}
        <Button
          variant={selected ? "secondary" : "ghost"}
          aria-pressed={selected}
          className="h-8 min-w-0 flex-1 justify-start px-2"
          onMouseDown={(event) => event.preventDefault()}
          onClick={() =>
            onSelect(
              sourceId && typefaceId && chosenFaceId
                ? { sourceId, typefaceId, faceId: chosenFaceId }
                : undefined,
            )
          }
        >
          <span className="truncate" style={{ fontFamily: preview.family ?? family }}>
            {family}
          </span>
          {selected && <Check className="ml-auto h-4 w-4 shrink-0" />}
        </Button>
      </div>
      {expandable && expanded && (
        <fieldset
          id={stylesId}
          aria-label={`${family} ${en.typefaceStyles}`}
          className="m-0 flex min-w-0 flex-col gap-0.5 border-0 py-1 pr-0 pl-8"
        >
          {sortFaces(definition.faces).map((face) => {
            const reference = {
              sourceId: definition.sourceId,
              typefaceId: definition.id,
              faceId: face.id,
            };
            const active = fontFaceReferencesEqual(reference, selectedFace);
            const label = faceLabel(face.weight, face.style);
            return (
              <Button
                key={face.id}
                variant="ghost"
                aria-label={`${family} ${label}`}
                aria-pressed={active}
                className={cn(
                  "h-8 w-full justify-between border border-transparent px-2 text-sm font-normal text-foreground",
                  active && "border-primary bg-primary/5 text-primary hover:bg-primary/10",
                )}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => onSelect(reference)}
              >
                <span
                  className="truncate"
                  style={{
                    fontFamily: preview.family ?? family,
                    fontWeight: face.weight,
                    fontStyle: face.style,
                  }}
                >
                  {label}
                </span>
                {active && <Check className="h-3.5 w-3.5 shrink-0" />}
              </Button>
            );
          })}
        </fieldset>
      )}
      {preview.error && (
        <p role="status" className="px-2 text-xs text-destructive">
          {preview.error}
        </p>
      )}
    </div>
  );
};

type Face = TypefaceDefinition["faces"][number];

function sortFaces(faces: readonly Face[]) {
  return [...faces].sort(
    (a, b) =>
      Number(a.weight) - Number(b.weight) ||
      Number(a.style === "italic") - Number(b.style === "italic"),
  );
}

function faceLabel(weight: string, style: string) {
  const name = en.fontWeightNames[weight] ?? weight;
  if (style !== "italic") return name;
  return weight === "400" ? en.italic : `${name} ${en.italic}`;
}
