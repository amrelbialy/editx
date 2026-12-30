# @editx/template-editor

Alpha React and vanilla template editor SDK with a Konva-backed canvas.

By default, the editor opens on one empty 1080×1350 portrait page at **Auto-Fit Page** zoom.
Open **Layers** from the icon dock to manage
pages and the active page's layers in one panel. Its **Pages** list adds, switches, and selects pages,
and each page's options menu duplicates, reorders, and deletes it without deleting the last page.
Scroll over the canvas to move through the numbered pages, or select a page in the list to jump
directly to it. The canvas also has an **Add page** button.
Layers are listed front to back, including group members, and stay in sync with canvas selection.
Each layer menu mirrors the canvas toolbar's ordering, duplicate, delete, lock, and applicable
ungroup actions for that row. Visibility remains available beside the menu. Edits go through engine history.

The dock moves to the bottom in narrow editor containers. Only one side panel is open at a time.
The contextual bar follows the selected layer type and exposes text formatting, shape and fill,
image source/crop controls, position, size, rotation, opacity, ordering, grouping, and layer
actions where the engine supports them. It hides when nothing is selected; clicking a page's
background selects the page and shows **Resize** and page **Color**. Like the image editor properties toolbar, it stays compact and groups detailed
controls into popovers. Layer ordering, duplicate, delete, and lock sit in a separate toolbar
next to the selection. Engine capability restrictions disable controls and are explained beside
the bar.
The trailing **Advanced** button opens the side-panel Inspector. Its header shows the selected page
or layer name with an inline rename button. For one selected layer it shows a **Layer** section
(page alignment, rotate and image flip, opacity), a
**Position & Size** sub-view, **Character** typography for text, shape geometry, fill, stroke,
shadow, data binding, and template permissions.
Controls are limited by the selected layer's capabilities; parent restrictions still apply even
if the layer allows an action. Inspector and document settings organize related controls under
section headings with visible field labels. Icon-only layout and alignment options show their
names on hover or keyboard focus.
Fill, Stroke, and Shadow switches sit beside their section headings. Open **Template settings**
from the layer inspector to manage **Data binding** and **Editing permissions** in a separate view.
The info icons beside those headings explain the options on hover or keyboard focus.

Toolbar shortcuts and the Inspector's settings links open the same detail views. Use **Back**
to return to the layer overview. For an image layer or an image-filled shape, open **Crop**
from either place, drag the handles on the canvas or choose an aspect ratio, then apply or
cancel. Drag the handles in place, enter exact crop dimensions, or choose an aspect ratio
preset while the rest of the template stays visible. Crop uses the same Aspect Ratio and
Resize controls as the Image Editor.
Image adjustments and filters are
also available from both places.
The **Document** panel shows **Page Settings** for the active page: its size, display unit, layout
direction, and background. The **Layout** row has vertical and horizontal icons that change how
pages are arranged on the canvas without resizing any page, changing the saved document, or
adding an undo step.
The page background opens the same color picker as layer Fill and Stroke, with hex
entry and preset swatches. **Resize Page** opens a sub-panel with exact dimensions, an
aspect-ratio lock, an **Apply** button, and size presets. The same page settings appear in the
**Inspector** when no layer is selected. Dimensions can be entered in px, in, cm, or mm using a local 96 px/in
conversion; changing the display unit does not edit the document. **Text**, **Shapes**, and **Images** insert
one selected, undoable layer. Text and Shapes use searchable, categorized galleries: each category
previews its presets in a horizontal slider, and **More** opens a focused grid for that category
with a back button, like Templates and Images. Text includes plain styles, rich run styles,
multi-layer combinations, and curved text. Shapes include filled, outlined, gradient, image-filled,
and abstract geometry from the preset catalog. Select a text layer and click its current font in
the toolbar or Character section to open **Typefaces**. **In this file** lists fonts already used
in the document; **All typefaces** lists fonts from the selected catalog. A choice formats the
selected characters during inline editing,
or the entire selected text layer otherwise; it never inserts a new layer.
Changing a typeface keeps the previous font visible while the selected face loads, then switches
directly to the selected face and fades back to full opacity. Cached changes also fade in.
If a layer has no previous font to show, its fallback text dims only after 200 ms of loading.
The effect respects reduced-motion preferences and does not change saved opacity or exports.
In **Images → Image Uploads**, choose **Add File** to insert an image up to 5 MB. If the host
configures an upload source, the editor uses that source. Otherwise, the file is embedded in
the document without being sent to a server.

