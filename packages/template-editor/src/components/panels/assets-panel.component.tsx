import type { EditxEngine } from "@editx/engine";
import type React from "react";
import { useEffect, useRef, useState } from "react";
import { insertAsset } from "../../hooks/insert-block";
import { en } from "../../i18n/en";
import type { AssetSource, AssetSourceItem } from "../../template-editor.types";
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
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [assetUseError, setAssetUseError] = useState<string | null>(null);
  const [selectedAttribution, setSelectedAttribution] = useState<{
    label: string;
    url: string;
  } | null>(null);

  useEffect(() => () => uploadRef.current?.abort(), []);

  const upload = (target: AssetSource, file: File, onUploaded?: () => void) => {
    if (!target.upload) return;
    if (!file.type.startsWith("image/")) {
      setUploadError(en.imageTypeError);
      return;
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      setUploadError(en.imageTooLarge);
      return;
    }
    const uploadAsset = target.upload.bind(target);
    uploadRef.current?.abort();
    const controller = new AbortController();
    uploadRef.current = controller;
    setUploadError(null);
    void Promise.resolve()
      .then(() => uploadAsset(file, controller.signal))
      .then((asset) => {
        if (!controller.signal.aborted) {
          run(() => insertAsset(engine, target.id, asset));
          onUploaded?.();
        }
      })
      .catch((cause: unknown) => {
        if (!controller.signal.aborted)
          setUploadError(cause instanceof Error ? cause.message : String(cause));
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
