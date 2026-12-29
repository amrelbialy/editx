# Configure Text

Control the fonts, defaults, and rich preset catalog of the **Text** tool with
`config.text`. Presets can insert one styled text block or a complete, editable
composition of text and shape blocks, organized in a searchable gallery.

```tsx
import { ImageEditor } from "@editx/image-editor";

<ImageEditor
  src="/photo.jpg"
  config={{
    text: {
      fonts: ["Poppins", "Roboto Mono", "Playfair Display"],
      defaultFontFamily: "Poppins",
      defaultFontSize: 32,
      defaultColor: "#ffffff",
      defaultFontWeight: "normal",
      defaultFontStyle: "normal",
      defaultTextAlign: "left",
      defaultLineHeight: 1.2,
      defaultLetterSpacing: 0,
      minFontSize: 8,
      maxFontSize: 400,
      additionalPresetGroups: [{
        id: "brand",
        label: "Brand",
        presets: [{
          id: "brand-title",
          label: "Brand title",
          blocks: [{ text: "Brand title", fontSizeScale: 3, fontWeight: "bold" }],
        }],
      }],
    },
    // Shared swatch palette for every colour picker (text, shapes, background):
    colors: ["#ffffff", "#111827", "#4f46e5", "#e11d48", "#16a34a", "#f59e0b"],
  }}
/>
```

