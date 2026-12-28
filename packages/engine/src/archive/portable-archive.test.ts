import { unzipSync, zipSync } from "fflate";
import { describe, expect, it, vi } from "vitest";
import { EDITX_TEMPLATE_KIND } from "../document-types";
import { EditxEngine } from "../editx-engine";
import { PortableArchiveDependencyError, readEditxArchive } from "./index";

const imageData =
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAAC0lEQVR4nGNgAAIAAAUAAXpeqz8AAAAASUVORK5CYII=";
const imageBytes = Uint8Array.from(atob(imageData), (value) => value.charCodeAt(0));
const zipOptions = { mtime: new Date(1980, 0, 1), attrs: 0, os: 0 } as const;

async function imageDocument(
  resolver?: ConstructorParameters<typeof EditxEngine>[0]["imageAssetResolver"],
) {
  const engine = new EditxEngine({ imageAssetResolver: resolver });
  await engine.scene.create();
  const image = engine.block.create("image");
  engine.block.appendChild(engine.getActivePage()!, image);
  engine.block.setImageSource(image, {
    type: "asset",
    sourceId: "source/with/slash",
    assetId: "asset/with/slash",
  });
  return { engine, image };
}

describe("portable archive v2", () => {
  it("is deterministic, strict by default, and preserves authored exact identities", async () => {
    const { engine } = await imageDocument(() => ({
      bytes: imageBytes,
      mimeType: "image/png",
    }));
    const before = engine.document.saveToString();
    const first = await engine.document.saveToPortableArchive();
    const second = await engine.document.saveToPortableArchive();

    expect(first.bytes).toEqual(second.bytes);
    expect(first.report.selfContained).toBe(true);
    const archive = readEditxArchive(first.bytes);
    expect(archive.manifest).toMatchObject({ schemaVersion: 2, selfContained: true });
    expect(archive.documentJson).toBe(before);
    if (!("resources" in archive)) throw new Error("Expected v2");
    expect(archive.resources.images[0]).toMatchObject({
      sourceId: "source/with/slash",
      assetId: "asset/with/slash",
      digest: "43739c566e26fd7cb88f69d3864ea34740372f5ee99acac169e090beffbce5c6",
    });
    expect(archive.resources.images[0]?.member).not.toContain("source/with/slash");
  });

  it("rejects unresolved dependencies in strict mode and reports explicit partial output", async () => {
    const { engine } = await imageDocument(() => ({ url: "https://host/image.png" }));
    await expect(engine.document.saveToPortableArchive()).rejects.toBeInstanceOf(
      PortableArchiveDependencyError,
    );

    const partial = await engine.document.saveToPortableArchive({ mode: "allow-partial" });
    expect(partial.report).toMatchObject({
      selfContained: false,
      resources: {
        missing: [
          {
            resource: {
              type: "image",
              sourceId: "source/with/slash",
              assetId: "asset/with/slash",
            },
            reason: "resolver-returned-url",
          },
        ],
      },
    });

    expect(readEditxArchive(partial.bytes).manifest.selfContained).toBe(false);
  });

  it("never fetches authored URLs and accepts only valid intrinsic image data", async () => {
    const resolver = vi.fn(() => ({ bytes: imageBytes }));
    const engine = new EditxEngine({ imageAssetResolver: resolver });
    await engine.scene.create();
    const image = engine.block.create("image");
    engine.block.appendChild(engine.getActivePage()!, image);
    engine.block.setImageSource(image, { type: "url", url: "https://host.test/image.png" });
    await expect(engine.document.saveToPortableArchive()).rejects.toMatchObject({
      report: { resources: { missing: [{ reason: "external-url" }] } },
    });
    expect(resolver).not.toHaveBeenCalled();

    engine.block.setImageSource(image, {
      type: "url",
      url: `data:image/png;base64,${imageData}`,
    });
    await expect(engine.document.saveToPortableArchive()).resolves.toMatchObject({
      report: { selfContained: true },
    });
  });

  it("deduplicates content while keeping collision-safe reference mappings", async () => {
    const { engine } = await imageDocument(() => ({
      bytes: imageBytes,
      mimeType: "image/png",
    }));
    const second = engine.block.create("image");
    engine.block.appendChild(engine.getActivePage()!, second);
    engine.block.setImageSource(second, {
      type: "asset",
      sourceId: "source",
      assetId: "different",
    });

    const result = await engine.document.saveToPortableArchive();
    const archive = readEditxArchive(result.bytes);
    if (!("resources" in archive)) throw new Error("Expected v2");
    expect(archive.resources.images).toHaveLength(2);
    expect(new Set(archive.resources.images.map((item) => item.member)).size).toBe(1);
    expect(
      Object.keys(unzipSync(result.bytes)).filter((path) => path.startsWith("assets/")),
    ).toHaveLength(1);
  });

  it("packages v9 image-binding authored fallbacks while a variable override is active", async () => {
    const engine = new EditxEngine({
      imageAssetResolver: () => ({ bytes: imageBytes, mimeType: "image/png" }),
    });
    await engine.scene.create();
    engine.document.setProperties({
      kind: EDITX_TEMPLATE_KIND,
      metadata: { name: "Fallback", description: "", tags: [], preview: null },
    });
    const image = engine.block.create("image");
    engine.block.appendChild(engine.getActivePage()!, image);
    engine.block.setImageSource(image, {
      type: "asset",
      sourceId: "catalog",
      assetId: "fallback",
    });
    const variableId = engine.template.createVariable({
      type: "image",
      key: "photo",
      required: false,
      defaultValue: null,
    });
    await engine.template.createImageBinding({
      variableId,
      blockId: image,
      property: "imageSource",
    });
    const payload = JSON.parse(engine.document.saveToString());
    payload.variables[0].currentValue = { sourceId: "catalog", assetId: "override" };
    await engine.document.loadFromString(JSON.stringify(payload));
    const archive = readEditxArchive((await engine.document.saveToPortableArchive()).bytes);
    if (!("resources" in archive)) throw new Error("Expected v2");
    expect(archive.resources.images).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ sourceId: "catalog", assetId: "fallback" }),
        expect.objectContaining({ sourceId: "catalog", assetId: "override" }),
      ]),
    );
  });

  it("captures JSON before awaiting without touching navigation or history", async () => {
    let release!: () => void;
    const wait = new Promise<void>((resolve) => {
      release = resolve;
    });
    const { engine } = await imageDocument(async () => {
      await wait;
      return { bytes: imageBytes, mimeType: "image/png" };
    });
    const scene = engine.getActiveScene();
    const page = engine.getActivePage();
    const captured = engine.document.saveToString();
    const saving = engine.document.saveToPortableArchive();
    engine.block.setName(page!, "changed while saving");
    release();
    const result = await saving;
    expect(readEditxArchive(result.bytes).documentJson).toBe(captured);
    expect(engine.getActiveScene()).toBe(scene);
    expect(engine.getActivePage()).toBe(page);
    expect(engine.canUndo()).toBe(true);
  });

  it("rejects tampered, missing, and unexpected resource members", async () => {
    const { engine } = await imageDocument(() => ({
      bytes: imageBytes,
      mimeType: "image/png",
    }));
    const { bytes } = await engine.document.saveToPortableArchive();
    const entries = unzipSync(bytes);
    const member = Object.keys(entries).find((path) => path.startsWith("assets/"))!;

    const tampered = { ...entries, [member]: new Uint8Array([1, 2, 3]) };
    expect(() => readEditxArchive(zipSync(tampered, zipOptions))).toThrowError(
      expect.objectContaining({ code: "INTEGRITY_CHECK_FAILED" }),
    );
    const missing = { ...entries };
    delete missing[member];
    expect(() => readEditxArchive(zipSync(missing, zipOptions))).toThrowError(
      expect.objectContaining({ code: "MISSING_MEMBER" }),
    );
    const unexpected = {
      ...entries,
      [`assets/${"a".repeat(64)}.bin`]: imageBytes,
    };
    expect(() => readEditxArchive(zipSync(unexpected, zipOptions))).toThrowError(
      expect.objectContaining({ code: "UNKNOWN_MEMBER" }),
    );
  });

  it("reopens exact images offline in a fresh engine and replaces archive resources", async () => {
    const { engine: source } = await imageDocument(() => ({
      bytes: imageBytes,
      mimeType: "image/png",
    }));
    const portable = await source.document.saveToPortableArchive();
    const target = new EditxEngine();
    await target.scene.create();
    await target.document.loadFromArchive(portable.bytes);
    const beforeFailedOpen = target.document.saveToString();
    const resolved = await target.imageAsset._resolveForArchive({
      sourceId: "source/with/slash",
      assetId: "asset/with/slash",
    });
    expect(resolved.bytes).toEqual(imageBytes);

    const entries = unzipSync(portable.bytes);
    const member = Object.keys(entries).find((path) => path.startsWith("assets/"))!;
    entries[member] = new Uint8Array([0]);
    await expect(
      target.document.loadFromArchive(zipSync(entries, zipOptions)),
    ).rejects.toBeDefined();
    expect(target.document.saveToString()).toBe(beforeFailedOpen);
    expect(
      (
        await target.imageAsset._resolveForArchive({
          sourceId: "source/with/slash",
          assetId: "asset/with/slash",
        })
      ).bytes,
    ).toEqual(imageBytes);

    await target.document.loadFromArchive(source.document.saveToArchive());
    await expect(
      target.imageAsset._resolveForArchive({
        sourceId: "source/with/slash",
        assetId: "asset/with/slash",
      }),
    ).rejects.toMatchObject({ code: "NO_RESOLVER" });
  });
});
