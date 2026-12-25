import { describe, expect, it } from "vitest";
import { documentFixture } from "./__tests__/document-validation-fixture";
import { IMAGE_ASSET_ID, IMAGE_SOURCE_ID, IMAGE_SRC } from "./block/property-keys";
import { DocumentValidationError } from "./document-validation-error";
import { EditxEngine } from "./editx-engine";

describe("stable asset document validation", () => {
  it("keeps URL-only schema-v1 documents compatible", async () => {
    const { document, ids } = await documentFixture();
    document.scene.blocks.find((block) => block.id === ids.page)!.properties[IMAGE_SRC] =
      "legacy.png";
    await expect(
      new EditxEngine({ renderer: undefined }).document.loadFromString(JSON.stringify(document)),
    ).resolves.toBeUndefined();
  });

  it.each([
    { sourceId: "source", assetId: "", url: "" },
    { sourceId: "", assetId: "asset", url: "" },
    { sourceId: "source", assetId: "asset", url: "legacy.png" },
  ])("rejects incomplete or URL-conflicting references: %o", async (values) => {
    const { document, ids } = await documentFixture();
    const page = document.scene.blocks.find((block) => block.id === ids.page)!;
    page.properties[IMAGE_SOURCE_ID] = values.sourceId;
    page.properties[IMAGE_ASSET_ID] = values.assetId;
    page.properties[IMAGE_SRC] = values.url;

    await expect(
      new EditxEngine({ renderer: undefined }).document.loadFromString(JSON.stringify(document)),
    ).rejects.toBeInstanceOf(DocumentValidationError);
  });
});
