import { act, renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { usePropertyPanel } from "./use-property-panel";

describe("usePropertyPanel", () => {
  it("closes the panel when the selection changes, even if the block is reselected", () => {
    const { result, rerender } = renderHook(({ id }) => usePropertyPanel(null, id), {
      initialProps: { id: 1 as number | undefined },
    });

    act(() => result.current.setPanel("fill"));
    expect(result.current.panel).toBe("fill");

    rerender({ id: undefined });
    expect(result.current.panel).toBeNull();

    rerender({ id: 1 });
    expect(result.current.panel).toBeNull();
  });
});
