import type { EditxEngine } from "@editx/engine";
import { useEffect } from "react";
import "../src/styles.css";
import { TemplateEditor } from "../src/template-editor";
import type { AssetSource, TypefaceSource } from "../src/template-editor.types";

declare global {
  interface Window {
    __templateFeatureEngine?: EditxEngine;
    __templateResolvedAssets?: string[];
  }
}

const pixel = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAA" +
  "DElEQVR42mNk+M/wHwAF/gL+X2NDWQAAAABJRU5ErkJggg==";

const assetSources: readonly AssetSource[] = [
  {
    id: "catalog",
    label: "Catalog",
    list: () => ({ items: [{ id: "hero", label: "Hero", width: 400, height: 300 }] }),
    resolve: (reference) => {
      window.__templateResolvedAssets = [...(window.__templateResolvedAssets ?? []), reference.assetId];
      return { url: pixel };
    },
    upload: () => ({ id: "uploaded", label: "Uploaded", width: 100, height: 100 }),
  },
];

const testTypeface = (id: string, family: string) => ({
  sourceId: "ignored",
  id,
  family,
  faces: [{ id: "regular", weight: "400", style: "normal" }],
});
const firstTypefacePage = [
  testTypeface("inter", "Inter"),
  ...Array.from({ length: 24 }, (_, index) => testTypeface(`font-${index}`, `Font ${index}`)),
];
const secondTypefacePage = [testTypeface("poppins", "Poppins")];
const typefaceSources: readonly TypefaceSource[] = [
  {
    id: "fonts",
    label: "Fonts",
    list: ({ query, cursor }) => {
      if (query) {
        return {
          items: [...firstTypefacePage, ...secondTypefacePage].filter(({ family }) =>
            family.toLowerCase().includes(query.toLowerCase()),
          ),
        };
      }
      return cursor
        ? { items: secondTypefacePage }
        : { items: firstTypefacePage, nextCursor: "second-page" };
    },
    resolve: () => ({ fallbackFamily: "Arial" }),
  },
];

export function F7F8Fixture() {
  useEffect(
    () => () => {
      delete window.__templateFeatureEngine;
      delete window.__templateResolvedAssets;
    },
    [],
  );
  return (
    <div style={{ width: 800, height: 640 }}>
      <TemplateEditor
        assetSources={assetSources}
        typefaceSources={typefaceSources}
        onReady={({ engine }) => {
          window.__templateFeatureEngine = engine;
        }}
      />
    </div>
  );
}
