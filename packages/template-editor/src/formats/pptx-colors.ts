import { child, color } from "./format-model";
import { DRAWING, PPT, readPart, relationships } from "./pptx-package";

const defaultColorMap = new Map([
  ["bg1", "lt1"],
  ["tx1", "dk1"],
  ["bg2", "lt2"],
  ["tx2", "dk2"],
]);

function explicitColor(value: Element | null | undefined): string | undefined {
  if (value?.localName === "srgbClr") return color(`#${value.getAttribute("val") ?? ""}`);
  if (value?.localName === "sysClr") return color(`#${value.getAttribute("lastClr") ?? ""}`);
}

function overrideMapping(root: Element | undefined) {
  const override = child(root, "clrMapOvr");
  return {
    map: child(override, "overrideClrMapping"),
    useMaster: !!child(override, "masterClrMapping"),
  };
}

export function createPptxColorReader(zip: Record<string, Uint8Array>) {
  function readLayoutColors(path: string) {
    const layout = readPart(zip, path, "sldLayout", PPT);
    const masterPath = relationships(zip, path, "slideMaster").values().next().value;
    const master = readPart(zip, masterPath, "sldMaster", PPT);
    const themePath = masterPath
      ? relationships(zip, masterPath, "theme").values().next().value
      : undefined;
    const theme = readPart(zip, themePath, "theme", DRAWING);
    const palette = new Map<string, string>();
    for (const entry of child(child(theme, "themeElements"), "clrScheme")?.children ?? []) {
      const value = explicitColor(entry.firstElementChild);
      if (value) palette.set(entry.localName, value);
    }
    return { palette, master: child(master, "clrMap"), layout: overrideMapping(layout).map };
  }

  const layouts = new Map<string, ReturnType<typeof readLayoutColors>>();
  return (slidePath: string, slide: Element | undefined) => {
    let initialized = false;
    let inherited: ReturnType<typeof readLayoutColors> | undefined;
    const override = overrideMapping(slide);
    return (node: Element | undefined, warn: () => void): string | undefined => {
      const fill = child(node, "solidFill")?.firstElementChild;
      if (fill?.localName !== "schemeClr") return explicitColor(fill);
      if (!initialized) {
        initialized = true;
        const path = relationships(zip, slidePath, "slideLayout").values().next().value;
        if (path) {
          inherited = layouts.get(path) ?? readLayoutColors(path);
          layouts.set(path, inherited);
        }
      }
      const map = override.map ?? (override.useMaster ? inherited?.master : inherited?.layout);
      const key = fill.getAttribute("val") ?? "";
      const mapped = map?.getAttribute(key) ?? inherited?.master?.getAttribute(key);
      const value = inherited?.palette.get(mapped ?? defaultColorMap.get(key) ?? key);
      if (!value || fill.children.length > 0) warn();
      return value;
    };
  };
}
