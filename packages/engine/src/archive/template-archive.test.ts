import { unzipSync, zipSync } from "fflate";
import { describe, expect, it, vi } from "vitest";
import { EDITX_TEMPLATE_KIND } from "../document-types";
import { EditxEngine } from "../editx-engine";
import { readEditxArchive } from "./index";
import { sha256 } from "./sha256";

const imageData =
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAAC0lEQVR4nGNgAAIAAAUAAXpeqz8AAAAASUVORK5CYII=";
const imageBytes = Uint8Array.from(atob(imageData), (value) => value.charCodeAt(0));
const generatedPreview = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10, 7]);

async function templateEngine() {
  const resolver = vi.fn(() => ({ bytes: imageBytes, mimeType: "image/png" }));
  const engine = new EditxEngine({ imageAssetResolver: resolver });
  await engine.scene.create();
  const image = engine.block.create("image");
  engine.block.appendChild(engine.getActivePage()!, image);
  engine.block.setImageSource(image, {
    type: "asset",
    sourceId: "catalog",
    assetId: "shared",
  });
  engine.document.setProperties({
    kind: EDITX_TEMPLATE_KIND,
    metadata: {
      name: "Archive template",
      description: "",
      tags: [],
      preview: { sourceId: "catalog", assetId: "shared" },
    },
  });
  return { engine, resolver };
}

describe("template archives", () => {
  it("round-trips templates through archive v1 with a stable preview dependency", async () => {
    const { engine } = await templateEngine();
    const bytes = engine.document.saveToArchive({ preview: generatedPreview });
    const archive = readEditxArchive(bytes);
    expect(JSON.parse(archive.documentJson)).toMatchObject({ kind: EDITX_TEMPLATE_KIND });
    expect(archive.preview).toEqual(generatedPreview);
    if (!("assets" in archive)) throw new Error("Expected v1 archive");
    expect(archive.assets.dependencies).toContainEqual(
      expect.objectContaining({
        classification: "stable-reference",
        sourceId: "catalog",
        assetId: "shared",
        locations: [{ property: "metadata/preview" }],
      }),
    );

    const target = new EditxEngine();
    await target.document.loadFromArchive(bytes);
    expect(target.document.getProperties()).toEqual(engine.document.getProperties());
  });

  it("deduplicates portable preview and scene usage while keeping generated PNG separate", async () => {
    const { engine, resolver } = await templateEngine();
    const result = await engine.document.saveToPortableArchive({
      preview: generatedPreview,
    });
    const archive = readEditxArchive(result.bytes);
    if (!("resources" in archive)) throw new Error("Expected v2 archive");
    expect(archive.resources.images).toHaveLength(1);
    expect(archive.resources.images[0]).toMatchObject({
      sourceId: "catalog",
      assetId: "shared",
    });
    expect(resolver).toHaveBeenCalledOnce();
    expect(archive.preview).toEqual(generatedPreview);
    expect(Object.keys(unzipSync(result.bytes))).toEqual(
      expect.arrayContaining(["previews/preview.png", archive.resources.images[0].member]),
    );

    const target = new EditxEngine();
    await target.document.loadFromArchive(result.bytes);
    expect(target.document.getProperties()).toEqual(engine.document.getProperties());
  });

  it("rejects a hash-valid unusable template preview before document replacement", async () => {
    const { engine } = await templateEngine();
    const portable = await engine.document.saveToPortableArchive();
    const entries = unzipSync(portable.bytes);
    const resources = JSON.parse(new TextDecoder().decode(entries["resources/manifest.json"]));
    const image = resources.images[0];
    const unusable = new Uint8Array(45);
    unusable.set([137, 80, 78, 71, 13, 10, 26, 10]);
    const digest = sha256(unusable);
    delete entries[image.member];
    image.digest = digest;
    image.member = `assets/${digest}.bin`;
    image.byteLength = unusable.length;
    entries[image.member] = unusable;
    entries["resources/manifest.json"] = new TextEncoder().encode(JSON.stringify(resources));
    const malformed = zipSync(entries, {
      mtime: new Date(1980, 0, 1),
      attrs: 0,
      os: 0,
    });
    expect(() => readEditxArchive(malformed)).toThrowError(
      expect.objectContaining({
        code: "INVALID_ARCHIVE",
        entryPath: image.member,
      }),
    );

    const target = new EditxEngine();
    await target.scene.create();
    const before = target.document.saveToString();
    await expect(target.document.loadFromArchive(malformed)).rejects.toMatchObject({
      code: "INVALID_ARCHIVE",
      entryPath: image.member,
    });
    expect(target.document.saveToString()).toBe(before);
  });
});
