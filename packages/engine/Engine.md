# Engine Design — editx

This is an **internal architecture guide** for contributors to `packages/engine`. It describes
how the engine is structured, how responsibilities are divided, and how a change flows from a
mutation to a rendered frame. It is intentionally distinct from the package
[`README.md`](./README.md), which covers installation and the public consumer API.

Everything reflects today's implementation; read the linked source for authoritative signatures.

## Design goals

- Keep block state a plain, serialisable data model (`BlockData`) with no renderer handles.
- Route **all** document mutations through commands so history and events stay consistent.
- Make the renderer replaceable behind a single `RendererAdapter` boundary — the engine never
  touches Konva types directly.
- Deliver block lifecycle changes to consumers as batched, deduplicated events at the end of
  each update cycle.
- Keep viewport (zoom/pan) behaviour deterministic by funnelling every camera mutation through
  shared clamp helpers.

## Module map & dependency direction

Dependencies point inward toward the data model. Sub-APIs depend on the `EngineCore` interface
rather than the concrete `EditxEngine` class to avoid circular imports.

```
consumers (apps/demo, image-editor)
        │  engine.block / engine.editor / engine.scene / engine.event
        ▼
   EditxEngine  ──────────────►  RendererAdapter (boundary)  ──► Konva impl
   (coordinator)                                                 (src/konva/)
     │  exec(command)                    ▲
     ▼                                   │ interaction callbacks
  Commands (src/controller/commands/)    │ (onBlockClick, onBlockTransform, onPanChange…)
     │  produce Patch[]                   │
     ▼                                    │
  BlockStore (src/block/)  ◄──────────────┘
     │                     HistoryManager + EventAPI observe patches
     ▼
  BlockData (plain serialisable state)
```

Key source files:

- [`src/editx-engine.ts`](./src/editx-engine.ts) — `EditxEngine`, the runtime coordinator.
- [`src/engine-core.ts`](./src/engine-core.ts) — `EngineCore`, the internal contract sub-APIs use.
- [`src/block/`](./src/block/) — `BlockStore`, `BlockAPI` facade, typed property keys.
- [`src/controller/commands/`](./src/controller/commands/) — command implementations.
- [`src/history-manager.ts`](./src/history-manager.ts) — patch-based undo/redo stack.
- [`src/event-api.ts`](./src/event-api.ts) — batched block lifecycle events.
- [`src/render-adapter.ts`](./src/render-adapter.ts) — the `RendererAdapter` boundary.
- [`src/editor/`](./src/editor/) — crop, cursor, viewport, and edit-mode helpers.
- [`src/konva/`](./src/konva/) — the concrete Konva renderer, camera, and interaction handling.

## Responsibilities

### EditxEngine — coordinator

`EditxEngine` owns the runtime wiring and exposes four sub-APIs: `block`, `editor`, `scene`, and
`event`. It does not mutate block state directly; instead it:

- executes commands (`exec`) and collects the `Patch[]` they return;
- pushes patches to `HistoryManager` and enqueues corresponding `BlockEvent`s;
- tracks a dirty set and flushes it to the renderer at the end of each cycle;
- supports `beginBatch`/`endBatch` (coalesce many patches into one history entry) and
  `beginSilent`/`endSilent` (mutate without recording history), both depth-counted for re-entrancy;
- bridges an internal string-keyed `EventBus` to the typed public callbacks
  (`onHistoryChanged`, `onZoomChanged`, `onPanChanged`, `onEditModeChanged`, `onBlockTransform`).

### Block state & typed properties

Block state lives in `BlockStore` as a map of `BlockData` — plain, serialisable records with an
`id`, `type` (`scene | page | graphic | text | image | group | effect | shape | fill`), `kind`,
children, and a typed `properties` bag. `PropertyValue` is a closed union
(`number | string | boolean | Color | TextRun[] | GradientStop[]`). Property access uses exported string
constants (e.g. `POSITION_X`, `SIZE_WIDTH`, `TEXT_RUNS`) rather than ad-hoc keys, keeping reads
and writes discoverable and consistent. `BlockAPI` is a thin facade delegating to focused
sub-APIs (property, selection, layout, crop, page, group, shape, fill, stroke, shadow, effect, text).

Shape geometry replacement uses the exported `ShapeGeometry` discriminated union and
`BlockAPI.setShapeGeometry`. The API validates and normalizes the complete descriptor before any
mutation, creates and attaches a fresh shape sub-block, updates the graphic kind, and destroys the
old sub-block in one command batch. This preserves graphic-owned styling, layout, effects,
selection, and grouping while giving undo/redo ownership of both shape lifetimes. Omitted primitive
fields use fresh shape defaults; invalid descriptors throw before history, and unsupported targets
are no-ops.

