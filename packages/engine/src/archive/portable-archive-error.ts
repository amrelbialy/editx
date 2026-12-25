import type { PortableArchiveReport } from "./archive-types";

export class PortableArchiveDependencyError extends Error {
  constructor(readonly report: PortableArchiveReport) {
    super("Portable archive requires every image and font dependency");
    this.name = "PortableArchiveDependencyError";
  }
}
