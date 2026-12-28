import { Button, IconButton } from "@editx/ui";
import { ChevronDown, ChevronUp, Copy, Plus, Trash2 } from "lucide-react";
import type React from "react";
import { en } from "../../i18n/en";

interface PageNavigationProps {
  pages: readonly { id: number; name: string }[];
  activePageId: number | null;
  onNavigate: (id: number) => void;
  onAdd: () => void;
  onDuplicate: (id: number) => void;
  onMove: (id: number, index: number) => void;
  onDelete: (id: number) => void;
}

export const Pages: React.FC<PageNavigationProps> = (props) => {
  const { pages, activePageId, onNavigate, onAdd, onDuplicate, onMove, onDelete } = props;
  return (
    <nav aria-label={en.pages} className="flex flex-col gap-2 p-3">
      <div className="flex justify-end">
        <IconButton
          label={en.addPage}
          icon={<Plus className="h-4 w-4" />}
          className="h-8 w-8"
          onClick={onAdd}
        />
      </div>
      <ul className="flex flex-col gap-1">
        {pages.map(({ id, name }, index) => (
          <li key={id} className="flex min-w-0 items-center gap-0.5">
            <Button
              size="sm"
              variant="ghost"
              className={
                id === activePageId
                  ? "min-w-0 flex-1 justify-start bg-primary/12 text-primary"
                  : "min-w-0 flex-1 justify-start"
              }
              aria-current={id === activePageId ? "page" : undefined}
              onClick={() => onNavigate(id)}
            >
              <span className="truncate">{name}</span>
            </Button>
            <IconButton
              label={en.duplicatePage}
              icon={<Copy className="h-3.5 w-3.5" />}
              className="h-7 w-7"
              onClick={() => onDuplicate(id)}
            />
            <IconButton
              label={en.movePageEarlier}
              icon={<ChevronUp className="h-3.5 w-3.5" />}
              className="h-7 w-7"
              disabled={index === 0}
              onClick={() => onMove(id, index - 1)}
            />
            <IconButton
              label={en.movePageLater}
              icon={<ChevronDown className="h-3.5 w-3.5" />}
              className="h-7 w-7"
              disabled={index === pages.length - 1}
              onClick={() => onMove(id, index + 1)}
            />
            <IconButton
              label={en.deletePage}
              icon={<Trash2 className="h-3.5 w-3.5" />}
              className="h-7 w-7 text-destructive hover:bg-destructive/10 hover:text-destructive"
              disabled={pages.length === 1}
              onClick={() => onDelete(id)}
            />
          </li>
        ))}
      </ul>
    </nav>
  );
};
