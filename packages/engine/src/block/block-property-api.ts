import { ReplaceImageSourceCommand } from "../controller/commands";
import type { EngineCore } from "../engine-core";
import { assertUnboundImageSourceChange } from "../image-binding-operations";
import { assertImagePlaceholderCropAllowed } from "../image-placeholder-permissions";
import type { Color, PropertyValue } from "./block.types";
import * as H from "./block-api-helpers";
import {
  FILL_IMAGE_ASSET_ID,
  FILL_IMAGE_SOURCE_ID,
  FILL_IMAGE_SRC,
  IMAGE_ASSET_ID,
  IMAGE_SOURCE_ID,
  IMAGE_SRC,
} from "./property-keys";

const STABLE_SOURCE_KEYS = new Set<string>([
  IMAGE_SOURCE_ID,
  IMAGE_ASSET_ID,
  FILL_IMAGE_SOURCE_ID,
  FILL_IMAGE_ASSET_ID,
]);
const SOURCE_KEYS = new Set<string>([IMAGE_SRC, FILL_IMAGE_SRC, ...STABLE_SOURCE_KEYS]);

/** Generic property CRUD on blocks — getFloat/setFloat, getString/setString, etc. */
export class BlockPropertyAPI {
  #engine: EngineCore;

  constructor(engine: EngineCore) {
    this.#engine = engine;
  }

  onStateChanged(ids: number[], cb: (changedIds: number[]) => void): () => void {
    const handler = (...args: unknown[]) => {
      const changed = args[0] as number[];
      if (ids.length === 0) {
        cb(changed);
        return;
      }
      const overlap = changed.filter((id) => ids.includes(id));
      if (overlap.length > 0) cb(overlap);
    };
    this.#engine.on("block:stateChanged", handler);
    return () => this.#engine.off("block:stateChanged", handler);
  }

  getProperty(id: number, key: string): PropertyValue | undefined {
    return H.getProperty(this.#engine, id, key);
  }

  getFloat(id: number, key: string): number {
    return H.getFloat(this.#engine, id, key);
  }

  getString(id: number, key: string): string {
    return H.getString(this.#engine, id, key);
  }

  getBool(id: number, key: string): boolean {
    return H.getBool(this.#engine, id, key);
  }

  getColor(id: number, key: string): Color {
    return H.getColor(this.#engine, id, key);
  }

  setProperty(id: number, key: string, value: PropertyValue): void {
    if ((key === IMAGE_SRC || key === FILL_IMAGE_SRC) && typeof value === "string") {
      this.setString(id, key, value);
      return;
    }
    this.#guardSourceWrite(key);
    this.#guardPlaceholderCropWrite(id, key, value);
    H.setProperty(this.#engine, id, key, value);
  }

  setFloat(id: number, key: string, value: number): void {
    this.#guardSourceWrite(key);
    this.#guardPlaceholderCropWrite(id, key, value);
    H.setFloat(this.#engine, id, key, value);
  }

  setString(id: number, key: string, value: string): void {
    this.#guardStableSourceWrite(key);
    if (key === IMAGE_SRC || key === FILL_IMAGE_SRC) {
      const source = value ? { type: "url" as const, url: value } : { type: "none" as const };
      assertUnboundImageSourceChange(this.#engine, id, source, key === FILL_IMAGE_SRC);
      const command = new ReplaceImageSourceCommand(
        this.#engine._getBlockStore(),
        id,
        source,
        key === FILL_IMAGE_SRC,
      );
      this.#engine.exec(command);
      if (command.hasChanges) {
        this.#engine._deferNotification(() => this.#engine.emit("block:stateChanged", [id]));
      }
      return;
    }
    this.#guardPlaceholderCropWrite(id, key, value);
    H.setString(this.#engine, id, key, value);
  }

  setBool(id: number, key: string, value: boolean): void {
    this.#guardSourceWrite(key);
    this.#guardPlaceholderCropWrite(id, key, value);
    H.setBool(this.#engine, id, key, value);
  }

  setColor(id: number, key: string, value: Color): void {
    this.#guardSourceWrite(key);
    H.setColor(this.#engine, id, key, value);
  }

  findAllProperties(id: number): string[] {
    return this.#engine._getBlockStore().findAllProperties(id);
  }

  #guardStableSourceWrite(key: string): void {
    if (STABLE_SOURCE_KEYS.has(key)) {
      throw new TypeError("Stable image source pairs must be written with setImageSource");
    }
  }

  #guardSourceWrite(key: string): void {
    if (SOURCE_KEYS.has(key)) {
      throw new TypeError("Image source properties must be written with a typed source API");
    }
  }

  #guardPlaceholderCropWrite(id: number, key: string, value: PropertyValue): void {
    if (
      !SOURCE_KEYS.has(key) &&
      (key.startsWith("crop/") || key.startsWith("fill/image/")) &&
      this.#engine._getBlockStore().getProperty(id, key) !== value
    )
      assertImagePlaceholderCropAllowed(this.#engine, id);
  }
}
