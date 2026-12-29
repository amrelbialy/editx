import { IconButton } from "@editx/ui";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type React from "react";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { en } from "../../i18n/en";

interface HorizontalPreviewProps {
  label: string;
  children: React.ReactNode;
}

export const HorizontalPreview: React.FC<HorizontalPreviewProps> = (props) => {
  const { children, label } = props;
  const trackId = useId();
  const trackRef = useRef<HTMLElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const updateScrollState = useCallback(() => {
    const track = trackRef.current;
    if (!track) return;
    const maxScroll = track.scrollWidth - track.clientWidth;
    setCanScrollLeft(track.scrollLeft > 1);
    setCanScrollRight(maxScroll - track.scrollLeft > 1);
  }, []);

  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;
    updateScrollState();
    track.addEventListener("scroll", updateScrollState, { passive: true });
    const observer =
      typeof ResizeObserver === "undefined" ? undefined : new ResizeObserver(updateScrollState);
    observer?.observe(track);
    if (track.parentElement) observer?.observe(track.parentElement);
    const mutations =
      typeof MutationObserver === "undefined" ? undefined : new MutationObserver(updateScrollState);
    mutations?.observe(track, { childList: true });
    window.addEventListener("resize", updateScrollState);
    return () => {
      track.removeEventListener("scroll", updateScrollState);
      observer?.disconnect();
      mutations?.disconnect();
      window.removeEventListener("resize", updateScrollState);
    };
  }, [updateScrollState]);

  const scroll = (direction: -1 | 1) => {
    const track = trackRef.current;
    if (track) track.scrollBy({ left: direction * track.clientWidth * 0.8, behavior: "smooth" });
  };

  return (
    <div className="relative min-w-0">
      <section
        id={trackId}
        ref={trackRef}
        aria-label={label}
        className="te-preview-track flex gap-1.5 overflow-x-auto p-0.5 pb-1"
      >
        {children}
      </section>
      {canScrollLeft && (
        <IconButton
          label={en.scrollLeft}
          icon={<ChevronLeft />}
          variant="outline"
          size="icon"
          className="absolute top-1/2 left-1 z-10 size-7 -translate-y-1/2 rounded-full bg-card/95 shadow-md"
          aria-controls={trackId}
          onClick={() => scroll(-1)}
        />
      )}
      {canScrollRight && (
        <IconButton
          label={en.scrollRight}
          icon={<ChevronRight />}
          variant="outline"
          size="icon"
          className="absolute top-1/2 right-1 z-10 size-7 -translate-y-1/2 rounded-full bg-card/95 shadow-md"
          aria-controls={trackId}
          onClick={() => scroll(1)}
        />
      )}
    </div>
  );
};
