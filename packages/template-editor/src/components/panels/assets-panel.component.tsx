import type { EditxEngine } from "@editx/engine";
import type React from "react";
import { useEffect, useRef, useState } from "react";
import { insertAsset, insertImage } from "../../hooks/insert-block";
import { en } from "../../i18n/en";
import type { AssetSource, AssetSourceItem } from "../../template-editor.types";
import { processImageFile } from "../../utils/process-image-file";
import { ImageLibrary } from "./image-library.component";

interface AssetsPanelProps {
  engine: EditxEngine;
  run: (action: () => void) => void;
  sources: readonly AssetSource[];
}

const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

export const AssetsPanel: React.FC<AssetsPanelProps> = (props) => {
  const { engine, run, sources } = props;
  const uploadRef = useRef<AbortController | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [assetUseError, setAssetUseError] = useState<string | null>(null);
  const [selectedAttribution, setSelectedAttribution] = useState<{
    label: string;
    url: string;
  } | null>(null);

  useEffect(() => () => uploadRef.current?.abort(), []);

  const upload = (target: AssetSource | null, file: File, onUploaded?: () => void) => {
    if (!file.type.startsWith("image/")) {
      setUploadError(en.imageTypeError);
      return;
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      setUploadError(en.imageTooLarge);
      return;
    }
    uploadRef.current?.abort();
    const controller = new AbortController();
    uploadRef.current = controller;
    setUploadError(null);
    setAssetUseError(null);
    setUploading(true);
    void Promise.resolve()
      .then(async () => {
        if (target) {
          if (!target.upload) throw new Error(en.imageUploadUnavailable);
          const asset = await target.upload(file, controller.signal);
          if (controller.signal.aborted) return;
          run(() => insertAsset(engine, target.id, asset));
          setSelectedAttribution(asset.attribution ?? null);
        } else {
          const { src, width, height } = await processImageFile(file);
          if (controller.signal.aborted) return;
          run(() => insertImage(engine, { type: "url", url: src }, file.name, width, height));
          setSelectedAttribution(null);
        }
        onUploaded?.();
      })
      .catch((cause: unknown) => {
        if (!controller.signal.aborted)
          setUploadError(cause instanceof Error ? cause.message : String(cause));
      })
      .finally(() => {
        if (!controller.signal.aborted) setUploading(false);
      });
  };
  const selectAsset = (target: AssetSource, asset: AssetSourceItem) => {
    setAssetUseError(null);
    if (!target.onUse) {
      run(() => insertAsset(engine, target.id, asset));
      setSelectedAttribution(asset.attribution ?? null);
      return;
    }
    void Promise.resolve()
      .then(() => target.onUse?.(asset, new AbortController().signal))
      .then(() => {
        run(() => insertAsset(engine, target.id, asset));
        setSelectedAttribution(asset.attribution ?? null);
      })
      .catch((cause: unknown) =>
        setAssetUseError(cause instanceof Error ? cause.message : String(cause)),
      );
  };

  const feedback = (
    <>
      {uploading && (
        <p role="status" className="text-muted-foreground text-sm">
          {en.addingImageFile}
        </p>
      )}
      {(uploadError || assetUseError) && (
        <p role="alert" className="text-destructive text-sm">
          {uploadError ?? assetUseError}
        </p>
      )}
      {selectedAttribution && (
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
    </>
  );

  return (
    <ImageLibrary sources={sources} feedback={feedback} onSelect={selectAsset} onUpload={upload} />
  );
};
