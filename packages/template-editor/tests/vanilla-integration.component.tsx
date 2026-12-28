import { useEffect, useRef, useState } from "react";
import { createTemplateEditor } from "../src/vanilla";

export function VanillaFixture() {
  const target = useRef<HTMLDivElement>(null);
  const instance = useRef<ReturnType<typeof createTemplateEditor> | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    instance.current = createTemplateEditor(target.current!, {
      onReady: () => setReady(true),
    });
    return () => instance.current?.destroy();
  }, []);

  return (
    <>
      <output data-status={ready ? "ready" : "loading"} />
      <button type="button" onClick={() => instance.current?.destroy()}>
        Destroy
      </button>
      <div ref={target} style={{ width: 640, height: 480 }} />
    </>
  );
}
