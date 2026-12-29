import type { EditorPlugin, EditorPluginContext, ImageAssetSource } from "@editx/engine";
import {
  createUnsplashAssetSource,
  type UnsplashAssetSourceOptions,
} from "../sources/unsplash-asset-source";

export type UnsplashPluginOptions = UnsplashAssetSourceOptions;

/** Registers Unsplash search as an image source through the host app's server-side proxy. */
export class UnsplashPlugin implements EditorPlugin {
  readonly id = "editx.unsplash";
  readonly source: ImageAssetSource;

  constructor(options: UnsplashPluginOptions) {
    this.source = createUnsplashAssetSource(options);
  }

  install({ asset }: EditorPluginContext): void {
    asset.addSource(this.source);
  }
}
