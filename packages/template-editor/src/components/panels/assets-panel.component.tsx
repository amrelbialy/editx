import type { EditxEngine } from "@editx/engine";
import { Button, cn, PresetGallery, SearchInput } from "@editx/ui";
import { Image, ImagePlus, Upload } from "lucide-react";
import type React from "react";
import { useEffect, useRef, useState } from "react";
import { insertAsset } from "../../hooks/insert-block";
import { useSourceList } from "../../hooks/use-source-list";
import { en } from "../../i18n/en";
import type { AssetSource } from "../../template-editor.types";
import { galleryLabels } from "./gallery-labels";
import { SourceSelect } from "./source-select.component";

interface AssetsPanelProps {
  engine: EditxEngine;
  mode: "images" | "uploads";
  run: (action: () => void) => void;
  sources: readonly AssetSource[];
}

const assetGalleryLabels = { ...galleryLabels, noResults: en.noAssets };
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

export const AssetsPanel: React.FC<AssetsPanelProps> = (props) => {
  const { engine, mode, run, sources } = props;
  const inputRef = useRef<HTMLInputElement>(null);
  const uploadRef = useRef<AbortController | null>(null);
  const [sourceId, setSourceId] = useState(sources[0]?.id ?? "");
  const [query, setQuery] = useState("");
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [assetUseError, setAssetUseError] = useState<string | null>(null);
  const [selectedAttribution, setSelectedAttribution] = useState<{
    sourceId: string;
    label: string;
    url: string;
  } | null>(null);
  const [isDragOver, setIsDragOver] = useState(false);
  const source = sources.find((candidate) => candidate.id === sourceId) ?? sources[0];
  const catalog = useSourceList(source, query);

  useEffect(() => () => uploadRef.current?.abort(), []);

  const upload = (file: File) => {
    if (!source?.upload) return;
    if (!file.type.startsWith("image/")) {
      setUploadError(en.imageTypeError);
      return;
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      setUploadError(en.imageTooLarge);
      return;
    }
    const uploadAsset = source.upload.bind(source);
    uploadRef.current?.abort();
    const controller = new AbortController();
    uploadRef.current = controller;
    setUploadError(null);
    void Promise.resolve()
      .then(() => uploadAsset(file, controller.signal))
      .then((asset) => {
        if (!controller.signal.aborted) run(() => insertAsset(engine, source.id, asset));
      })
      .catch((cause: unknown) => {
        if (!controller.signal.aborted)
          setUploadError(cause instanceof Error ? cause.message : String(cause));
      });
  };
  const selectAsset = (asset: (typeof catalog.items)[number]) => {
    if (!source) return;
    setAssetUseError(null);
    if (!source.onUse) {
      run(() => insertAsset(engine, source.id, asset));
      setSelectedAttribution(
        asset.attribution ? { sourceId: source.id, ...asset.attribution } : null,
      );
      return;
    }
    void Promise.resolve(source.onUse?.(asset, new AbortController().signal))
      .then(() => {
        run(() => insertAsset(engine, source.id, asset));
        setSelectedAttribution(
          asset.attribution ? { sourceId: source.id, ...asset.attribution } : null,
        );
      })
      .catch((cause: unknown) =>
        setAssetUseError(cause instanceof Error ? cause.message : String(cause)),
      );
  };

  return (
    <section
      aria-label={mode === "images" ? en.images : en.uploads}
      className="flex flex-col gap-3 p-3"
    >
      <SourceSelect
        label={en.assetSource}
        sources={sources}
        value={source?.id ?? ""}
        onChange={setSourceId}
      />
      {mode === "uploads" && source?.upload && (
        <>
          <input
            ref={inputRef}
            className="hidden"
            type="file"
            accept="image/*"
            onChange={(event) => {
              const file = event.currentTarget.files?.[0];
              if (file) upload(file);
              event.currentTarget.value = "";
            }}
          />
          <Button
            variant="outline"
            className={cn(
              "h-auto w-full flex-col gap-2 whitespace-normal border-2 border-dashed p-6",
              isDragOver && "border-primary bg-primary/10",
            )}
            onClick={() => inputRef.current?.click()}
            onDragOver={(event) => {
              event.preventDefault();
              setIsDragOver(true);
            }}
            onDragLeave={() => setIsDragOver(false)}
            onDrop={(event) => {
              event.preventDefault();
              setIsDragOver(false);
              const file = event.dataTransfer.files[0];
              if (file) upload(file);
            }}
          >
            <Upload aria-hidden="true" className="size-6" />
            {en.dropImage}
            <span className="text-muted-foreground text-xs">{en.imageSizeHint}</span>
          </Button>
          <Button onClick={() => inputRef.current?.click()}>
            <ImagePlus aria-hidden="true" />
            {en.uploadImage}
          </Button>
        </>
      )}
      <SearchInput
        ariaLabel={en.searchImages}
        placeholder={en.searchImages}
        clearLabel={en.clearSearch}
        value={query}
        onValueChange={setQuery}
      />
      {(uploadError || assetUseError) && (
        <p role="alert" className="text-destructive text-sm">
          {uploadError ?? assetUseError}
        </p>
      )}
      {catalog.loading ? (
        <p className="text-muted-foreground text-sm">{en.loading}</p>
      ) : catalog.error ? (
        <p role="alert" className="text-destructive text-sm">
          {catalog.error}
        </p>
      ) : source ? (
        <PresetGallery
          searchable={false}
          groups={[{ id: source.id, label: source.label, presets: catalog.items }]}
          labels={assetGalleryLabels}
          renderThumbnail={(asset) =>
            asset.thumbnailUrl ? (
              <img
                src={asset.thumbnailUrl}
                alt=""
                draggable={false}
                className="size-full object-cover"
              />
            ) : (
              <Image aria-hidden="true" className="size-8 text-muted-foreground" />
            )
          }
          onSelect={selectAsset}
        />
      ) : (
        <p className="text-muted-foreground text-sm">{en.noAssets}</p>
      )}
      {catalog.loadMore && (
        <Button variant="outline" disabled={catalog.loading} onClick={catalog.loadMore}>
          {en.more}
        </Button>
      )}
      {selectedAttribution?.sourceId === source?.id && (
        <p className="text-muted-foreground text-xs">
          {en.photoCredit}:{" "}
          <a
            href={selectedAttribution.url}
            target="_blank"
            rel="noreferrer"
            className="underline underline-offset-2"
          >
            {selectedAttribution.label}
          </a>
        </p>
      )}
    </section>
  );
};
