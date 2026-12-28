export function downloadFile(blob: Blob, filename: string): void {
  if (typeof document === "undefined" || typeof URL.createObjectURL !== "function") return;
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}

export function safeFilename(name: unknown): string {
  const value = typeof name === "string" ? name : "template";
  return (
    value
      .replace(/[<>:"/\\|?*]|\p{Cc}/gu, "-")
      .trim()
      .replace(/[. ]+$/, "")
      .slice(0, 100) || "template"
  );
}

export function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const buffer = new ArrayBuffer(bytes.byteLength);
  new Uint8Array(buffer).set(bytes);
  return buffer;
}