Image-filled graphics use the same command-backed fill API. `setFillImage` replaces the resolved
fill value, while `updateFillImage` patches only supplied source or transform fields. Graphic crop
is an editor session: the renderer previews parent-local frame geometry and image pattern
transforms without document writes, then `commitCrop` batches frame and fill commands into one
history entry. `cancelCrop` tears down the preview without an undo or document mutation. Source
image and page crop continue through the existing crop-overlay path. Graphic crop commits return
`null`; consumers can read the final session value before committing when they need its frame.

Graphic and text fill gradients store typed `GradientStop[]`; stroke gradients are linear. Text
run updates use half-open UTF-16 ranges and support gradients, highlights, curves, and auto width.
Block-level text backgrounds batch their enabled, geometry, padding, color, and stroke properties.

Groups store child-local transforms. Initial grouping expects siblings under one parent; grouping,
membership, and bounds-refit commands preserve appearance within that supported hierarchy and
update nested bounds. Group context navigation does not create history.

Template schema v9 stores typed variables, directional whole-text, color, and image bindings, E3a
`inlineTextBindings`, E4 `propertyBindings`, and E5 `imageBindings` as document state.
Bindings point to immutable variable IDs rather than renameable keys. `TemplateAPI` owns binding
creation, lookup, listing, and removal; creating a binding immediately resolves its text variable
into the target. Changing a variable resolves every bound text block in the same command, with
`null` rendered as empty text. This produces one history entry containing the document-state and
block patches, so undo/redo, rendering, and lifecycle events observe an atomic update. Direct
content edits to one-way whole-bound blocks are rejected, but style-only edits are allowed.
Two-way whole-field edits update the text variable and every whole/inline target atomically while
keeping the edited runs and retaining every other target's local style pattern. Creation defaults
to one-way when direction is omitted; `setBindingDirection` changes it undoably without changing
the binding ID. Inline templated text persists literal styles, variable IDs, and per-reference style patterns
independently of derived text runs. It supports text variables only, resolves one-way, rejects
generic text/style edits, and exposes `setInlineTextBindingSource` as the explicit authored-source
mutation.
Bindings persist a canonical style/weight pattern whose weights are normalized authored-run
lengths in UTF-16 code units. New text is split proportionally by largest-remainder allocation;
ties follow original segment order and zero-length segments are omitted. Null/empty values retain
the pattern. Style-only whole-binding target commands patch both the runs and persisted pattern
atomically. Inline binding removal retains resolved runs; block-tree deletion removes bindings,
while duplication creates fresh binding IDs and preserves variable references and direction.
V1-v8 whole-text, property, and image bindings with omitted directions migrate to one-way; create
definitions also default to one-way, while v9 persists and requires explicit directions.
Older schemas also receive empty collections for
features they predate. Required-variable discovery treats only
`null` as missing, includes unbound required variables, and does not yet gate exports; enforcement
is deferred to E6.

Property bindings use the exported closed registry: `fillColor`/`strokeColor` require `color`,
`opacity`/`strokeWidth` require `number`, and `visible` requires `boolean`. Page `fillColor`
addresses the page background; graphic `fillColor` addresses its current owned color fill.
Opacity and visibility target page, graphic, text, image, or group; stroke color/width target
graphics. Each binding captures a per-target authored fallback used when its variable is `null`.
Opacity is validated in `[0, 1]`, stroke width is finite and nonnegative, and values are never
coerced or clamped. Variable writes validate all targets before atomically applying document and
block patches. Direct one-way bound-property writes are rejected (equal writes are no-ops).
Two-way fill/stroke color edits update their variable and all targets atomically; page name plus
background updates remain one history command. Opacity, stroke width, and visibility cannot be
two-way. A bound
graphic fill color prevents fill replacement. Deletion cascades bindings; duplication preserves
the fallback and variable reference with a fresh binding ID. During the v1-v5 migration chain,
templates predating v5 gain an empty property-binding collection; E3/E3a text behavior remains
compatible.

Image bindings separately address an image block's `imageSource` or a graphic
owner's `fillImageSource`; the latter resolves internally to its owned image-fill
sub-block. Each binding captures an authored source fallback. A null variable
materializes that fallback but remains unresolved when required. Non-null bound
changes resolve and decode before one command mutates document and block state;
failure leaves both untouched. `replaceBoundImage(bindingId, referenceOrNull)` accepts only stable
asset references, requires a two-way binding, and revalidates document, physical target, source,
and capabilities after readiness. Synchronous source setters remain blocked. The async variable
setter is required only for bound-target
mutations, so unbound values and trusted loads do not perform readiness work.
Source replacement changes source identity only. Image and fill crop, frame, effects, mode,
alignment, offsets, scale, rotation, and flips remain authored. Direct bound
source/fill replacement is rejected. Deletion cascades bindings, duplication
retains variable/fallback identity with fresh binding IDs, and undo/redo restores
binding and target state atomically. V1-v8 templates migrate to v9; versions before v6 gain an
empty image-binding collection and legacy image bindings default to one-way.

