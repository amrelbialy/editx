import { afterEach, describe, expect, it, vi } from "vitest";
import { TEXT_RUNS } from "../block";
import { EDITX_TEMPLATE_KIND } from "../document-types";
import { EditxEngine } from "../editx-engine";
import { readEditxArchive } from "./index";

const faces = ["whole", "literal", "null-ref", "short-first", "short-omitted"] as const;
const reference = (faceId: (typeof faces)[number]) => ({
  sourceId: "fonts",
  typefaceId: "template",
  faceId,
});

function installFontApi() {
  class MockFontFace {
    constructor(
      readonly family: string,
      readonly source: string | ArrayBuffer,
    ) {}
    load(): Promise<MockFontFace> {
      return Promise.resolve(this);
    }
  }
  vi.stubGlobal("FontFace", MockFontFace);
  vi.stubGlobal("document", { fonts: {} });
}

async function templateWithAuthoredFonts() {
  installFontApi();
  const engine = new EditxEngine({
    typefaces: [
      {
        sourceId: "fonts",
        id: "template",
        family: "Template Sans",
        faces: faces.map((id) => ({ id, weight: "400", style: "normal" })),
      },
    ],
    typefaceResolver: () => ({
      bytes: new Uint8Array([0, 1, 0, 0, 0, 0, 0, 0]),
      embeddingPermission: "allowed",
    }),
  });
  await engine.scene.create();
  engine.document.setProperties({
    kind: EDITX_TEMPLATE_KIND,
    metadata: { name: "Fonts", description: "", tags: [], preview: null },
  });
  const emptyId = engine.template.createVariable({
    type: "text",
    key: "empty",
    required: false,
    defaultValue: null,
  });
  const shortId = engine.template.createVariable({
    type: "text",
    key: "short",
    required: false,
    defaultValue: "x",
  });
  const pageId = engine.getActivePage()!;
  const whole = engine.block.create("text");
  engine.block.setProperty(whole, TEXT_RUNS, [
    { text: "authored", style: { fontFace: reference("whole") } },
  ]);
  engine.block.appendChild(pageId, whole);
  engine.template.createBinding({ variableId: emptyId, blockId: whole, property: "text" });

  const inline = engine.block.create("text");
  engine.block.appendChild(pageId, inline);
  engine.template.createInlineTextBinding({
    blockId: inline,
    property: "text",
    source: [
      { kind: "literal", text: "L", style: { fontFace: reference("literal") } },
      {
        kind: "variable",
        variableId: emptyId,
        stylePattern: [{ weight: 1, style: { fontFace: reference("null-ref") } }],
      },
      {
        kind: "variable",
        variableId: shortId,
        stylePattern: [
          { weight: 1, style: { fontFace: reference("short-first") } },
          { weight: 1, style: { fontFace: reference("short-omitted") } },
        ],
      },
    ],
  });
  expect(engine.block.getTextRuns(whole)).toEqual([]);
  expect(engine.block.getTextRuns(inline)).toHaveLength(2);
  return engine;
}

afterEach(() => vi.unstubAllGlobals());

describe("template binding font inventories", () => {
  it("portable writer and reader include exact fonts omitted from resolved runs", async () => {
    const engine = await templateWithAuthoredFonts();
    const result = await engine.document.saveToPortableArchive();
    expect(new Set(result.report.resources.fonts.map(({ faceId }) => faceId))).toEqual(
      new Set(faces),
    );

    const archive = readEditxArchive(result.bytes);
    if (!("resources" in archive)) throw new Error("Expected portable archive");
    expect(new Set(archive.resources.fonts.map(({ faceId }) => faceId))).toEqual(new Set(faces));
  });

  it("v1 manifests report exact fonts from whole and inline authored sources", async () => {
    const engine = await templateWithAuthoredFonts();
    const archive = readEditxArchive(engine.document.saveToArchive());
    if (!("fonts" in archive)) throw new Error("Expected archive v1");
    expect(
      new Set(
        archive.fonts.dependencies
          .filter(({ sourceId }) => sourceId === "fonts")
          .map(({ faceId }) => faceId),
      ),
    ).toEqual(new Set(faces));
    expect(archive.fonts.dependencies).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          faceId: "whole",
          locations: [
            expect.objectContaining({
              property: "bindings/0/stylePattern/0.style.fontFamily",
            }),
          ],
        }),
        expect.objectContaining({
          faceId: "short-omitted",
          locations: [
            expect.objectContaining({
              property: "inlineTextBindings/0/source/2/stylePattern/1.style.fontFamily",
            }),
          ],
        }),
      ]),
    );
  });
});
