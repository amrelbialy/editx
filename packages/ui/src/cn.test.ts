import { describe, expect, it } from "vitest";
import { cn } from "./index";

describe("cn", () => {
  it("merges fluid font sizes without dropping text color", () => {
    expect(cn("text-sm text-foreground", "text-fluid", { "text-muted-foreground": true })).toBe(
      "text-fluid text-muted-foreground",
    );
  });
});