Image placeholders are independent v9 policy metadata for public `imageSource` and
`fillImageSource` owner targets. Stable immutable keys support discovery and replacement;
accepted media can constrain image MIME types and decoded minimum pixel dimensions. Replace and
crop permissions are enforced by engine APIs; direct source setters cannot bypass the dedicated
replacement API. `replaceImagePlaceholder()` asynchronously resolves and decodes a stable asset
before one undoable source-only replacement, or accepts `null` without media probing. A bound
placeholder updates its image variable and all same-variable targets, validating every affected
placeholder first; an unbound null replacement writes a `none` source. Required placeholders are
reported by explicit informational preflight, and save/export remain ungated. V1-v8 templates
migrate with an empty placeholder collection. Native archives retain the metadata, deletion
removes it, and duplication omits it.

`TemplateAPI.applyData()` validates partial or complete key-addressed records and
resolves whole text, inline text, properties, and images in one command. It
aggregates ordinary field, target, readiness, and required-null errors before
mutation; distinct changed images probe concurrently and are revalidated after
the await. `getPreflightReport()` is an explicit informational required-value
check and does not gate export. Settled variable-change events carry net typed
before/after values, edit/undo/redo origin, apply-data/direct/mixed source, and the
shared document transaction ID.

### Commands — the only mutation path

Every document mutation is a `Command` with a single `do(): Patch[]` method (see
[`commands.types.ts`](./src/controller/commands/commands.types.ts)). A block patch records `{ id, before, after }` snapshots; `after === null` means destroyed and
`before === null` means created. Document properties, variables, and bindings use a distinct
document-state patch. Document-only changes never invent block IDs or dirty the renderer; bound
variable writes also return block patches for their resolved text targets. Because commands are
the sole writers, history, events, and dirty tracking derive uniformly from their patches.
Sub-APIs construct commands and call `engine.exec(...)`; they never write to `BlockStore` directly.

### EventAPI — committed lifecycle changes

`engine.event.subscribe(blocks, cb)` reports `created | updated | destroyed` events for blocks
(pass an empty array to observe all). Events are queued during command execution and delivered
**once per update cycle**, after the renderer flush, deduplicated per block with the precedence
`destroyed > created > updated`. This is the committed lifecycle stream — undo/redo re-emit the
inverse events, so subscribers stay in sync without polling.

### RendererAdapter — the rendering boundary

`RendererAdapter` is the only surface the engine uses to draw. It exposes scene setup
(`createScene`), block lifecycle (`syncBlock`, `removeBlock`, `syncChildOrder`), the transformer,
camera/viewport methods, coordinate transforms, export, crop overlay control, and a set of
optional `on*` interaction callbacks the renderer invokes back into the engine. The engine holds
no Konva references; swapping renderers means implementing this interface.

### Konva implementation — camera & interaction

`src/konva/` provides the shipped adapter. It builds the Konva stage/layers, maps `BlockData`
to Konva nodes, manages the transformer and crop overlay, and owns the camera. Pointer gestures
are translated into the adapter's `on*` callbacks, which the engine turns into commands or typed
notifications.

## Architecture & data flow

### Mutation path (consumer → rendered frame)

```mermaid
flowchart LR
  A[engine.block.* call] --> B[Command.do returns Patch array]
  B --> C[EditxEngine.exec]
  C --> D[HistoryManager.push]
  C --> E[EventAPI enqueue]
  C --> F[mark dirty]
  F --> G[flush dirty to RendererAdapter.syncBlock]
  G --> H[renderFrame]
  H --> I[EventAPI flush -> subscribers]
```

Under `beginBatch`/`endBatch`, patches accumulate and produce a single history entry and one
flush on `endBatch`. Under `beginSilent`/`endSilent`, patches still update state, dirty tracking,
and events, but are not pushed to history.

### Renderer-originated interaction path

```mermaid
flowchart LR
  A[pointer gesture on Konva stage] --> B[adapter on* callback]
  B --> C{kind of interaction}
  C -->|drag/resize end| D[engine.block.* -> Command -> exec]
  C -->|live drag/resize| E[emit block:transform -> onBlockTransform]
  C -->|pan/zoom| F[emit pan:changed / zoom:changed -> onPanChanged/onZoomChanged]
  D --> G[history + events + flush]
```