The editor initializes an `editx-template` document with default metadata before `onReady`, so
the public `engine.template` APIs are immediately available. The **Variables** dock creates,
edits, types, and removes template variables, edits current values, previews the current
key-addressed content record, and reports required variable or image-placeholder validation
errors. These edits are undoable.

The editor starts in **Creator** mode. **Personalize** reduces the dock to content fields and
image placeholders, allows capability-permitted changes to existing layers, and reports required
content errors. **Preview** removes editing chrome and disables canvas selection/manipulation while
keeping zoom and page navigation. Mode changes reuse the same engine and do not clear history.
Use `mode` and `onModeChange` to control the React editor:

```tsx
const [mode, setMode] = useState<"creator" | "personalization" | "preview">("creator");
<TemplateEditor mode={mode} onModeChange={setMode} />;
```

The vanilla instance accepts the same initial `mode` and can be changed without remounting with
`editor.update({ mode: "preview" })`. When `mode` is omitted, the topbar manages modes internally.
These are presentation and interaction policies, not authorization boundaries: a host retaining the
engine handle can still invoke engine commands directly. Final export and its preflight guard are
available in the Save options menu.

## Save, import, and export

The **Save** button calls the host's `onSave` with a synchronous JSON snapshot and document ID.
Without a callback it downloads the design as `.editx.json`; a successful callback does not change
undo history or mark the document clean. `initialDocument` can load a validated `.editx.json`
document or `.editx` archive before `onReady` runs:

```tsx
<TemplateEditor
  initialDocument={{ type: "json", json: storedDesign }}
  onSave={async ({ documentId, json }) => {
    await projects.save(documentId, json);
  }}
/>
```

`initialDocument` is creation-only. Remount the React component to replace its initial document;
the vanilla `update()` method intentionally does not accept it. React and vanilla both accept the
same `onSave` callback.

The **Save options** menu exports design JSON, portable `.editx` archives, or page images in PNG,
JPEG, or WebP. Current-page export downloads one image; selected and all-page exports download an
ordered ZIP. Final image export is blocked until required template content passes preflight.
Portable archive export reviews resources that could not be embedded and requires an explicit
confirmation before downloading a clearly labeled non-portable archive. JSON design export remains
available for drafts. Import accepts `.editx` and `.editx.json`, uses the engine's validated loaders,
and asks before replacing a document with unsaved edits.

## Bind a fill color to a variable

In Creator mode, select a shape with a solid fill and open **Fill → Bind variable**
in the layer inspector. Choose an existing color variable or create one from the
current fill. A bound fill shows the variable name instead of a color control.
**Unlink** keeps the last applied color.

Open **Variables** and expand a row to edit its value or definition. Search by
name, type, or current value, or click the usage count to jump to a linked layer
on any page. **New variable** creates a variable without binding it to a layer.
Gradient stops are not bindable; switching the fill to **Color** replaces the
gradient. Use **Personalize** separately to fill in a template.

The same inspector shortcuts are available for numeric **Opacity** and **Stroke width**,
Boolean **Visibility**, and **Stroke color**. For image layers and shape image fills,
create an Image variable in **Variables**, then bind it next to the image source.
Image placeholders remain in **Template settings**.
In **Page settings**, bind the page background, opacity, or visibility the same way.

To insert a Text variable, enter text editing, place the cursor or select text to
replace, then choose **Insert variable** in the selection toolbar. On a layer already
bound to text variables, use **Template settings** to manage its existing binding.
Rich text and Enum variables do not yet have editor binding targets.

## Template catalog

