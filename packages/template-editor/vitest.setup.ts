import "@testing-library/jest-dom/vitest";
import { vi } from "vitest";

// Keep unit tests offline: the default hosted preset catalog falls back to bundled presets.
const realFetch = globalThis.fetch;
vi.stubGlobal("fetch", (input: RequestInfo | URL, init?: RequestInit) => {
  const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
  if (url.startsWith("https://editxcatalog.blob.core.windows.net/presets/")) {
    return Promise.reject(new Error("Hosted preset catalog is offline in tests."));
  }
  return realFetch(input, init);
});
