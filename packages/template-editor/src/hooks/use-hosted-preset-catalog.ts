import { useEffect, useState } from "react";
import type { HostedPresetCatalog } from "../config/hosted-preset.types";
import {
  DEFAULT_PRESET_CATALOG_SOURCE,
  parseHostedPresetCatalog,
  resolvePresetCatalogUrl,
} from "../config/hosted-preset-catalog";
import type { PresetCatalogOptions } from "../template-editor.types";

export type HostedPresetCatalogState =
  | { status: "bundled" }
  | { status: "loading" }
  | { status: "ready"; catalog: HostedPresetCatalog }
  | { status: "failed" };

/** Shared per manifest URL so the Text and Shapes panels reuse one request. */
const cache = new Map<string, Promise<HostedPresetCatalog>>();

async function fetchCatalog(version: string, manifestUrl: string): Promise<HostedPresetCatalog> {
  const url = resolvePresetCatalogUrl(version, manifestUrl, document.baseURI);
  const response = await fetch(url.href);
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const finalUrl = resolvePresetCatalogUrl(version, response.url || url.href, url.href);
  return parseHostedPresetCatalog(await response.json(), version, finalUrl.href);
}

export function loadHostedPresetCatalog(
  version: string,
  manifestUrl: string,
): Promise<HostedPresetCatalog> {
  const key = `${version}\n${manifestUrl}`;
  let pending = cache.get(key);
  if (!pending) {
    pending = fetchCatalog(version, manifestUrl);
    // Drop failures so a later mount can retry.
    pending.catch(() => cache.delete(key));
    cache.set(key, pending);
  }
  return pending;
}

export function clearHostedPresetCatalogCache(): void {
  cache.clear();
}

export function useHostedPresetCatalog(options?: PresetCatalogOptions): HostedPresetCatalogState {
  const source = options?.source ?? DEFAULT_PRESET_CATALOG_SOURCE;
  const version = source.type === "remote" ? source.version : undefined;
  const manifestUrl = source.type === "remote" ? source.manifestUrl : undefined;
  const [state, setState] = useState<HostedPresetCatalogState>(() =>
    version === undefined ? { status: "bundled" } : { status: "loading" },
  );

  useEffect(() => {
    if (version === undefined || manifestUrl === undefined) {
      setState({ status: "bundled" });
      return;
    }
    let active = true;
    setState({ status: "loading" });
    loadHostedPresetCatalog(version, manifestUrl).then(
      (catalog) => active && setState({ status: "ready", catalog }),
      () => active && setState({ status: "failed" }),
    );
    return () => {
      active = false;
    };
  }, [manifestUrl, version]);

  return state;
}