Pass `templateCatalog` to populate the **Templates** dock panel. The SDK does not bundle a catalog.
The panel shows a scroll-snap preview row per category with compact arrow controls and hidden
native scrollbars. **More** opens that category’s gallery in the
same panel, and **Templates** goes back to the overview. Search shows results across all categories.
Category and search galleries load the next page on scroll when the provider returns a `nextCursor`.
The host owns all catalog content. Categories, search results, thumbnails, and provider state are
UI-only and are never serialized.
Every request receives an `AbortSignal`, and changing the provider refreshes only the panel without
recreating the engine or replacing the current document.

```tsx
<TemplateEditor
  templateCatalog={{
    listCategories: ({ signal }) => templates.categories({ signal }),
    listTemplates: ({ query, categoryId, cursor, limit, signal }) =>
      templates.list({ query, categoryId, cursor, limit, signal }),
    getDocument: ({ templateId, signal }) => templates.document({ templateId, signal }),
  }}
  confirmDocumentReplacement={async (request) =>
    confirm(
      request.reason === "template"
        ? `Open ${request.template.label}?`
        : `Import ${request.fileName}?`,
    )
  }
/>
```

`getDocument` returns either `{ type: "json", json }` or
`{ type: "archive", bytes: Uint8Array }`. The editor retrieves the selected design, then prompts
only when the current document is dirty, and opens it through the engine's validated native
loader. Declined confirmation and retrieval or validation failures preserve the current document.
Success preserves all loaded pages, clears selection and undo/redo history, and resets dirty state.
Without `confirmDocumentReplacement`, the browser confirmation dialog is used. Import uses the
same callback and semantics. Provider and confirmation errors are shown in editor UI and are not
sent to the initialization-only `onError`.

React props and vanilla creation options use the same catalog and confirmation contracts.
`editor.update({ templateCatalog, confirmDocumentReplacement })` updates either option without
recreating the engine. `MaybePromise`, catalog category/item/thumbnail/provider types, and the
discriminated confirmation request types are exported from the package root.

## Text and shape presets

Double-click an editable text layer to type directly on the canvas. Select
characters before using the Character panel to style just that range. Press
**Escape** to finish editing. Inline typing respects the layer's text editing
and content replacement permissions and does not overwrite read-only bindings.
Character formatting follows the style permission.

The **Text** and **Shapes** panels load the same versioned, Editx-hosted preset catalog as the
image editor. Pass `presetCatalog` to pin a different version or to stay offline:

```tsx
<TemplateEditor
  presetCatalog={{
    source: {
      type: "remote",
      version: "2026.12.4",
      manifestUrl: "https://editxcatalog.blob.core.windows.net/presets/2026.12.4/manifest.json",
    },
  }}
/>

// Offline: use only the small built-in preset set.
<TemplateEditor presetCatalog={{ source: { type: "bundled" } }} />
```

Remote catalogs use schema v2. Rich text cards link to `.editx-fragment.json`
files; on selection, the editor loads the saved editable layers into the current
page as one undoable action. Shapes and simple one-block text styles stay as
recipes in the manifest. Remote rich-text recipes and v1 catalogs are not
supported. To use your own rich text presets, host a versioned v2 manifest with
`fragmentUrl` entries and pass it as the remote `presetCatalog.source`.

Remote manifest URLs must be http(s) and include the exact version in their path; `latest` is
rejected. The manifest is fetched once per page and shared by all editors. The panels show a
skeleton while it loads and silently fall back to the built-in presets if the request or
validation fails. Invalid presets are skipped individually. Each thumbnail shows its own skeleton
and, if the image cannot load, a placeholder with the preset name so it remains insertable.

For one selected layer, **Template settings → Data binding** binds compatible color, number,
boolean, image, and text properties to variables. **Whole-field text** replaces all authored text
from one text variable; **Inline variable references** instead preserve authored runs and append
references within that text source. Image layers and image-filled graphics also expose placeholder
policy for accepted MIME types, minimum pixel dimensions, required state, replacement, and crop
permissions. Binding, unbinding, inline-source, and placeholder changes use the public
`engine.template` command-backed APIs.

When adding controls, compare the image editor's layout and interactions first. Keep primary
actions on one compact row, move detailed controls into popovers or panels, and flag intentional
differences and duplicated behavior. In browser tests, open popovers from the toolbar, then
find their portaled contents from the mounted editor root or page, not inside the toolbar.
Verify the edit through the engine and check the toolbar in a narrow editor container.

