import { useEffect, useRef } from "react";

export function useLoadOnScroll(loadMore: (() => void) | undefined) {
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const end = endRef.current;
    if (!end || !loadMore || typeof IntersectionObserver === "undefined") return;
    let active = true;
    const observer = new IntersectionObserver((entries) => {
      if (active && entries.some((entry) => entry.isIntersecting)) {
        active = false;
        observer.disconnect();
        loadMore();
      }
    });
    observer.observe(end);
    return () => {
      active = false;
      observer.disconnect();
    };
  }, [loadMore]);

  return endRef;
}
