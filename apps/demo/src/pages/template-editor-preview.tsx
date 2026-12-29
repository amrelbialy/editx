import { type EditxEngine, hexToColor } from "@editx/engine";
import { TemplateEditor, type TypefaceSource, UnsplashPlugin } from "@editx/template-editor";
import { Button, defaultDarkTheme } from "@editx/ui";
import { useState } from "react";
import "@editx/template-editor/styles.css";
import { createHostedTemplateCatalog } from "../components/hosted-template-catalog";

const previewPlugins = [new UnsplashPlugin({ apiUrl: "/api/unsplash" })];
const catalogVersion = "2026.12.2";
const previewTemplateCatalog = createHostedTemplateCatalog(
  new URL(
    `https://editxcatalog.blob.core.windows.net/presets/templates/${catalogVersion}/manifest.json`,
  ),
  catalogVersion,
);

const previewTypefaces: readonly TypefaceSource[] = [
  {
    id: "system",
    label: "System typefaces",
    list: () => ({
      items: [
        {
          sourceId: "system",
          id: "serif",
          family: "Georgia",
          faces: [{ id: "regular", weight: "400", style: "normal" }],
        },
      ],
    }),
    resolve: () => ({ fallbackFamily: "Georgia" }),
  },
];

export default function TemplateEditorPreview() {
  const [engine, setEngine] = useState<EditxEngine | null>(null);
  const [dark, setDark] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const editPage = (action: (engine: EditxEngine, page: number) => void) => {
    try {
      const page = engine?.scene.getCurrentPage();
      if (!engine || page == null) throw new Error("No active page.");
      action(engine, page);
      setError(null);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause));
    }
  };
  const setBackground = (hex: string) =>
    editPage((engine, page) =>
      engine.scene.setPageProperties(page, { backgroundColor: hexToColor(hex) }),
    );

  return (
    <main className="mx-auto flex max-w-6xl flex-col gap-3 p-3">
      <header className="flex flex-col gap-1.5">
        <h1 className="text-xl font-semibold">Template editor preview</h1>
        <p className="text-sm">
          Open Templates in the editor dock to browse editable social posts, editorial designs,
          photo templates, or the three-page Social Post Collection.
        </p>
      </header>
      <div className="flex flex-wrap gap-2">
        <Button
          variant="outline"
          disabled={!engine}
          onClick={() =>
            editPage((engine, page) =>
              engine.block.addText(page, 180, 300, 720, 160, "Template preview"),
            )
          }
        >
          Add text layer
        </Button>
        <Button variant="outline" disabled={!engine} onClick={() => setBackground("#FBCB92")}>
          Peach page
        </Button>
        <Button variant="outline" disabled={!engine} onClick={() => setBackground("#A7DCD1")}>
          Mint page
        </Button>
        <Button variant="outline" aria-pressed={dark} onClick={() => setDark(!dark)}>
          Dark editor theme
        </Button>
      </div>
      {error && <p role="alert">{error}</p>}
      <div className="h-[70dvh] min-h-80 overflow-hidden rounded-lg border">
        <TemplateEditor
          plugins={previewPlugins}
          templateCatalog={previewTemplateCatalog}
          theme={dark ? { colors: defaultDarkTheme } : undefined}
          typefaceSources={previewTypefaces}
          onReady={({ engine }) => setEngine(engine)}
        />
      </div>
    </main>
  );
}
