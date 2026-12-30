import { Button, SearchInput } from "@editx/ui";
import { ArrowLeft } from "lucide-react";
import { useState } from "react";
import { en } from "../../i18n/en";
import type { AssetSource, AssetSourceItem } from "../../template-editor.types";
import { ImageLibrarySource } from "./image-library-source.component";
import { ImageUploadButton } from "./image-upload-button.component";

interface ImageLibraryProps {
  sources: readonly AssetSource[];
  feedback: React.ReactNode;
  onSelect: (source: AssetSource, item: AssetSourceItem) => void;
  onUpload: (source: AssetSource | null, file: File, onUploaded?: () => void) => void;
}

export const ImageLibrary: React.FC<ImageLibraryProps> = (props) => {
  const { sources, feedback, onSelect, onUpload } = props;
  const [query, setQuery] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);
  const current = sources.find(({ id }) => id === openId);
  const uploads = sources.filter((source) => source.upload);
  const libraries = sources.filter((source) => !source.upload);

  return (
    <section aria-label={en.images} className="flex flex-col gap-3 p-3">
      <div className="sticky top-0 z-10 -mx-3 -mt-3 flex flex-col gap-2 border-border border-b bg-card p-3">
        <SearchInput
          ariaLabel={en.searchImages}
          placeholder={en.searchImages}
          clearLabel={en.clearSearch}
          value={query}
          onValueChange={setQuery}
        />
        {current && (
          <div className="flex items-center gap-2 text-sm">
            <Button variant="outline" size="sm" onClick={() => setOpenId(null)}>
              <ArrowLeft />
              {en.images}
            </Button>
            <span aria-hidden="true">/</span>
            <span className="truncate font-medium">{current.label}</span>
          </div>
        )}
      </div>
      {feedback}
      {!current && uploads.length === 0 && (
        <section aria-label={en.imageUploads} className="flex flex-wrap items-center gap-2">
          <h3 className="mr-auto font-medium text-sm">{en.imageUploads}</h3>
          <ImageUploadButton onFile={(file) => onUpload(null, file)} />
        </section>
      )}
      {[...uploads, ...libraries].map((source) => {
        const label = source.upload && uploads.length === 1 ? en.imageUploads : source.label;
        return (
          <ImageLibrarySource
            key={source.id}
            source={source}
            label={label}
            query={query}
            view={!current ? "preview" : source === current ? "detail" : "hidden"}
            onOpen={() => setOpenId(source.id)}
            onSelect={(item) => onSelect(source, item)}
            onUpload={(file, onUploaded) => onUpload(source, file, onUploaded)}
          />
        );
      })}
    </section>
  );
};