## Install

React 19.2 and React DOM 19.2 are peer dependencies. Konva is installed as a runtime dependency.

```bash
pnpm add @editx/template-editor react react-dom
```

Import the package stylesheet once and give the editor a height:

```css
@import "tailwindcss";
@import "@editx/template-editor/styles.css";
```

## React

```tsx
import { TemplateEditor } from "@editx/template-editor";
import "@editx/template-editor/styles.css";

export function App() {
  return (
    <TemplateEditor
      assetSources={[
        {
          id: "media",
          label: "Media",
          list: ({ query, signal }) => media.list({ query, signal }),
          resolve: (reference, signal, context) =>
            media.resolve(reference, signal, context),
          upload: (file, signal) => media.upload(file, signal),
        },
      ]}
      typefaceSources={[
        {
          id: "brand-fonts",
          label: "Brand fonts",
          list: ({ query, cursor, signal }) => fonts.list({ query, cursor, signal }),
          resolve: (reference, signal, context) =>
            fonts.resolve(reference, signal, context),
        },
      ]}
      style={{ minHeight: 480 }}
      theme={{
        colors: { primary: "rebeccapurple" },
        borderRadius: "0.75rem",
      }}
      onReady={({ engine }) => {
        console.info(engine.scene.getCurrentPage());
      }}
      onError={(error) => {
        console.error("Template editor initialization failed", error);
      }}
    />
  );
}
```

`assetSources` and `typefaceSources` are optional in both React and vanilla mounts. Each source
has a stable `id`, display `label`, abortable `list` function, and the corresponding public engine
resolver. Asset sources may also provide abortable `upload`. Catalog requests receive `query`,
optional `cursor`, and `signal`; list failures and empty results are shown in the panel. The editor
dispatches resolution by `sourceId`, stores image and font references rather than resolved URLs,
and aborts stale catalog or upload work. Source IDs must therefore remain stable for the lifetime
of saved designs.

