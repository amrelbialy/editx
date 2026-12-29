import { useEffect, useMemo, useState } from "react";
import type { ImageEditorConfig } from "../config/config.types";
import {
  DEFAULT_PRESET_CATALOG_SOURCE,
  LOCAL_PRESET_CATALOG,
  type PresetCatalogGroups,
  replacesWholeCatalog,
  resolvePresetCatalogConfig,
} from "../config/preset-catalog";
import { parsePresetCatalog, resolveCatalogUrl } from "../config/preset-catalog-schema";

export function usePresetCatalog(config: ImageEditorConfig): ImageEditorConfig {
  const source = config.presetCatalog?.source ?? DEFAULT_PRESET_CATALOG_SOURCE;
  const version = source?.type === "remote" ? source.version : undefined;
  const manifestUrl = source?.type === "remote" ? source.manifestUrl : undefined;
  const isReplaced = replacesWholeCatalog(config);
  const [loaded, setLoaded] = useState<{
    version: string;
    manifestUrl: string;
    catalog: PresetCatalogGroups;
  }>();
  const catalog =
    loaded && loaded.version === version && loaded.manifestUrl === manifestUrl
      ? loaded.catalog
      : LOCAL_PRESET_CATALOG;

  const resolved = useMemo(
    () => (version === undefined ? config : resolvePresetCatalogConfig(config, catalog)),
    [catalog, config, version],
  );

  useEffect(() => {
    if (version === undefined || manifestUrl === undefined || isReplaced) return;
    const controller = new AbortController();
    const { signal } = controller;

    async function load(version: string, manifestUrl: string) {
      const url = resolveCatalogUrl(version, manifestUrl, document.baseURI);
      const response = await fetch(url.href, { signal });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const finalUrl = resolveCatalogUrl(version, response.url || url.href, url.href);
      const body: unknown = await response.json();
      const parsed = parsePresetCatalog(body, version, finalUrl.href);
      if (signal.aborted) return;
      setLoaded({
        version,
        manifestUrl,
        catalog: { text: parsed.text.groups, shapes: parsed.shapes.groups },
      });
    }

    void load(version, manifestUrl).catch((error: unknown) => {
      if (!signal.aborted) console.warn("[editx] Could not load the remote preset catalog:", error);
    });
    return () => controller.abort();
  }, [isReplaced, manifestUrl, version]);

  return resolved;
}
