# Editx — Changelog

## Unreleased

- Allow image export for regular designs while retaining template preflight
  checks for templates.

- Coalesce navigation panel refreshes from the same edit and reuse each
  layer's permission result for its lock state.

## 0.1.0-alpha.0

- Wrap template category filters to keep them visible without a nested horizontal scrollbar.
- Align template thumbnails and titles when card names wrap.
- Align the shell with the image editor and IMG.LY: combine Pages and Layers in one panel, show
  the page toolbar (Resize, Color) only when a page is selected, restructure Document into Page
  Settings with a Resize Page sub-panel, and group the Inspector into rename, Layer, Position &
  Size, and Character sections. Port the image editor's properties toolbar, style panels, and zoom
  menu. Save downloads the design when no host `onSave` is provided.
- Add a host-supplied Templates catalog with abortable category/search browsing, paged More
  views, accessible thumbnail controls, and validated JSON/archive opening.
- Protect dirty document replacement for both templates and imports through an optional shared
  confirmation callback; successful replacement clears selection and history and marks clean.
- Add host-backed JSON save, validated initial-document loading and import, preflight-gated
  current/selected/all page image export, JSON design export, and portable archive export with
  explicit missing-resource review.
- Add creator, personalization, and preview modes with React-controlled mode transitions,
  vanilla `update()`, capability-aware content controls, placeholder replacement, and
  required-content preflight feedback.
- Initialize template documents before readiness and add the Variables dock, current content
  record and preflight validation previews, Inspector property/text/image binding controls, and
  image-placeholder policy editing.
- Add the active-page Document panel with local px/in/cm/mm display conversion, resize presets,
  undoable dimensions, and background editing.
- Add Text, Shapes, Images, and Uploads dock panels, typeface browsing, and optional abortable
  React/vanilla `assetSources` and `typefaceSources` registries with stable engine references.
- Add categorized text and shape preset galleries with previews, styled and curved text, text
  combinations, image fills backed by asset references, and a 5 MB upload limit.
- Restyle the editor shell, dock, panels, contextual controls, and Inspector with the shared
  image-editor visual vocabulary and accessible Lucide icon actions.
- Add the docked Inspector with alignment, transform, opacity, image flip, shape, fill, stroke,
  shadow, and template permission controls.
- Add a responsive editor dock, combined Pages and Layers panel, undoable layer actions,
  a zoom menu, and editor-scoped keyboard shortcuts.
- Add a selection-aware contextual bar for text, shapes, images, and page properties, with
  capability-gated formatting, layout, and block actions.
- Add a page strip with undoable page management and a layers panel synchronized with canvas
  selection.

- Add the F2 Konva canvas shell with loading and normalized initialization-error surfaces.
- Add a top toolbar with zoom percentage/reset, zoom, fit, undo, and redo controls backed by
  engine notifications.
- Add portable shared theme options for React and vanilla mounts, with light defaults and
  customizable semantic colors, radius, and font.
- Preserve the F1 React and vanilla lifecycle: the package owns and disposes the engine, clears
  initial history before readiness, isolates consumer callbacks, and suppresses callbacks after
  unmount or destruction.
- Create the package-owned engine with an empty 1080×1080 page.
- Add a stylesheet entry containing shared UI token mappings and scoped template-editor styles,
  and re-export `EditxEngine`.
