import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { I18nProvider } from "../../i18n/i18n-context";
import { ProjectFileActions } from "./project-file-actions.component";

const actions = vi.hoisted(() => ({
  open: vi.fn(),
  save: vi.fn(),
  savePortable: vi.fn(),
  confirmOpen: vi.fn(),
  cancelOpen: vi.fn(),
}));

vi.mock("../../hooks/use-project-file", () => ({
  useProjectFile: () => ({ ...actions, busy: false, pending: null }),
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("ProjectFileActions", () => {
  it("keeps legacy save and portable save as separately labeled actions", () => {
    render(<ProjectFileActions engineRef={{ current: {} as never }} onBusyChange={vi.fn()} />, {
      wrapper: I18nProvider,
    });
    fireEvent.click(screen.getByRole("button", { name: "Save Project" }));
    fireEvent.click(screen.getByRole("button", { name: "Save Portable Project" }));
    expect(actions.save).toHaveBeenCalledOnce();
    expect(actions.savePortable).toHaveBeenCalledOnce();
  });
});
