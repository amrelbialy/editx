import type React from "react";
import { useState } from "react";
import { Skeleton } from "../skeleton/skeleton.component.js";

interface GalleryThumbnailProps {
  src?: string;
  alt?: string;
  width?: number;
  height?: number;
}

export const GalleryThumbnail: React.FC<GalleryThumbnailProps> = (props) => {
  const { src, alt = "", width, height } = props;
  const [status, setStatus] = useState<"loading" | "loaded" | "failed">("loading");

  if (!src || status === "failed") return null;

  return (
    <div className="relative size-full">
      {status === "loading" && (
        <Skeleton className="absolute inset-0 motion-reduce:animate-none" data-thumbnail-loading />
      )}
      <img
        src={src}
        alt={alt}
        width={width}
        height={height}
        draggable={false}
        loading="lazy"
        className="size-full object-contain"
        style={{ visibility: status === "loaded" ? "visible" : "hidden" }}
        onLoad={() => setStatus("loaded")}
        onError={() => setStatus("failed")}
      />
    </div>
  );
};