| Option | Purpose |
|---|---|
| `fonts` | Ordered list shown in every font picker (previewed in their own typeface). |
| `fontFaces` | Ordered exact `{ sourceId, typefaceId, faceId }` references shown in font pickers. |
| `defaultFontFamily` | Family for new text (falls back to `fonts[0]`). |
| `defaultFontFace` | Exact provider-backed face for new plain text. |
| `defaultFontSize` | Reference size — see the scaling note below. |
| `defaultColor` | Fill colour for new text. |
| `defaultFontWeight` | `"normal"` or `"bold"` for new text (a preset's own weight wins). |
| `defaultFontStyle` | `"normal"` or `"italic"` for new text. |
| `defaultTextAlign` | `"left"`, `"center"`, or `"right"` for new text. |
| `defaultLineHeight` | Line height for new text. |
| `defaultLetterSpacing` | Letter spacing (px) for new text. |
| `minFontSize` / `maxFontSize` | Bounds for the font-size input (defaults `1` / `500`). |
| `presetGroups` | Categorized rich presets; replaces the built-in catalog. |
| `additionalPresetGroups` | Categories appended to the built-ins; matching group ids merge their presets. |
| `presets` | Deprecated flat style list retained for compatibility. Prefer `presetGroups`. |

## Provider-backed exact faces

Use `typefaceProvider` when a family name is not precise enough. Definitions are
metadata; the resolver supplies the browser-loadable URL or bytes on demand.

```tsx
const regular = { sourceId: "brand", typefaceId: "acme", faceId: "regular" };
const bold = { sourceId: "brand", typefaceId: "acme", faceId: "bold" };
const config = {
  typefaceProvider: {
    definitions: [{
      sourceId: "brand",
      id: "acme",
      family: "Acme Sans",
      faces: [
        { id: "regular", weight: "400", style: "normal" },
        { id: "bold", weight: "700", style: "normal" },
      ],
    }],
    resolver: (ref: typeof regular) => ({ url: `/fonts/${ref.faceId}.woff2` }),
  },
  text: {
    fonts: ["Arial"],
    fontFaces: [regular, bold],
    defaultFontFace: regular,
  },
};

// React
<ImageEditor src="/photo.jpg" config={config} />
```

The same immutable config works through the vanilla and custom-element entry
points:

```ts
// Vanilla
const editor = createImageEditor("#editor", { src: "/photo.jpg", config });
editor.update({ config: nextConfig });

// Custom element (complex config is a JS property, not an attribute)
const element = document.querySelector("editx-image-editor");
element.config = config;
element.config = nextConfig;
```

Changing the config replaces this engine's provider registrations without
editing authored runs or adding history. An authored exact face removed from the
picker remains in the document and appears as **Missing**. Duplicate definitions,
duplicate picker references, and unknown picker/default references reject the
whole update before anything is installed. Bold and italic select a unique,
explicitly listed face of the same typeface when available; otherwise the exact
reference is cleared and browser-managed styling is used.

`config.colors` (a top-level option, sibling of `text`) sets the **swatch palette**
shown in every colour picker — text fill, shape fill, and background. Users can
still enter any custom hex; the palette is just the quick-pick row.

## Customize the gallery

Use `presetGroups` when your catalog should completely replace the built-ins.
Use `additionalPresetGroups` to keep the built-ins and append your own groups.
An additional group whose `id` matches a built-in group, such as `styles`,
appends its presets to that row. Empty and duplicate ids are ignored; the first
group or preset id wins. The gallery searches translated group labels and preset
labels.

## Rich text presets

Each modern preset contains one or more required `blocks`. They remain the
canonical source for text content and style. Omit block geometry for a centered,
auto-sized style preset. For layered combinations, add `composition.elements`;
the composition owns normalized page geometry and back-to-front ordering.

```tsx
text: {
  defaultFontSize: 32,
  presetGroups: [{
    id: "brand",
    label: "Brand",
    presets: [{
      id: "highlight",
      label: "Highlight",
      blocks: [{
        text: "Brand",
        fontSizeScale: 2,
        backgroundColor: "#fde68a",
        transform: "uppercase",
        runOverrides: [
          { start: 0, end: 1, style: { backgroundColor: null } },
          { start: 1, end: 3, style: { backgroundColor: "#86efac" } },
        ],
      }],
    }],
  }],
}
```

### Layered text combinations

Composition text elements reference a `blocks` index exactly once. Referenced
blocks must not also define `x`, `y`, `width`, or `height`. Shape elements carry
the same real shape/fill/stroke data as shape presets, so inserted banners,
dividers, and badges remain editable graphics rather than text backgrounds.

```tsx
{
  id: "announcement",
  label: "Announcement",
  blocks: [{ text: "New collection", fontSizeScale: 2, fontWeight: "bold", fill: "#ffffff" }],
  composition: {
    elements: [
      {
        kind: "shape",
        layout: { x: 0.15, y: 0.42, width: 0.7, height: 0.16 },
        shape: { kind: "rect", cornerRadius: 12 },
        fill: { kind: "color", color: "#dc2626" },
      },
      {
        kind: "text",
        block: 0,
        layout: { x: 0.22, y: 0.46, width: 0.56, height: 0.08 },
        widthMode: "auto",
      },
    ],
  },
}
```

`widthMode` defaults to `"fixed"` when omitted. Use `"auto"` for short labels
and headlines; use `"fixed"` for wrapping or multiline copy. Existing presets
without `composition` keep their legacy behavior: a single non-curved block is
auto width, legacy multi-block presets are fixed width, and curved text does not
implicitly enable auto width. Published Editx thumbnails are generated from
`blocks` and `composition`. For a custom preset, supply `thumbnailUrl` to show
an image; otherwise the tile displays only its label. The deprecated optional
`preview` field is accepted for compatibility.

`runOverrides` use half-open UTF-16 offsets: `[start, end)`. Ranges must contain
at least one code unit, stay within `text`, use integer boundaries, and must not
split a surrogate pair; invalid ranges are skipped. Overlapping overrides are
applied in authored order, with later values winning per property. An omitted
property inherits the earlier/base value, while `null` explicitly clears it.

`transform` is the preferred casing field and takes precedence over deprecated
`textTransform`, both on blocks and run overrides. A solid `fill` clears an
inherited gradient unless that same update also supplies `fillGradient`.

## How `defaultFontSize` is applied

`defaultFontSize` is a **reference size at a 1080px canvas**, not a literal pixel
value. The size applied to a new block is scaled to the canvas and the chosen
preset:

```
appliedSize = round(defaultFontSize × preset.fontSizeScale × min(pageW, pageH) / 1080)
```

So `defaultFontSize: 32` on a 2160px-tall image with the Title preset
(`fontSizeScale: 3.75`) lands much larger than 32px — this keeps text proportionate
across image resolutions. Users can still fine-tune the exact px in the Text
Properties panel (bounded by `min/maxFontSize`).

Preset lengths such as letter spacing, stroke/shadow sizes, highlight padding
and radius, curve radius, and background-box dimensions are also authored in
1080-reference pixels and multiplied by `min(pageW, pageH) / 1080`. Block
composition geometry is normalized instead, using page fractions from `0` to `1`.

Load the matching web fonts yourself (e.g. via a `<link>` or `@font-face`) so the
names you list actually render.

**Verified by:** [tests/guides/configure-fonts.spec.tsx](../../tests/guides/configure-fonts.spec.tsx)
— adds a text block and asserts the font picker lists the configured fonts and
omits the defaults.
