import type { AssetAPI } from "./asset-api";

/** Capabilities an editor exposes to plugins while installing them. */
export interface EditorPluginContext {
  readonly asset: AssetAPI;
}

/**
 * An editor integration (asset provider, catalog, ...) installed once during editor setup,
 * before the initial document loads. Editors own installation timing and UI placement.
 */
export interface EditorPlugin<TContext extends EditorPluginContext = EditorPluginContext> {
  readonly id: string;
  install(context: TContext): void | Promise<void>;
}

/** Install plugins sequentially after validating that plugin ids are unique. */
export async function installEditorPlugins<TContext extends EditorPluginContext>(
  plugins: readonly EditorPlugin<TContext>[],
  context: TContext,
): Promise<void> {
  const ids = new Set<string>();
  for (const { id } of plugins) {
    if (typeof id !== "string" || !id.trim()) throw new Error("Plugin id must not be empty.");
    if (ids.has(id)) throw new Error(`Duplicate plugin id "${id}".`);
    ids.add(id);
  }
  for (const plugin of plugins) await plugin.install(context);
}
