import type { EditxEngine } from "@editx/engine";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { I18nProvider } from "../../../i18n/i18n-context";
import { TooltipProvider } from "../../ui";
import { TypefaceSelect } from "./typeface-select.component";

const definition = {
  sourceId: "brand",
  id: "inter",
  family: "Inter",
  faces: [{ id: "regular", weight: "400", style: "normal" }],
} as const;
const reference = { sourceId: "brand", typefaceId: "inter", faceId: "regular" } as const;

function renderSelect(engine: EditxEngine, definitions = [definition], fontFaces = [reference]) {
  render(
    <I18nProvider>
      <TooltipProvider>
        <TypefaceSelect
          engine={engine}
          fontFamilies={["Arial"]}
          fontFaces={fontFaces}
          definitions={definitions}
          fontFamily="Inter"
          fontFace={reference}
          onFontFamily={vi.fn()}
          onFontFace={vi.fn()}
        />
      </TooltipProvider>
    </I18nProvider>,
  );
}

describe("TypefaceSelect", () => {
  afterEach(cleanup);

  it("preserves exact selection and shows its loading state", () => {
    const engine = {
      typeface: {
        acquire: vi.fn(() => new Promise(() => {})),
        getState: vi.fn(() => ({ status: "loading" })),
      },
    } as unknown as EditxEngine;
    renderSelect(engine);

    expect(screen.getByRole("combobox", { name: "Font" }).textContent).toContain(
      "Inter 400 normal — Loading",
    );
  });

  it("shows a defined authored face as missing when it is no longer listed", () => {
    const engine = {
      typeface: {
        acquire: vi.fn(),
        getState: vi.fn(() => ({ status: "loaded", family: "Inter" })),
      },
    } as unknown as EditxEngine;
    renderSelect(engine, [definition], []);

    expect(screen.getByRole("combobox", { name: "Font" }).textContent).toContain(
      "Inter 400 normal — Missing",
    );
  });
});
