import { Button } from "@editx/ui";
import { Plus } from "lucide-react";
import type React from "react";
import { useRef } from "react";
import { en } from "../../i18n/en";

export const ImageUploadButton: React.FC<{ onFile: (file: File) => void }> = (props) => {
  const { onFile } = props;
  const inputRef = useRef<HTMLInputElement>(null);

  return (
    <>
      <input
        ref={inputRef}
        className="hidden"
        type="file"
        accept="image/*"
        onChange={(event) => {
          const file = event.currentTarget.files?.[0];
          event.currentTarget.value = "";
          if (file) onFile(file);
        }}
      />
      <Button variant="outline" size="sm" onClick={() => inputRef.current?.click()}>
        <Plus />
        {en.addImageFile}
      </Button>
    </>
  );
};
