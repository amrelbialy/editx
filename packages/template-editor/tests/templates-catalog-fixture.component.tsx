import { EditxEngine } from "@editx/engine";
import "../src/styles.css";
import { TemplateEditor } from "../src/template-editor";
import type { TemplateCatalogProvider } from "../src/template-editor.types";

const catalog: TemplateCatalogProvider = {
  listCategories: () => ({ items: [{ id: "social", label: "Social" }] }),
  listTemplates: () => ({
    items: [
      {
        id: "campaign",
        label: "Campaign",
        thumbnail: {
          url: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 4 3'%3E%3Cpath fill='teal' d='M0 0h4v3H0z'/%3E%3C/svg%3E",
        },
      },
    ],
  }),
  async getDocument() {
    const source = new EditxEngine();
    try {
      await source.scene.create();
      source.block.setName(source.scene.getPages()[0], "Campaign cover");
      source.block.setName(source.scene.addPage(), "Campaign offer");
      source.block.setName(source.scene.addPage(), "Campaign details");
      return { type: "json", json: source.document.saveToString() };
    } finally {
      source.dispose();
    }
  },
};

export function TemplatesCatalogFixture() {
  return (
    <div style={{ width: 900, height: 640 }}>
      <TemplateEditor templateCatalog={catalog} />
    </div>
  );
}
