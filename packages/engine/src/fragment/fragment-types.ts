import type { BlockData, DeepReadonly } from "../block/block.types";

export const EDITX_FRAGMENT_KIND = "editx-fragment" as const;
export const EDITX_FRAGMENT_SCHEMA_VERSION = 1 as const;
export const EDITX_FRAGMENT_FILE_EXTENSION = ".editx-fragment.json" as const;

export interface FragmentFrame {
  readonly width: number;
  readonly height: number;
}

export interface EditxFragment {
  readonly kind: typeof EDITX_FRAGMENT_KIND;
  readonly schemaVersion: typeof EDITX_FRAGMENT_SCHEMA_VERSION;
  readonly referenceFrame: FragmentFrame;
  readonly rootIds: readonly number[];
  readonly blocks: readonly DeepReadonly<BlockData>[];
}

export interface FragmentCreateOptions {
  readonly referenceFrame: FragmentFrame;
}

export interface FragmentTargetFrame extends FragmentFrame {
  readonly x: number;
  readonly y: number;
}

export interface FragmentInsertOptions {
  readonly target: {
    readonly parentId: number;
    readonly frame: FragmentTargetFrame;
  };
}

export interface FragmentInsertResult {
  readonly rootIds: readonly number[];
  readonly idMap: ReadonlyMap<number, number>;
}
