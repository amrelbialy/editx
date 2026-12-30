import { Button, GalleryThumbnail } from "@editx/ui";
import { useEffect, useRef } from "react";
import { useLoadOnScroll } from "../../hooks/use-load-on-scroll";
import { useSourceList } from "../../hooks/use-source-list";
import { en } from "../../i18n/en";
import type { AssetSource, AssetSourceItem } from "../../template-editor.types";
import { HorizontalPreview } from "./horizontal-preview.component";
import { ImageResultsGrid } from "./image-results-grid.component";
import { ImageUploadButton } from "./image-upload-button.component";

interface ImageLibrarySourceProps {
  source: AssetSource;
  label: string;
  query: string;
  view: "preview" | "detail" | "hidden";
  onOpen: () => void;
  onSelect: (item: AssetSourceItem) => void;
  onUpload: (file: File, onUploaded: () => void) => void;
}

export const ImageLibrarySource: React.FC<ImageLibrarySourceProps> = (props) => {
  const { source, label, query, view, onOpen, onSelect, onUpload } = props;
  const reloadRef = useRef<() => void>(null);
  const { items, loading, loadingMore, error, loadMore, reload } = useSourceList(source, query);
  const nextPage = view === "detail" && !loading && !error ? loadMore : undefined;
  const endRef = useLoadOnScroll(nextPage);

  useEffect(() => {
    reloadRef.current = reload;
  }, [reload]);

  if (view === "hidden") return null;

  const visibleItems = loading && !loadingMore ? [] : items;
  return (
    <section aria-label={label} className="flex flex-col gap-2">
      {view === "preview" && (
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="mr-auto font-medium text-sm">{label}</h3>
          {source.upload && (
            <ImageUploadButton onFile={(file) => onUpload(file, () => reloadRef.current?.())} />
          )}
          {(items.length > 0 || loadMore) && (
            <Button aria-label={en.moreImages(label)} variant="ghost" size="sm" onClick={onOpen}>
              {en.more}
            </Button>
          )}
        </div>
      )}
      {visibleItems.length > 0 &&
        (view === "detail" ? (
          <ImageResultsGrid items={visibleItems} onSelect={onSelect} />
        ) : (
          <HorizontalPreview label={`${label} preview`}>
            {visibleItems.map((item) => (
              <Button
                key={item.id}
                variant="ghost"
                aria-label={item.label}
                className="aspect-square h-auto min-w-0 basis-[44%] shrink-0 snap-start rounded-lg bg-muted p-2"
                onClick={() => onSelect(item)}
              >
                <GalleryThumbnail src={item.thumbnailUrl} />
              </Button>
            ))}
          </HorizontalPreview>
        ))}
      {loading && (
        <p role="status" className="text-muted-foreground text-sm">
          {en.loadingImages}
        </p>
      )}
      {error && (
        <>
          <p role="alert" className="text-destructive text-sm">
            {error}
          </p>
          <Button variant="outline" onClick={view === "detail" ? (loadMore ?? reload) : reload}>
            {en.retryImages}
          </Button>
        </>
      )}
      {!loading && !error && visibleItems.length === 0 && (
        <p className="rounded-lg bg-muted p-3 text-muted-foreground text-sm">{en.noAssets}</p>
      )}
      {nextPage && <div ref={endRef} aria-hidden="true" className="h-px" />}
    </section>
  );
};