When `typefaceSources` is omitted, Typefaces uses the
[versioned Editx catalog](https://editxcatalog.blob.core.windows.net/presets/typefaces/2/manifest.json)
of 300 families. Search covers the full catalog, and scrolling to the end loads the next page.
The browser downloads Latin WOFF2 files from version-pinned Fontsource packages on jsDelivr
as rows come into view or fonts are used in the document. Other scripts may fall back to
another font. Provide your own sources to replace the default catalog, or pass
`typefaceSources={[]}` to show only fonts already used in the file.

The checked-in catalog snapshot was generated with
`node packages/template-editor/catalogs/typefaces/generate-v2.mjs`. Keep published manifests
immutable: expand the catalog under a new version and retain the published face IDs and
package versions for saved documents.

The Images panel opens to an overview with scroll-snap preview rows and compact arrow controls.
**More** opens a source's two-column photo gallery. In that gallery, scrolling to the end loads the
next page
without removing existing photos. Search stays visible in both views.

### Plugins

`plugins` installs integrations using the engine's shared `EditorPlugin` contract. Each plugin has a
stable `id` and an `install(context)` method. The editor creates the engine, registers host
`assetSources`, then runs install methods once, sequentially, before the initial document loads.
Install methods may be asynchronous, but should only register capabilities; fetch catalog data
when the panel needs it. Duplicate plugin IDs or source IDs fail editor setup, because saved
documents resolve assets by source ID. Changing the plugins prop after mount does not reinstall
plugins.

```ts
import type { EditorPlugin, EditorPluginContext } from "@editx/template-editor";

class BrandLibraryPlugin implements EditorPlugin {
  readonly id = "acme.brand-library";

  install({ asset }: EditorPluginContext) {
    asset.addSource({ kind: "image", ...brandAssetSource });
  }
}
```

The context exposes `asset`, the engine's asset source registry (`engine.asset`):

| Method | Purpose |
|---|---|
| `addSource(source)` | Register a source. `kind: "image"` sources appear in Images and personalization image replacement |
| `removeSource(id)` | Unregister a source |
| `getSource(id)` / `getSources(kind?)` | Look up registered sources |
| `list(sourceId, request)` | Query a source's catalog |
| `onSourcesChanged(listener)` | Subscribe to registrations; returns an unsubscribe function |

Registered image sources also resolve saved `{ sourceId, assetId }` image references, taking
precedence over a fallback image resolver. Errors are `AssetError` instances with a `code`
(`INVALID_SOURCE`, `DUPLICATE_SOURCE`, `UNKNOWN_SOURCE`, `DISPOSED`). Plugins do not receive the
UI; future source kinds (for example text/shape catalogs) extend the same installation pattern.

### Unsplash plugin

`UnsplashPlugin` is the first built-in plugin. It adds an Unsplash image source backed by your
server-side proxy:

```tsx
import { TemplateEditor, UnsplashPlugin } from "@editx/template-editor";

const plugins = [new UnsplashPlugin({ apiUrl: "/api/unsplash" })];

<TemplateEditor plugins={plugins} />;
```

Create plugin instances once (outside render or in `useMemo`). The plugin registers a source with
ID `"unsplash"` by default, so documents saved with the lower-level `createUnsplashAssetSource`
keep resolving. Pass `id` only to match documents saved with a custom source ID.
`createUnsplashAssetSource` remains available for apps that compose `assetSources` directly; do
not register it and the plugin with the same ID.
Keep the Unsplash access key on your server; do not call Unsplash with a secret from the browser.
The configured API URL must provide `GET /search?query=&page=` returning Unsplash's search
response, `GET /photos/:id` returning `{ "url": "<hotlinked regular image URL>" }`, and
`POST /photos/:id/use` that looks up `download_location` and calls it on Unsplash. The source
calls the use route only when a user selects a photo, not when a saved document renders it.
Search results keep photographer attribution and link to the photographer's Unsplash profile.
Unsplash images remain hotlinked and therefore are not embedded into portable `.editx` archives.
The demo includes a development-only proxy for these routes. Copy `apps/demo/unsplash.env.example` to
`apps/demo/.env.local` and set `UNSPLASH_ACCESS_KEY`; production apps must implement equivalent
routes on their own server.

`onReady` runs after the renderer and either the default page or a validated `initialDocument` are
initialized and history is cleared.
Consequently, undo and redo are initially unavailable. The zoom percentage follows engine zoom
notifications. Open the Zoom menu for presets, zoom in/out, and fit-to-page actions. While focus
is in the editor (outside editable fields and menus), use Ctrl/Command+Z to undo, Ctrl/Command+Shift+Z
or Ctrl/Command+Y to redo, Ctrl/Command+D to duplicate selected layers, Delete/Backspace to delete
them, `+`/`-` to zoom, and `0` to fit the page.

The component preserves the F1 lifecycle contract:

- It creates and owns the engine. Do not dispose the engine received by `onReady`; unmounting
  disposes it exactly once, and retained handles must not be used afterward.
- Changing callback props does not recreate the engine or repeat `onReady`. The latest callback is
  used while initialization is pending.
- Initialization failures are normalized to `Error`, shown in the error surface, and passed to
  `onError`. A failed engine is disposed before the callback.
- Consumer callback errors are isolated. Unmounting while initialization is pending suppresses
  late callbacks and disposes any late engine result.

The Konva canvas owns its viewport sizing. It can initialize in a zero-sized or hidden container
and will fit when the engine's existing resize observer later sees a visible size.

## Vanilla

```ts
import { createTemplateEditor } from "@editx/template-editor/vanilla";
import "@editx/template-editor/styles.css";

const editor = createTemplateEditor("#editor", {
  theme: { colors: { primary: "rebeccapurple" } },
  onReady: ({ engine }) => console.info(engine.scene.getCurrentPage()),
});

editor.engine; // null until ready
editor.destroy(); // Idempotent; engine becomes null immediately
```

The target can be an `HTMLElement` or a CSS selector. Invalid selectors, missing targets, and
non-element targets throw synchronously. `destroy()` unmounts React; lifecycle cleanup owns engine
disposal, including when initialization is pending. Repeated calls are no-ops. Do not use an engine
handle retained from `onReady` after destruction.

## Theme contract

`theme` accepts shared `ThemeOptions` from `@editx/ui`: optional semantic `colors`,
`borderRadius`, and `fontFamily`. Missing colors use `defaultLightTheme`; the other defaults are
`0.5rem` and `Inter, system-ui, sans-serif`. Pass partial color overrides, or pass
`defaultDarkTheme` as `colors` for the shared dark palette. The related `ThemeColorKey`,
`ThemeValues`, and `ThemeOptions` types are re-exported from this package. `@editx/ui` exports both
default palettes and `themeToCssVariables` for other portable UI surfaces.

The shared `@editx/ui/styles.css` remains a token mapping only. Template-editor resets and layout
are scoped to `.te-theme` and `.te-mount`. The template-editor stylesheet imports the shared UI
stylesheet, so consumers should not import `@editx/ui/styles.css` separately.

## Public exports

| Entry point | Exports |
|---|---|
| `@editx/template-editor` | `TemplateEditor`, `EditxEngine`, `UnsplashPlugin`, `createUnsplashAssetSource`, `TemplateFileFormats`, component/lifecycle, `EditorPlugin`, `EditorPluginContext`, `ImageAssetSource`, `ImageAssetItem`, template catalog, replacement confirmation, source registry, mode, and shared theme types |
| `@editx/template-editor/formats` | `templateFileFormats`, the built-in browser converter for editable PPTX and SVG import and export |
| `@editx/template-editor/vanilla` | `createTemplateEditor`, `CreateTemplateEditorOptions`, and `TemplateEditorInstance` (`update()` supports partial options) |
| `@editx/template-editor/styles.css` | Shared token mappings and scoped template-editor styles |

## PPTX, SVG, and PDF

The browser converter ships with the SDK but is not loaded by the default entry point.
Enable it with the `fileFormats` option:

```tsx
import { TemplateEditor } from "@editx/template-editor";
import { templateFileFormats } from "@editx/template-editor/formats";

<TemplateEditor fileFormats={templateFileFormats} />;
```

The converter returns fidelity warnings with each result.
Custom converters can implement the same `TemplateFileFormats` interface. When a converter
is configured, **Save options** lists **Export PDF**, **Export PPTX**, and **Export current page as SVG** alongside
image exports, with **Import PPTX or SVG** in the import group. Supported text, solid shapes, and
embedded PNG and JPEG images become editable objects in a native Editx template. PPTX exports all pages with a common
size; SVG exports the current page. After conversion, **View warnings** opens the fidelity
report in **Document**, where you can dismiss warnings individually or all at once without
changing the design. Use `.editx` for a native round trip.

SVG import keeps supported nested groups, translations, rotations, and positive scales editable.
Supported shape gradients and presentation-attribute text spans remain editable; filters, CSS
styling, arbitrary gradient geometry, and independently positioned text spans are not fully
preserved. Embedded fonts are not imported. SVG export keeps supported groups, gradients, and
single-line text spans, but does not retain template bindings or image-placeholder behavior.

When visual fidelity matters more than editability, choose **Import SVG as image**. This explicit
option imports a self-contained SVG as one PNG layer and reports the loss of editability.
It supports local filters and embedded PNG/JPEG images; it rejects linked resources, scripts,
inline styles, and SVGs over 4096 pixels per side. Editable import remains the default. Both SVG
import modes enforce file, tree depth, and node limits. Hosts can implement the optional
`importSvgAsImage` adapter method to expose this option.

PPTX import preserves supported polygon picture masks as editable shapes with replaceable
image fills. PPTX export preserves supported polygon masks with centered cover or crop
fills as native PowerPoint freeforms with picture fills. SVG uses clip paths with the original
embedded raster; Editx re-imports its SVG photo masks as editable paths with replaceable fills.
PPTX import preserves group rotation on the imported layers but flattens the hierarchy.
Simple embedded SVG illustrations in rectangular frames can import as editable solid vector
shapes. Closed paths made of straight lines and cubic curves can round-trip as SVG paths
and native PPTX freeforms. Even-odd fills use nonzero winding with a warning; path outlines
and other unsupported path styling are not retained.
Solid theme colors resolve through the slide's layout and master. Unsupported theme color
adjustments are reported and use the base color when available.
Solid outlines on rectangles and ellipses retain their editable color and width through
PPTX import and export. Dashed or compound outlines and effects are reported as unsupported.
Rectangular picture crops stay editable on native image layers and round-trip through
PPTX and Editx-generated SVG, including crop frames that extend beyond the photo.
Top-aligned text uses a font-based vertical offset and retains fixed line spacing when
all paragraphs share the same spacing and font size. Embedded fonts are not imported.
The report flags mask crops that need uniform scaling or otherwise cannot be reproduced exactly.

**Export PDF** downloads the current page or all pages in document order as one PDF, keeping each
page's dimensions (96 design pixels per inch). Supported paths and solid shapes stay vector;
simple text in supported standard fonts stays selectable. If a page uses unsupported features
such as wrapped or richly styled text, a custom font, or a group, the canvas renderer renders that
page as an image and the fidelity report identifies the fallback. Other pages can remain vector.
This is regular PDF, not PDF/X. The built-in converter implements the optional `exportPdf` method
on `TemplateFileFormats`; hosts with custom converters can provide their own implementation.

## Local preview

Run `pnpm --filter demo dev` from the workspace root and open
<http://localhost:4000/playground/template-editor>. Open **Templates** in the dock to browse the
demo catalog, including an editorial, a sale story, and an event flyer under **Editorial & promos**.
Under **Photo templates**, **City Layers** is a fashion editorial and **Postcard from Algarve**
has an editable front and back. **Bright Path Workshop** layers a transparent speaker cut-out over
editable vector shapes, a highlighted headline, and a pill button. Each template embeds its
replaceable photograph in the `.editx` document archive.
Photography: [Brandon Atchison](https://unsplash.com/photos/J8Xkf-NEM8k),
[Mo](https://unsplash.com/photos/9yxE9Xet3IU), and
[WOCinTech Chat](https://unsplash.com/photos/50TkCaP8M3A), under the
[Unsplash License](https://unsplash.com/license).
The **Social Post Collection** opens three editable pages. Use the Layers panel's Pages list and color buttons
to try undoable page edits. This route is development-only.

The preview pins a versioned, public template catalog in Azure Blob Storage. Browsing reads one
manifest; selecting a template downloads its editable `.editx` archive.

To add a template, save an `.editx` archive to
`apps/demo/catalog/templates/documents/<id>.editx` and its preview to
`apps/demo/catalog/templates/thumbnails/<id>.svg` or `.webp`. Add its stable ID, category ID,
thumbnail extension, width, and height to `catalog.json`. The display name, description, and tags
come from the archive's template metadata.

Build a new catalog version with `pnpm --filter demo build:template-catalog <version>`. Upload
the `.editx` documents and thumbnails from `dist/template-catalog/<version>/` to a new version
prefix, then upload `manifest.json` last. Set the archive content type to
`application/vnd.editx+zip`, JSON to `application/json`, and thumbnails to their image types.
Serve the files with browser CORS and
`Cache-Control: public, max-age=31536000, immutable`. Verify the public URLs before updating the
preview's version pin. Never overwrite an existing version.

The source files are `.editx` archives in `apps/demo/catalog/templates/`,
with one `catalog.json` mapping their stable IDs to categories and preview files. The publisher
reads each design's name, description, and tags from its archive metadata; thumbnails and
categories are maintained alongside the archives. It validates each archive and writes the
versioned upload directory. Current sample archives use their browser font fallbacks
(Arial and Georgia); add a typeface source if a published design requires guaranteed typography.
Upload the `.editx` documents with `Content-Type: application/vnd.editx+zip` and thumbnails
first, then
`manifest.json` last. The preview fetches the archive only when a template is selected.

Template cards show a skeleton while their preview image loads. If the image fails, the
preview shows a placeholder icon and the name remains selectable. Image library and search
results use the same skeleton and placeholder. Opening still requires the editable
document to be available.
