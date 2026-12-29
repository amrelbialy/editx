import { ImageOff } from "lucide-react";
import type React from "react";
import { type ReactNode, useState } from "react";
import { cn } from "../cn.js";
import { Skeleton } from "../skeleton/skeleton.component.js";

interface GalleryThumbnailProps {
  src?: string;
  alt?: string;
  width?: number;
  height?: number;
  fit?: "contain" | "cover";
  /** Rendered when there is no `src` or the image fails to load. Pass `null` to render nothing. */
  fallback?: ReactNode;
}

const defaultFallback = (
  <div className="flex size-full items-center justify-center" data-thumbnail-fallback>
    <ImageOff aria-hidden="true" className="size-6 text-muted-foreground" />
  </div>
);

export const GalleryThumbnail: React.FC<GalleryThumbnailProps> = (props) => {
  const { src, alt = "", width, height, fit = "contain", fallback = defaultFallback } = props;
  const [status, setStatus] = useState<"loading" | "loaded" | "failed">("loading");

  if (!src || status === "failed") return <>{fallback}</>;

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
        className={cn("size-full", fit === "cover" ? "object-cover" : "object-contain")}
        style={{ visibility: status === "loaded" ? "visible" : "hidden" }}
        onLoad={() => setStatus("loaded")}
        onError={() => setStatus("failed")}
      />
    </div>
  );
};
