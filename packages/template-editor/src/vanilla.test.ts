import { waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createTemplateEditor } from "./vanilla";

afterEach(() => {
  document.body.replaceChildren();
  vi.restoreAllMocks();
});

describe("createTemplateEditor", () => {
  it("exposes the engine after readiness and clears it immediately on idempotent destroy", async () => {
    const target = document.createElement("div");
    target.id = "editor";
    document.body.append(target);
    const onReady = vi.fn();

    const instance = createTemplateEditor("#editor", { onReady });
    expect(instance.engine).toBeNull();
    await waitFor(() => expect(instance.engine).not.toBeNull());
    expect(onReady).toHaveBeenCalledOnce();

    const dispose = vi.spyOn(instance.engine!, "dispose");
    instance.destroy();
    expect(instance.engine).toBeNull();
    expect(dispose).toHaveBeenCalledOnce();
    instance.destroy();
    expect(dispose).toHaveBeenCalledOnce();
  });

  it("accepts an HTMLElement target", async () => {
    const target = document.createElement("section");
    document.body.append(target);
    const instance = createTemplateEditor(target);

    await waitFor(() => expect(instance.engine).not.toBeNull());
    expect(target.querySelector(".te-mount")).not.toBeNull();
    instance.destroy();
  });

  it("throws clear errors for missing, invalid, and non-element targets", () => {
    expect(() => createTemplateEditor("#missing")).toThrow(
      'createTemplateEditor: target element not found for selector "#missing".',
    );
    expect(() => createTemplateEditor("[")).toThrow('createTemplateEditor: invalid selector "[".');
    expect(() => createTemplateEditor(null as never)).toThrow(
      "createTemplateEditor: target must be an HTMLElement or CSS selector.",
    );
  });
});
