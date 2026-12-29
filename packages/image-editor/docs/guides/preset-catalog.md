# Text and Shape Preset Catalogs

The editor uses the versioned Editx-hosted text and shape catalog by default.
To opt out of network requests, select the bundled **definitions**. They remain
editable but have no built-in thumbnail images:

```tsx
<ImageEditor src="/photo.jpg" config={{ presetCatalog: { source: { type: "bundled" } } }} />
```

## Use a self-hosted catalog

Host the generated static catalog on your CDN and provide an immutable manifest
URL with its exact version:

```tsx
<ImageEditor
  src="/photo.jpg"
  config={{
    presetCatalog: {
      source: {
        type: "remote",
        version: "2026.12.1",
        manifestUrl:
          "https://cdn.example.com/editx/catalog/2026.12.1/manifest.json",
      },
    },
  }}
/>
```

The URL path must contain the configured version as a directory. `latest` aliases are rejected
so a deployed editor always resolves a reproducible catalog.

The editor mounts immediately with local editable presets and placeholder previews.
A network error, malformed document, unsupported schema, or version mismatch
retains those presets and logs a warning. Loading the catalog
does not add undo history. The catalog downloads one JSON index; thumbnails load
as presets come into view. Each thumbnail shows a skeleton while loading.
Relative thumbnail URLs are resolved against the manifest. If a thumbnail fails,
its preview shows a placeholder icon and the named preset remains selectable.

Your CDN must permit browser `GET` requests from the embedding application's
origin (CORS) for the manifest, fragments, and any preset image fills used on the canvas.
Use immutable cache headers for versioned paths.

## Add a saved text preset

Schema v2 stores rich text as editable layers. In `text.groups[].presets`,
rich text presets use a `fragmentUrl` instead of `blocks` or `composition`:

```json
{
  "id": "brand-headline",
  "label": "Brand headline",
  "thumbnailUrl": "assets/brand-headline.png",
  "fragmentUrl": "fragments/brand-headline.editx-fragment.json"
}
```

Export the layers with `engine.fragment.create()` and host the JSON with its
thumbnail. URLs in the manifest resolve relative to the manifest. You can also
pass the same entry with an absolute URL in `config.text.additionalPresetGroups`
to keep the default catalog. The editor fetches the fragment on selection, not
while browsing. Shape recipes and simple one-block text styles remain supported;
remote rich-text recipes, schema v1 catalogs, and compatibility fallbacks are not.
Basic **Add Text** behavior continues to use the host's text defaults, while a
saved text preset keeps the styling captured in its fragment.

## Build the uploadable artifact

```bash
pnpm --filter @editx/image-editor build:catalog 2026.12.4
pnpm --filter @editx/image-editor check:catalog 2026.12.4
```

The deterministic artifact is written to
`dist/preset-catalog/2026.12.4/` at the repository root, outside the SDK package.
It contains `manifest.json`, fingerprinted thumbnail PNGs, and saved fragments
generated from the existing rich text definitions. Upload the
directory to your CDN, keeping its version in the path. Use a new catalog
version for every change; never overwrite a published version. Catalog versions
are independent of SDK versions. Deployment is not performed by this command.

## Consumer overrides

Existing precedence is unchanged independently for text and shapes:

1. `presetGroups`, including an empty array, replaces the selected catalog.
2. A non-empty legacy `presets` list replaces it when `presetGroups` is absent.
3. Otherwise the bundled or remote catalog is selected.
4. `additionalPresetGroups` is appended; matching group IDs merge.

Duplicate group and preset IDs remain first-wins. When both text and shape
configuration fully replace the catalog, Editx skips the remote request.
