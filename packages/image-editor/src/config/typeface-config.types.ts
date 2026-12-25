import type { TypefaceDefinition, TypefaceResolver } from "@editx/engine";

export interface TypefaceProviderConfig {
  /** Typeface metadata installed into this editor's engine instance. */
  definitions: readonly TypefaceDefinition[];
  /** Resolves a configured exact face when the engine needs to render it. */
  resolver: TypefaceResolver;
}