Committed geometry changes (drag/transform end) go through commands like any other mutation.
Live and viewport signals are notifications only — they never touch history.

## Viewport clamping, live events & additive selection

### Zoom & pan clamping

The Konva camera funnels every viewport mutation (`setZoom`, `zoomAtPoint`, `panTo`, `panBy`,
`fitToScreen`, `fitToRect`, `centerOnRect`) through shared clamp helpers in
[`konva-camera-clamp.ts`](./src/konva/konva-camera-clamp.ts), so bounds are applied uniformly:

- Zoom is clamped to `[MIN_ZOOM, MAX_ZOOM]` (`0.05`–`20`) via `clampZoom`.
- Pan is clamped by `clampPan`: the page is centred when it fits the viewport, and cannot be
  dragged past its edges when zoomed in. Every camera method — including `fitToScreen` and
  `centerOnRect` — runs this clamp.

These bounds are internal to the Konva renderer (not re-exported from the package root).
Consumers set zoom indirectly through the editor/viewport API, which clamps internally.

### Live transform & pan callbacks

`EditxEngine` exposes typed subscriptions alongside `onHistoryChanged` / `onZoomChanged` /
`onEditModeChanged`; each returns an unsubscribe function:

- `onPanChanged((pan: { x: number; y: number }) => void)` — fires whenever the camera pan
  changes (programmatic pan, zoom re-centering, fit, resize, or animation frame).
- `onBlockTransform((e: BlockTransformEvent) => void)` — fires continuously while a block is
  dragged or resized on-canvas (`e.phase` is `"drag"` or `"resize"`).

`onBlockTransform` is a **live, pre-commit notification stream only** — it creates no history
entry. The committed mutation still arrives separately as an `updated` `BlockEvent` through
`engine.event.subscribe(...)`. Exported types: `BlockTransformEvent`, `BlockTransformPhase`,
`ViewportState`, `EditModeChange`.

### Additive (marquee) selection

The renderer reports block clicks with an internal `BlockClickEvent`
(from [`render-adapter.ts`](./src/render-adapter.ts)) carrying `shiftKey` and optional
`additive` flags:

- `additive: true` — union the block into the current selection (marquee-drag); never toggles
  or removes.
- `shiftKey: true` without `additive` — toggles a single block's selection membership.

`BlockClickEvent` is an internal renderer-adapter type, not re-exported from the package root.

## Architectural invariants

- Block state is plain, serialisable `BlockData`; it holds no renderer handles.
- Mutations happen only through commands returning `Patch[]`; nothing writes `BlockStore` directly.
- History, `BlockEvent`s, and dirty tracking are all derived from those patches.
- The engine depends on `RendererAdapter`, never on Konva types.
- Sub-APIs depend on `EngineCore`, not on the concrete `EditxEngine`, to keep imports acyclic.
- Lifecycle events are delivered once per cycle, after flush, deduplicated per block.
- Every camera mutation passes through `clampZoom` and `clampPan`.

## Extension checklist

Adding a new document mutation:

1. Add a `Command` in [`src/controller/commands/`](./src/controller/commands/) whose `do()`
   snapshots before/after and returns `Patch[]`.
2. Expose it from the relevant `BlockAPI` sub-API, calling `engine.exec(...)` (use
   `beginBatch`/`endBatch` for compound edits).
3. Add typed property keys in [`property-keys.ts`](./src/block/property-keys.ts) if introducing
   new properties, and defaults in [`block-defaults.ts`](./src/block/block-defaults.ts).

Adding renderer behaviour:

1. Extend `RendererAdapter` in [`src/render-adapter.ts`](./src/render-adapter.ts) with a
   minimal, renderer-agnostic method or `on*` callback.
2. Implement it in [`src/konva/`](./src/konva/); route camera changes through the clamp helpers.
3. Surface committed interactions as commands and live/viewport signals as typed callbacks.

Before finishing, run the engine test suite (`vitest`) covering the touched area and update this
guide plus the [`README.md`](./README.md) if the public surface changed.

## Authoritative sources

- Runtime and boundaries: [`src/editx-engine.ts`](./src/editx-engine.ts), [`src/engine-core.ts`](./src/engine-core.ts), [`src/render-adapter.ts`](./src/render-adapter.ts)
- State and mutations: [`src/block/`](./src/block/), [`src/controller/commands/`](./src/controller/commands/), [`src/history-manager.ts`](./src/history-manager.ts), [`src/event-api.ts`](./src/event-api.ts)
- Interaction and rendering: [`src/editor/`](./src/editor/), [`src/konva/`](./src/konva/)
- Consumer API and install: [`README.md`](./README.md)
