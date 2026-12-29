<div align="center">

# @editx/engine

### Headless, framework-agnostic block engine for building image & creative editors.

Command-pattern undo/redo, Konva 10 renderer, and a lifecycle EventAPI — the core that powers [`@editx/image-editor`](https://www.npmjs.com/package/@editx/image-editor).

**Pure TypeScript, zero UI-framework dependency** — bring it to React, Vue, Svelte, vanilla JS, or no framework at all.

[![npm version](https://img.shields.io/npm/v/@editx/engine.svg)](https://www.npmjs.com/package/@editx/engine)
[![npm downloads](https://img.shields.io/npm/dm/@editx/engine.svg)](https://www.npmjs.com/package/@editx/engine)
[![license](https://img.shields.io/npm/l/@editx/engine.svg)](https://github.com/amrelbialy/editx/blob/main/LICENSE)

[**Documentation**](https://editx-sdk.vercel.app/docs/engine/overview) · [**GitHub**](https://github.com/amrelbialy/editx)

</div>

---

Part of the [Editx](https://github.com/amrelbialy/editx) monorepo.

## Installation

```bash
pnpm add @editx/engine
```


### Peer Dependencies

| Package | Version | Required |
|---------|---------|----------|
| `konva` | `^10.0.0` | Optional — only needed if using the Konva renderer |

## Usage

```ts
import { EditxEngine, IMAGE_SRC } from "@editx/engine";

const engine = new EditxEngine();

// Create a scene — this also creates the first page
await engine.scene.create({ width: 1080, height: 1080 });
const page = engine.scene.getCurrentPage();

// Add an image block to the page
if (page !== null) {
  const image = engine.block.create("image");
  engine.block.setString(image, IMAGE_SRC, "/photo.jpg");
  engine.block.appendChild(page, image);
}
```

### Konva Renderer

To render to a canvas, use the `/konva` subpath. The `createEngine` helper returns an `EditxEngine` with a Konva renderer already attached to your DOM container:

```ts
import { createEngine } from "@editx/engine/konva";

const engine = await createEngine({
  container: document.getElementById("stage")!,
});
```

For advanced setups you can construct the adapter yourself with `KonvaRendererAdapter` and pass it to `new EditxEngine({ renderer })`.

## Key Concepts

- **Blocks** — Everything is a block: pages, images, text, shapes. Each block has typed properties.
- **Command Pattern** — All mutations go through commands, enabling full undo/redo history.
- **EventAPI** — Subscribe to block lifecycle events (`created`, `updated`, `destroyed`).
- **Viewport & transform callbacks** — Typed subscriptions for viewport/interaction: `onZoomChanged`, `onPanChanged`, and the live (pre-commit) `onBlockTransform`. Camera zoom/pan is always clamped (`MIN_ZOOM`–`MAX_ZOOM`).
- **Properties** — Typed property keys (`POSITION_X`, `SIZE_WIDTH`, `FILL_COLOR`, etc.) for reading/writing block state.

### Temporarily disabling canvas interactions

Render-only experiences can disable pointer selection, block dragging/transforms, crop gestures,
group entry, and double-click editing without blocking viewport zoom or page navigation:

```ts
engine.editor.setCanvasInteractionEnabled(false);
// Restore canvas selection and manipulation:
engine.editor.setCanvasInteractionEnabled(true);
```

Disabling interactions cancels an active crop, stops an in-progress canvas transform, and clears
selection and group context. This is a renderer interaction setting, not a document capability or
authorization boundary; direct engine commands remain callable by the host.

### Native document persistence

Use `engine.document` for new editable project storage:

```ts
const json = engine.document.saveToString();
await engine.document.loadFromString(json);
const id = engine.document.getId();
const metadata = engine.document.getMetadata();
const properties = engine.document.getProperties();
```

The JSON envelope is `{ kind: "editx-document", schemaVersion: 1, id, metadata,
scene: { rootSceneId, blocks } }`. It preserves complete authored block state,
including visibility, but excludes active-page/scene navigation, selection, camera,
page-view mode, edit sessions, and export targets. Native loading activates the
root's first page. Identity is stable across saves and canonical loads;
metadata is JSON-only, read-only, and returned as a deeply frozen defensive snapshot.
`scene.create()` retains identity/metadata while establishing the authored root.

Templates use a distinct `{ kind: "editx-template", schemaVersion: 8 }` native
envelope with the same `id` and `scene` fields. Convert a document to a template,
or replace all template metadata, through one undoable document-state command:

```ts
engine.document.setProperties({
  kind: "editx-template",
  metadata: {
    name: "Summer card",
    description: "A seasonal greeting",
    tags: ["summer", "card"],
    preview: { sourceId: "catalog", assetId: "preview-42" },
  },
});
```

Template v9 includes ordered typed variables; directional whole-field, property, and image
bindings; one-way inline text bindings; and image placeholders through `engine.template`. Variables have
opaque immutable IDs, unique renameable keys, immutable types, required status,
and explicit default/current values. `null` is the missing value; required
variables may remain missing while authoring. Text bindings reference immutable
variable IDs, resolve `null` to an empty string, and update every target with the
variable in one undo step. Creating a binding resolves immediately; removing it
retains the resolved text. Omitting `direction` when creating a whole-field binding defaults to
`"one-way"`; its content cannot be edited directly, while style-only edits remain available.
A `"two-way"` whole-field binding writes direct text edits back to its variable and atomically
updates every whole-field and inline target. The edited target keeps its submitted runs and
captures their style pattern; other targets retain their own local style patterns. Inline
bindings remain one-way. Removing variables or bound block subtrees also
removes affected bindings atomically; duplication copies bindings with fresh IDs.
Each binding snapshot persists a canonical `stylePattern` captured from the target's
non-empty text runs. Variable values redistribute that pattern deterministically;
empty values retain it, and later style-only edits replace it atomically.

```ts
const id = engine.template.createVariable({
  type: "text",
  key: "headline",
  required: true,
  defaultValue: "Hello",
});
engine.template.setVariableValue(id, "Welcome");
engine.template.updateVariable(id, {
  type: "text",
  key: "campaignHeadline",
  required: true,
  defaultValue: "New default",
});
const headlineBlockId = engine.block.create("text");
const bindingId = engine.template.createBinding({
  variableId: id,
  blockId: headlineBlockId,
  property: "text",
  direction: "two-way",
});
engine.template.setBindingDirection(bindingId, "one-way");
engine.template.removeBinding(bindingId);
```

Direction setters are undoable and preserve binding IDs. V1-v8 templates migrate to v9 with
omitted directions defaulted to `"one-way"` for whole-text, property, and image bindings; v9 JSON
requires explicit valid directions. Create definitions also default an omitted direction to
`"one-way"`.

Property bindings use a closed registry; enablement flags, transforms, and effect
properties are not supported. The package exports this property/type registry as
`TEMPLATE_BINDABLE_PROPERTIES`, together with the `TemplateBindableProperty`,
`TemplateBindablePropertyInfo`, `TemplatePropertyBinding`, and
`TemplatePropertyBindingDefinition` types.

| Property | Variable type | Targets | Validation |
|---|---|---|---|
| `fillColor` | `color` | page background; graphic with a current color fill | finite RGBA channels |
| `strokeColor` | `color` | graphic | finite RGBA channels |
| `opacity` | `number` | page, graphic, text, image, group | finite, `0`–`1` |
| `strokeWidth` | `number` | graphic | finite, `>= 0` |
| `visible` | `boolean` | page, graphic, text, image, group | boolean |

For a graphic, `fillColor` resolves to the owned color fill's solid color; it does
not replace the fill or bind a gradient/image color. For a page it resolves the
page background color directly. `listBindableProperties(blockId)` discovers the
structurally compatible entries. Creation also requires a style-editable target.

```ts
const colorId = engine.template.createVariable({
  type: "color",
  key: "brandColor",
  required: false,
  defaultValue: { r: 0.1, g: 0.4, b: 0.9, a: 1 },
});
const graphicBlockId = engine.block.create("graphic");
const propertyBindingId = engine.template.createPropertyBinding({
  variableId: colorId,
  blockId: graphicBlockId,
  property: "strokeColor",
  direction: "two-way",
});

engine.block.setStrokeColor(graphicBlockId, { r: 0.9, g: 0.2, b: 0.1, a: 1 });
engine.template.setPropertyBindingDirection(propertyBindingId, "one-way");
engine.template.removePropertyBinding(propertyBindingId);
```

Each binding captures that target's authored value when created. A `null` variable
value restores that captured value, independently for every target. Values are
neither coerced nor clamped: wrong types and out-of-range values reject before any
target changes. Updating a variable validates and updates all text and property
targets atomically in one undo step and emits normal lifecycle updates for changed
blocks. Creation is likewise atomic and immediately materializes the resolved
value. A block/property target can have only one property binding; one variable can
drive multiple compatible targets.

Direct changes to a one-way bound property are rejected with `TemplateError` code
`BOUND_PROPERTY`; assigning its already materialized value is a no-op. Two-way
`fillColor` and `strokeColor` edits update the color variable and every target atomically.
Opacity, stroke width, and visibility remain one-way. A bound
graphic `fillColor` also prevents replacing/changing/destroying its fill. Remove
the binding before authoring that target directly. Removing a property binding or
its variable retains the last materialized value.

Image bindings have two distinct targets: `"imageSource"` addresses an image
block, while `"fillImageSource"` addresses the current image fill owned by a
graphic (pass the public graphic owner ID, not its fill sub-block ID). They accept
`image` variables only and capture each target's complete authored source as its
`null` fallback.

```ts
const productId = engine.template.createVariable({
  type: "image",
  key: "product",
  required: true,
  defaultValue: null,
});
const imageBindingId = await engine.template.createImageBinding({
  variableId: productId,
  blockId: imageBlockId,
  property: "imageSource",
  direction: "two-way",
});

await engine.template.replaceBoundImage(imageBindingId, {
  sourceId: "catalog",
  assetId: "sku-42",
});
engine.template.setImageBindingDirection(imageBindingId, "one-way");
engine.template.getImageBinding(imageBindingId);
engine.template.getImageBindingForTarget(imageBlockId, "imageSource");
engine.template.listImageBindings();
engine.template.removeImageBinding(imageBindingId);
```

Creation is asynchronous because a non-null current value must resolve and decode
before it can change a bound target. Use the asynchronous
`setImageVariableValue()` for bound non-null image changes; the generic
`setVariableValue()` rejects those changes with `IMAGE_READINESS_REQUIRED`.
Resolution failure leaves variable state, targets, and history untouched. Readiness
is required only before a bound-target mutation: unbound image values, `null`
values, and trusted native/archive loads remain allowed without resolving media.

Setting a bound image variable to `null` restores every binding's own
`authoredSource`; a required variable nevertheless remains unresolved and is
returned by `listUnresolvedRequiredVariables()`. Stable variable values remain
`sourceId`/`assetId` references in JSON. Resolver URLs, bytes, and readiness state
are runtime-only and are never persisted.

`replaceBoundImage()` accepts only a stable `ImageAssetReference` or `null`, requires a two-way
binding, and resolves media before revalidating the document, targets, existing sources, and
capabilities and applying one atomic command. Failure leaves variable state, targets, and history
untouched. Synchronous source setters remain blocked for every bound image. Source replacement
follows the D4 replacement contract. It resets source-pixel
crop (`enabled` and crop rectangle for image blocks; offset and scale for image
fills) while preserving the authored frame, effects, fill mode, alignment,
rotation, and flips. Direct source edits on either bound target, and replacing or
changing the kind of (or destroying) a bound graphic's image fill, reject with
`BOUND_PROPERTY`; equal writes are no-ops. Remove the binding before editing its
source directly.

Image variable updates and all bound source replacements form one undoable command.
Changed image blocks (or a graphic's owned fill block) emit normal lifecycle
updates; undo/redo restores variable and target state together. Removing a
variable or bound subtree removes affected image bindings atomically. Duplication
keeps the variable reference and authored fallback while assigning fresh block and
binding IDs. Removing only an image binding retains its currently materialized
source.

Image placeholders add stable keyed replacement policy to an image block or a graphic's image
fill. Create, update, remove, and discover them with `createImagePlaceholder()`,
`updateImagePlaceholder()`, `removeImagePlaceholder()`, `listImagePlaceholders()`, and the ID/key
getters. Keys and targets are immutable. Accepted media supports image MIME lists (or
`"image/*"`) and decoded minimum pixel dimensions; permissions independently control dedicated
replacement and public crop APIs.

`replaceImagePlaceholder(key, referenceOrNull)` accepts a stable asset reference or `null`. It
resolves non-null media asynchronously and preserves crop/fill configuration. A bound replacement
sets the image variable and fans out atomically after validating every affected placeholder;
an unbound null replacement writes a `none` source. Required null/empty slots appear in the
explicit `getPreflightReport()`, which does not gate save or export. Template v9 and native
archives persist placeholder policy; target deletion removes it and duplication does not copy it.

Inline text bindings compose authored literal segments and text-variable references
inside one text block. Literal text and style, variable IDs, and per-reference style
patterns are persisted in `inlineTextBindings`, independently of the resolved
`text/runs`. Creation resolves immediately, variable changes re-resolve all affected
targets atomically, and loading derives rendered runs from the authored source.
Composed text remains one-way: generic content and style edits are rejected. Change
the authored source explicitly with `setInlineTextBindingSource()`.

```ts
const greetingId = engine.template.createInlineTextBinding({
  blockId: headlineBlockId,
  property: "text",
  source: [
    { kind: "literal", text: "Hello, ", style: { fill: "#222222" } },
    {
      kind: "variable",
      variableId: id,
      stylePattern: [{ weight: 1, style: { fill: "#0066ff" } }],
    },
  ],
});

engine.template.setInlineTextBindingSource(greetingId, [
  { kind: "literal", text: "Welcome, ", style: { fill: "#222222" } },
  {
    kind: "variable",
    variableId: id,
    stylePattern: [{ weight: 1, style: { fill: "#0066ff" } }],
  },
]);
```

Inline references support `text` variables only, and a text block can have either
one whole-text binding or one inline binding. Removing either binding retains the
last resolved text. Removing a referenced variable removes the complete affected
inline binding; deleting a bound subtree removes its bindings. Subtree and page
duplication copy bindings with fresh binding and block IDs while retaining variable
references. These operations participate in undo/redo.

Use `listUnresolvedRequiredVariables()` to find every required variable whose
current value is `null`. Results include whole-text, inline-text, property, and
image-binding locations, plus unbound required variables with an empty `locations`
array. Empty strings, zero, and `false` are present values. `getPreflightReport()`
provides the same explicit required-value check without gating render exports.

Use `applyData(record, { mode })` to resolve multiple variable keys and all bound
targets in one undoable operation. Partial mode (the default) preserves omitted
keys; complete mode additionally reports every prospectively null required
variable. Unknown keys, own `undefined` values, invalid typed values, stale
targets, and unavailable images are returned in `ApplyDataResult.errors` without
mutation. Changed distinct images are probed concurrently before the command.

`event.subscribeVariableChanges(callback)` reports net typed before/after values
after edits, undo, and redo. Events identify `apply-data`, `direct`, or `mixed`
sources and share the settled document transaction ID.

Supported types are `text`, `rich-text` (`TextRun[]`), `image`
(`ImageAssetReference`), `color` (`Color`), finite `number`, `boolean`, and
`enum`. Omitted create-time current values clone the default; changing a
definition does not change its current value. All snapshots are defensive and
deeply frozen. Unbound variable writes use document history/change events without
block lifecycle events or rendering; writes with bound targets also update those
blocks. Remove all variables before converting a template back to an ordinary
document. Template v1-v8 migrate forward to v9 with absent collections added as empty arrays and omitted
binding directions defaulted to `"one-way"`. Ordinary documents continue to write schema v1.

`getProperties()` returns a deeply cloned and frozen discriminated snapshot.
Template previews are stable image references (`sourceId` + `assetId`), not URLs;
set `preview: null` when absent. `setProperties()` validates the complete
replacement before mutation and participates in batching, undo/redo, and document
change events without refreshing the renderer or emitting block lifecycle events.
The existing `EditxDocument` type remains the `editx-document` v1 alias;
`EditxTemplateV1` through `EditxTemplateV8` remain available for migration,
`EditxTemplate` aliases v9, and `EditxNativeDocument` covers all accepted native
envelopes.

The canonical loader also reads legacy v1/v2 scenes, assigning a fresh document ID
and empty metadata while honoring their navigation. Deprecated scene serializers
retain their existing shape and behavior. Successful loading clears history;
renderer/setup failures can reject after replacement, without rollback.
Both loaders validate required fields, unique safe IDs, property shapes, typed
references, reciprocal hierarchy, page ownership, cycles, and navigation before
changing live state. Invalid documents throw exported `DocumentValidationError`
with frozen `issues` (`code`, root-relative `path`, optional source `blockId`,
and `message`); malformed JSON keeps native `SyntaxError`. Validation failure
preserves identity, content, history/redo, editing state, selection, and rendering.
Detached blocks/shared acyclic resources and absent legacy feature properties remain
valid; validation does not insert defaults. Renderer/resource failures after valid
replacement still do not guarantee rollback.

| Input format | `document.loadFromString()` | Deprecated `scene.loadFromString()` |
|---|---|---|
| Ordinary native schema v1 | Supported | Not supported |
| Template native schema v1-v6 | Supported | Not supported |
| Legacy scene v1/v2 | Supported | Supported |
| Other versions | Rejected | Rejected |

Legacy scene versions and native schema versions are separate families. Validated
legacy v1 advances through an explicit v2 step, then both legacy versions convert
to native-v1-compatible content. Conversion is deterministic and forward-only;
no native schema bump is needed. Missing feature properties stay absent, explicit
legacy page selection is honored, and absent/null page selection falls back to the
active scene's first direct page. An absent/null active scene is never inferred.
Legacy identity is generated only when replacement begins, after migration succeeds.
Deprecated scene saves continue writing v2; canonical saves always write native v1.

Save JSON as `.editx.json`. It references external resources and is not an
offline-portable archive. `.editx` ZIP project packaging is available separately;
rendered multi-page ZIP output is not a native project. Native document codecs
preserve Editx semantics; media importers insert content, structured import/export
converts foreign designs, and render exporters produce final images.
See the [Document API reference](https://editx-sdk.vercel.app/docs/engine/document-api).

### Stable image assets

Image blocks/pages and image fills can persist a stable host identity instead of a
temporary signed URL:

```ts
engine.imageAsset.setResolver(async ({ sourceId, assetId }, signal) => {
  const response = await fetch(`/media/${sourceId}/${assetId}`, { signal });
  return { bytes: await response.blob() }; // `{ url }` is also accepted
});

engine.block.setImageSource(imageId, {
  type: "asset",
  sourceId: "products",
  assetId: "sku-42",
});
```

Use `setFillImageSource()` for graphic image fills. Existing URL methods remain
supported and clear a previous stable reference. Replacing a source is one undoable
command and resets source-pixel crop while retaining frame, transforms, effects, and
fill mode. Resolved URLs/bytes and resolver state are runtime-only.

All raster exports capture committed blocks before awaiting image resolution. Stable
assets are pinned for that export and never read from live canvas pixels; adapters
without snapshot export support fail explicitly. Inspect persisted dependencies
without resolving or mutating them with:

```ts
const report = await engine.imageAsset.getDependencyReport({ type: "document" });
const pages = await engine.imageAsset.getDependencyReport({ type: "pages", pageIds: [pageId] });
const block = await engine.imageAsset.getDependencyReport({ type: "block", blockId });
```

Reports deduplicate stable identities and URLs while retaining ordered usage locations.
`used` contains dependencies that resolved and decoded; `missing` contains typed
resolution or decode failures, including unavailable direct URLs. Document-scope
reports include template image default/current values and every image binding's
authored fallback as well as currently materialized block sources.

### Exact typefaces

Register host catalog definitions and resolve exact faces without persisting font files,
URLs, or runtime browser aliases:

```ts
engine.typeface.register({
  sourceId: "brand",
  id: "inter",
  family: "Inter",
  faces: [{ id: "regular", weight: "400", style: "normal" }],
});
engine.typeface.setResolver(async (reference, signal) => {
  const response = await fetch(`/fonts/${reference.faceId}`, { signal });
  return {
    bytes: await response.arrayBuffer(),
    embeddingPermission: "allowed", // only when your font license permits embedding
  };
});
engine.block.setTextFontFace(textId, 0, 5, {
  sourceId: "brand",
  typefaceId: "inter",
  faceId: "regular",
});
```

Only `{ sourceId, typefaceId, faceId }` is stored in `TextRunStyle.fontFace`.
Each engine loads it under an isolated browser alias while preserving the authored
family. Legacy family strings remain browser-managed. Family, weight, or style edits
clear an obsolete exact reference. Use `engine.typeface.getDependencyReport(scope)`
for document/page/block readiness. Raster exports pin and await exact faces before
measurement; resolver failures are strict unless the resolver explicitly returns
`{ fallbackFamily }`.

### Native project archives

```ts
const bytes = engine.document.saveToArchive({ preview: pngBytes });
const info = await engine.document.loadFromArchive(bytes);
```

Engine-root exports `createEditxArchive()` and `readEditxArchive()` also work on
native JSON snapshots without an engine or renderer. The strict version-1 ZIP layout
contains `manifest.json`, `document.json`, `assets/manifest.json`, `fonts/manifest.json`,
and an optional `previews/preview.png`. `saveToArchive()` remains the synchronous version-1 compatibility writer and always
declares `selfContained: false`. Use the explicit asynchronous
`document.saveToPortableArchive()` path for deterministic version-2 archives:

```ts
const { bytes, report } = await engine.document.saveToPortableArchive();
const partial = await engine.document.saveToPortableArchive({ mode: "allow-partial" });
```

Strict mode requires every dependency. Partial mode reports typed missing resources
and writes `selfContained: false`. Exact image/font identities remain unchanged in
authored JSON and map to content-addressed archive members. A template preview
shares one portable dependency with matching scene usage; the optional generated
PNG at `previews/preview.png` remains a separate archive member. Resolvers must return
bytes; font embedding also requires explicit `embeddingPermission: "allowed"`.
External URLs and legacy font families are not treated as offline proof. Use
`.editx` and `application/vnd.editx+zip`.

Readers enforce compressed/inflated size, entry-count/path limits, structural
consistency and CRC before loading; malformed archives throw `EditxArchiveError`.
Native document validation precedes all live replacement. Raw/legacy JSON APIs and
rendered-image ZIP exports remain separate and compatible.
`document.exportPreview()` produces a maximum-512-pixel PNG from the authored root's
first direct page without changing navigation. Headless/unsupported renderers and
page-less documents return `null`; codec callers can supply PNG bytes instead.
See [Native archives](https://editx-sdk.vercel.app/docs/engine/document-archive) for
the wire contract, limits, errors, and dependency classifications.

### Reusable layer fragments

Use `engine.fragment` to save a selection and insert editable copies into another
page without opening or replacing the document:

```ts
const fragment = engine.fragment.create(selectedLayerIds, {
  referenceFrame: { width: sourceWidth, height: sourceHeight },
});
const json = JSON.stringify(fragment);

const { rootIds } = engine.fragment.insert(engine.fragment.parse(JSON.parse(json)), {
  target: {
    parentId: destinationPageId,
    frame: { x: 0, y: 0, width: destinationWidth, height: destinationHeight },
  },
});
```

Save this versioned payload as `*.editx-fragment.json`, not as a `.editx`
document archive. Each insertion gets fresh IDs, preserves the layer hierarchy,
and is one undo step. The engine scales positions and sizes to the target frame
and scales built-in visual lengths such as font sizes by the shorter-edge ratio.
Fragments retain resource references, not embedded bytes; configure the
destination engine to resolve any images and fonts they use.

### Document change events

```ts
const unsubscribe = engine.document.onChanged((event) => {
  if (event.documentId !== engine.document.getId() || event.origin === "load") return;
  queueAutosave(engine.document.saveToString(), event.documentId, event.transactionId);
});
```

`queueAutosave` is host-provided and should coalesce/serialize saves and report errors.
The frozen event includes `transactionId`, captured `documentId`, `origin`
(`edit`, `undo`, `redo`, `load`, `create`), `changedBlockIds`, and `affectedPageIds`.
One outer batch emits one semantic change; no-op/net-zero transactions emit nothing.
Headless and history-silent mutations are included. Navigation, selection, previews,
saving, and history maintenance alone are excluded. Shared resources report all
affected pages, including deleted IDs. There is no engine-owned clean/saved flag.
Create/load publish once after settlement, even if a later renderer failure rejects;
concurrent edits remain separate. Delayed events keep their original document ID.
See [Document events](https://editx-sdk.vercel.app/docs/engine/document-events).

### Page navigation

`engine.scene.setActivePage(pageId)` validates that the target is a direct page of the active
scene. Invalid targets throw `ActivePageError` without changing navigation or history.
Subscribe with `engine.onActivePageChanged(callback)` or
`engine.scene.onActivePageChanged(callback)`; both return an unsubscribe function and deliver
`{ pageId, previousPageId }`. IDs are nullable when entering or leaving an empty scene.
Selecting the current page does not notify. Navigation preserves undo/redo; removing the active
page selects the first remaining page, while `scene.removePage` rejects removing the final page.
Adding, duplicating, or removing a page is one undo entry, restoring page content, order, and any changed
navigation on undo/redo. Non-active removal preserves later navigation. Page dimensions must be
finite positive numbers; invalid creation fails before mutation.
`engine.scene.duplicatePage(pageId)` returns the new ID, inserts the copy immediately after its
source, and activates it. It preserves names, dimensions, positions, styles, crops, and the complete
child/shape/fill/effect graph with fresh block IDs and remapped internal links. Mutable state is
independent while external resource strings are retained. There is no position offset, name suffix,
or automatic selection change. Undo removes the complete copy and restores prior navigation;
redo restores the same IDs and reactivates the duplicate. Invalid targets or broken subtree
references fail before copy allocation or history changes.
`engine.scene.movePage(pageId, index)` reorders direct pages in one undo step while preserving
content, navigation, selection, camera, and non-page scene-child slots. The final zero-based page
index is clamped to the first/last page; non-finite or fractional indices throw. Unchanged moves
preserve redo and emit nothing. Subscribe with `engine.onPageOrderChanged(callback)` or its
`engine.scene` equivalent for frozen `{ sceneId, pageIds, previousPageIds }` snapshots whenever
the active scene's page list or scene identity changes. There is no initial event; pure activation
and content edits do not notify. Outer batches publish only their final net change, including
silent mutations, and undo/redo preserves subsequent valid navigation.
See the [Scene API reference](https://editx-sdk.vercel.app/docs/engine/scene-api) for details.

### Page properties

Use `scene.getPageProperties(pageId)` for a defensive snapshot of the page's name, width,
height, normalized RGBA `backgroundColor`, and optional string-only `metadata` map.
`scene.setPageProperties(pageId, update)` applies any combination atomically in one undo
step; width and height must be provided together. `scene.resizePage(pageId, width, height)`
and the existing `block.setPageDimensions` use the same command. Dimensions must be finite
and positive, and every background channel must be finite and in `[0, 1]`.

All three scene APIs and `block.setPageDimensions` require a direct page of the active
scene. Resizing changes bounds only: descendants, navigation, selection, camera, other
pages, scene layout, and defaults for future pages are unchanged. Invalid updates fail
before mutation; effective no-ops preserve redo and produce no events or rendering.
Metadata objects replace the complete map; omission retains it, `null` clears it, and `{}`
is a distinct empty map. Metadata is for UI hints, not thumbnail image data or template
metadata. All page properties survive duplication, undo/redo, and native serialization.

### Image fills and graphic crop

Graphic image fills support `crop`, `cover`, `fit`, and `tile` modes plus source-pixel
offsets, scale, rotation, and horizontal or vertical flips. `setFillImage` replaces the complete
image-fill value; use `updateFillImage` when changing only selected fields, such as replacing the
source while preserving its transform.

```ts
engine.block.changeFillKind(graphicId, "image");
engine.block.setFillImage(graphicId, {
  src: "/photo.jpg",
  mode: "crop",
  offsetX: 0,
  offsetY: 0,
  scale: 1,
  rotation: 0,
  flipHorizontal: false,
  flipVertical: false,
});
engine.block.updateFillImage(graphicId, { src: "/replacement.jpg" });
```

Start a renderer-backed crop session with `editor.setEditMode("Crop", { blockId: graphicId })`.
Use `getImageFillCrop`, `updateImageFillCrop`, and `resetImageFillCrop` for live preview state.
`commitCrop()` writes the graphic frame and image transform as one undo entry; `cancelCrop()`
discards the preview without changing document history. Existing image and page crop targets keep
their source-crop behavior. For graphic image-fill sessions, `commitCrop()` returns `null`; read
`getImageFillCrop()` before committing when the final preview frame is needed by the caller.

### Replacing shape geometry

Use `engine.block.setShapeGeometry(graphicId, geometry)` to replace a graphic's shape without
changing its layout, fill, stroke, effects, group membership, or selection. `ShapeGeometry` is a
public discriminated union for `rect`, `ellipse`, `polygon`, `star`, `line`, and named SVG `path`
descriptors. The replacement is one undo entry; omitted primitive options reset to fresh defaults.
Invalid descriptors throw before history changes, while missing or non-shape targets are no-ops.

```ts
engine.block.setShapeGeometry(graphicId, {
  type: "star",
  points: 8,
  innerDiameter: 0.4,
});
```

### Gradients, rich text, and groups

Graphics support linear or radial fill gradients and linear stroke gradients. Text runs add fill
and stroke gradients, highlights, curves, auto width, and laid-out caret or selection geometry.
Text blocks can also own a `text-union` or `frame` background. Range methods use half-open UTF-16
offsets: `[start, end)`.

```ts
engine.block.changeFillKind(graphicId, "gradient");
engine.block.setFillGradient(graphicId, {
  type: "linear",
  angle: 45,
  stops: [
    { offset: 0, color: "#2563eb" },
    { offset: 1, color: "#14b8a6" },
  ],
});
engine.block.setTextGradient(textId, 0, 5, {
  type: "radial",
  stops: [
    { offset: 0, color: "#ffffff" },
    { offset: 1, color: "#ec4899" },
  ],
});

const groupId = engine.block.group([graphicId, textId]);
engine.block.addToGroup(groupId, badgeId);
engine.block.refitGroupBounds(groupId);
```

Grouping sibling blocks under one parent and later membership changes preserve world-space
appearance and are undoable. Initial grouping across different parent hierarchies is unsupported.
Use `enterGroup`, `exitGroup`, and `onGroupContextChanged` for nested editing context.

### Inline text editing on a Konva canvas

`mountTextEditingOverlay` from `@editx/engine/konva` attaches the same inline
editor used by Image Editor and Template Editor. Pass a positioned DOM host that
shares the Konva viewport's origin. Use `block.onBlockDoubleClick` to choose when
to open it; the event's optional point is in browser client coordinates. The
overlay reports character selection as `{ from, to }` UTF-16 offsets so host
controls can apply styles through the existing block commands.

The function returns `null` if inline editing is not available, or an
`{ element, dispose }` handle. Provide `onClose` to clear host UI state and
call `dispose()` when unmounting the host. Use `canEdit` for host permissions
and `keepFocusWithin` to let formatting controls keep the text session open.
No React dependency is required.

### Text background geometry

Block-level text backgrounds support two geometry modes through
`engine.block.setTextBackground(id, options)`:

```ts
engine.block.setTextBackground(textId, {
  enabled: true,
  geometry: "frame",
  padding: { top: 12, right: 16, bottom: 12, left: 16 },
});

const background = engine.block.getTextBackground(textId);
// background.geometry is always resolved to "text-union" or "frame".
```

`TextBackgroundOptions.geometry` accepts `"text-union" | "frame"`. Missing or unknown stored
values resolve to `"text-union"` for compatibility. Text-union padding remains signed and preserves
legacy negative/outward behavior. Frame padding represents content insets and is normalized to
nonnegative values by the block API. Geometry and padding updates share one undoable command batch.
The frozen property key is `TEXT_BACKGROUND_GEOMETRY` (`"text/background/geometry"`).

## Block capabilities

`engine.block.setCapabilities(id, update)` persists undoable, inherited restrictions. In addition
to selection, transform, deletion, and duplication controls, `textEditable` gates text changes,
`contentReplaceable` gates image sources/intrinsic data, and `styleEditable` gates formatting,
fills, strokes, effects, shapes, crop, appearance, and extension properties.

All capabilities default to `true`; canonical writes omit explicit `true` values. Use
`getCapabilities()` for local resolved defaults and `getEffectiveCapabilities()` for inherited
restrictions. Rejected writes throw `BlockCapabilityError` before state, history, or events change.
Semantic text methods permit typing that preserves/inherits formatting under a style lock and
formatting under a text lock; generic `text/runs` writes conservatively require both permissions.

## Reading vs. mutating block state

Reading and writing block state go through two different, clearly separated paths:

- **Reading** — Use the typed getters (`engine.block.getString`, `getFloat`, `getColor`, …) for
  individual properties, or `engine.block.getSnapshot(id)` for a deep, read-only projection of a
  block's full data.
- **Mutating** — All changes must go through commands: `engine.exec(...)` or the typed setters
  (`engine.block.setString`, `setFloat`, `setColor`, …). Only commands are undoable and emit the
  correct lifecycle events. There is no supported way to mutate the store directly.

```ts
// Read a deep, read-only snapshot of a block's full data.
const snapshot = engine.block.getSnapshot(image); // ReadonlyBlockData | null
if (snapshot !== null) {
  console.log(snapshot.type, snapshot.properties);
  // snapshot is DeepReadonly — every field (including nested arrays/objects) is readonly.
}

// Mutate through a command so the change is undoable and emits events.
engine.block.setFloat(image, POSITION_X, 120);
```

> `getSnapshot` returns a `ReadonlyBlockData` (a `DeepReadonly<BlockData>`). It is a clone, so
> assigning to its fields has no effect on engine state — always route mutations through commands.

## Arrange pages on the canvas

```ts
import { PageViewError, type PageViewMode } from "@editx/engine";

const previous: PageViewMode = engine.editor.getPageViewMode(); // "all-pages" initially
engine.editor.setPageViewMode("vertical-pages"); // or "horizontal-pages"
engine.scene.setActivePage(pageId);
engine.editor.fitToScreen();
const frame = engine.editor.getPageViewBounds(pageId);
if (frame) {
  const screenPoint = engine.editor.worldToScreen({ x: frame.x + 20, y: frame.y + 30 });
}
engine.editor.setPageViewMode(previous);
```

Page view is transient editor state, not document visibility or persisted
`scene.setPageLayout`. Continuous modes arrange all pages in document order, with a
48-world-unit gap and centered cross-axis alignment. Transient renderer wrappers preserve
authored page/block coordinates and page-local drag/transform commits. `"active-page"`
remains available for optional isolation; `"all-pages"` retains the legacy shared origin.

In continuous modes, camera bounds cover the union of arranged pages. `fitToScreen()`
centers the active page frame, including boundary pages; `fitToSelection()` uses rendered
bounds, including group transforms, center-origin shape rotation, and the page offset.
Hidden containers defer their first fit until measurable; later resizes preserve zoom
and re-clamp the current pan. Contacting a canvas page activates it
without moving the camera. Ordinary wheel input pans along the
layout axis (native horizontal wheel input is also supported); Ctrl/Cmd-wheel zooms.
Page switches clear old selection/group context and cancel crop/text editing state.
In continuous modes, clicking/tapping a page background selects the page block with
an outline only, without resize/rotation handles or movement. Artwork remains independently
selectable, and additive artwork selection excludes any previously selected page.
Reconciliation covers commands, silent/nested batches, loads, page order/size changes,
removal, and undo/redo without creating history or rewriting serialized block data.
Native loading ends crop/text sessions and clears selection/group context before replacing
blocks, including sessions for previously removed blocks and reused IDs.

`getPageViewBounds(pageId)` returns layout-world `{ x, y, width, height }`, or `null` for
an unknown/unpresented page or unsupported adapter. `worldToScreen`/`screenToWorld` are
inverse camera transforms over layout-world coordinates. Add the page frame origin to
a page-local point before converting to screen; subtract it after converting back.
Block screen rectangles/transforms already include the offset: do not add it again.

Requesting a nonlegacy mode without a renderer or its optional capabilities throws `PageViewError` with
`NO_RENDERER` or `UNSUPPORTED_RENDERER`; the old mode remains unchanged.
Invalid mode values throw `TypeError`. After engine disposal the getter retains the
last mode, but the setter throws `PageViewError` with `ENGINE_DISPOSED`.
Setting `"all-pages"` is supported by headless engines and legacy adapters.

Custom adapters may implement synchronous, idempotent `setPageView(view: RendererPageView)`.
Legacy and isolation descriptors are `{ mode: "all-pages" }` and
`{ mode: "active-page", activePageId }`. Continuous descriptors additionally contain
ordered `pages: readonly { id, width, height }[]` and require the adapter's
`getPageViewBounds(pageId)` capability. The optional `onPagePointerDown(pageId)` callback
runs once at primary pointer/single-touch start in continuous views, before page-local
click, drag, or marquee handling, not again on click/tap completion. Marquee selection
stays on its starting page, or the active page when started between pages. Camera pan/zoom,
transformer handles, editing overlays, and legacy views do not trigger page activation.
Continuous page-background clicks use `onBlockClick` with the page ID; clicks between
pages still use `onStageClick`. Legacy background-click behavior is unchanged.
Existing adapters remain compatible.

All export methods ignore transient layout/filtering. Page/thumbnail exports remain
detached; legacy scene/block exports retain shared-origin sizing and order. Live wrapper
positions, camera, visibility, selection, and transformer state are restored even if capture fails.

## Export a page

Export any direct page of the active scene, including a background page:

```ts
const blob = await engine.exportPage(pageId, {
  format: "webp", // "png" (default), "jpeg", or "webp"
  quality: 0.9, // default 0.92; ignored for PNG
  pixelRatio: 2, // default 1
});
```

The output uses the target page's dimensions, background, and owned artwork, clipped
to its bounds. It excludes other pages and live editing previews. Authored visibility
and opacity are honored; view-only filtering does not change the export target.
Active page, selection, camera, group context, document, history, and redo are untouched.
Concurrent exports capture independent committed snapshots before waiting for resources.

The built-in Konva adapter waits for target images (including page backgrounds and
image fills), processing, and used text fonts before laying out text. Browser-detectable
font failures are reported; family-name-only fonts can still resolve to system fallbacks.
Strict missing-family detection requires the future font registry.

`PageExportError` identifies the `pageId` and a stable `code`: `NO_ACTIVE_SCENE`,
`PAGE_NOT_FOUND`, `NO_RENDERER`, `UNSUPPORTED_RENDERER`, `IMAGE_LOAD_FAILED`,
`FONT_LOAD_FAILED`, or `RENDER_FAILED`. Resource errors include `blockId`, `resource`,
and the original `cause` when available. Unexportable/CORS-tainted images and unsupported
encoders reject explicitly. Invalid options reject with `TypeError`/`RangeError`:
quality must be finite in `[0, 1]`, and pixel ratio must be finite and positive.

Custom `RendererAdapter` implementations may add the optional `exportPage` capability.
Older adapters remain compatible, but page export rejects rather than switching pages
or falling back to `exportScene`. Existing scene and block export behavior is unchanged.

## Export a page thumbnail

```ts
const blob = await engine.exportPageThumbnail(pageId, {
  maxWidth: 256,
  maxHeight: 256,
  format: "png",
  quality: 0.92,
});
const previewUrl = URL.createObjectURL(blob);
// Revoke the URL when the consumer no longer needs it.
URL.revokeObjectURL(previewUrl);
```

All options are optional. The default is a PNG fitted within a 256-by-256-pixel box.
The complete page keeps its proportions, with no cropping, padding, or enlargement.
Bounds must be positive integers. Request a larger box for higher-density previews;
there is no separate thumbnail `pixelRatio` option. JPEG/WebP quality validation and
resource/rendering errors are the same as `exportPage`.

Thumbnails use the same isolated rendering path, assets/fonts, authored visibility,
and state guarantees as page exports. Raster dimensions use that path's canvas rounding;
fractional page sizes can round down, and output that rounds to zero pixels rejects.

Each engine privately remembers up to 64 successful thumbnails with least-recently-used
eviction. Identical in-flight requests share work; failures are not cached. Lookups use
page content and its owned shape/fill/effect dependencies, not event delivery timing.
Editing one page does not invalidate an unrelated page. Shared dependencies affect all
their owners. Silent/batched edits, undo/redo, and native reloads are handled; returning
to equivalent content may reuse a cached result. Scene page order and navigation are
not part of a page's cache key.

An export already in flight returns its invocation-time content, not later edits.
Engine disposal releases cached references and rejects late thumbnail completions.
The engine caches `Blob`s, never object URLs; consumers own and revoke their URLs.
Changing remote image bytes or font availability without changing document references
cannot be detected. Use versioned image sources and update font descriptors when needed;
resource-registry invalidation remains part of the later asset/font milestones.

## Export a block

With a renderer attached, export a graphic, text, image, or group into a fixed output frame:

```ts
const blob = await engine.exportBlock(groupId, {
  width: 1200,
  height: 630,
  padding: 24,
  pixelRatio: 2,
});
```

## Exports

The package exports:

- `EditxEngine` — Main engine class
- `BlockAPI` — Block manipulation, queries, and read-only snapshots
- `EventAPI` — Block event subscriptions
- Event/viewport types — `BlockTransformEvent`, `BlockTransformPhase`, `ViewportState`, `EditModeChange`
- Property keys — `POSITION_X`, `SIZE_WIDTH`, `FILL_COLOR`, `CROP_*`, `EFFECT_*`, etc.
- Types — `ReadonlyBlockData`, `DeepReadonly<T>` (for read-only snapshots), and the public
  `EditxEngine` type (type against `EditxEngine`, not internal core interfaces).
- Utilities — `loadImage`, `colorToHex`, `hexToColor`, `CROP_PRESETS`, `FILTER_PRESETS`, etc.

## License

[MIT](../../LICENSE)
