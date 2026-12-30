import { strFromU8 } from "fflate";
import { parseXml } from "./format-model";

export const PPT = "http://schemas.openxmlformats.org/presentationml/2006/main";
export const DRAWING = "http://schemas.openxmlformats.org/drawingml/2006/main";
export const REL = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const PACKAGE_REL = "http://schemas.openxmlformats.org/package/2006/relationships";

type PackageParts = Record<string, Uint8Array>;

export function readPart(
  zip: PackageParts,
  path: string | undefined,
  root: string,
  namespace: string,
): Element | undefined {
  const bytes = path ? zip[path] : undefined;
  if (bytes) return parseXml(strFromU8(bytes), root, namespace);
}

export function relationships(zip: PackageParts, file: string, kind: string) {
  const split = file.lastIndexOf("/");
  const directory = file.slice(0, split + 1);
  const root = readPart(
    zip,
    `${directory}_rels/${file.slice(split + 1)}.rels`,
    "Relationships",
    PACKAGE_REL,
  );
  const result = new Map<string, string>();
  for (const rel of root?.children ?? []) {
    const id = rel.getAttribute("Id");
    const target = rel.getAttribute("Target");
    if (
      !id ||
      !target ||
      rel.getAttribute("TargetMode") === "External" ||
      rel.getAttribute("Type") !== `${REL}/${kind}` ||
      !/^[\w./-]+$/.test(target)
    )
      continue;
    const segments: string[] = [];
    for (const part of (target.startsWith("/") ? target : directory + target).split("/")) {
      if (part === "..") segments.pop();
      else if (part && part !== ".") segments.push(part);
    }
    result.set(id, segments.join("/"));
  }
  return result;
}
