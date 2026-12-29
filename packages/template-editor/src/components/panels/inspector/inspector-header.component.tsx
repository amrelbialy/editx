import { IconButton, Input } from "@editx/ui";
import { Pencil } from "lucide-react";
import type React from "react";
import { useRef, useState } from "react";
import { en } from "../../../i18n/en";

interface InspectorHeaderProps {
  label: string;
  kind: "layer" | "page";
  onRename: (name: string) => void;
}

export const InspectorHeader: React.FC<InspectorHeaderProps> = (props) => {
  const { label, kind, onRename } = props;
  const committed = useRef(false);
  const isPage = kind === "page";

  const [editing, setEditing] = useState(false);

  const startEditing = () => {
    committed.current = false;
    setEditing(true);
  };
  const commit = (value: string | null) => {
    if (committed.current) return;
    committed.current = true;
    setEditing(false);
    const name = value?.trim();
    if (name && name !== label) onRename(name);
  };

  return (
    <div className="flex min-w-0 flex-1 items-center gap-1.5">
      {editing ? (
        <Input
          aria-label={isPage ? en.pageNameField : en.layerName}
          className="min-w-0 flex-1"
          defaultValue={label}
          autoFocus
          onFocus={(event) => event.currentTarget.select()}
          onBlur={(event) => commit(event.currentTarget.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") commit(event.currentTarget.value);
            if (event.key === "Escape") commit(null);
            event.stopPropagation();
          }}
        />
      ) : (
        <>
          <h2 className="min-w-0 truncate font-semibold text-sm">{label}</h2>
          <IconButton
            label={isPage ? en.renamePage : en.renameLayer}
            icon={<Pencil className="h-3.5 w-3.5" />}
            className="h-7 w-7 shrink-0 text-muted-foreground"
            onClick={startEditing}
          />
        </>
      )}
    </div>
  );
};
