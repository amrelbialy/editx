import {
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  IconButton,
} from "@editx/ui";
import { File, MoreHorizontal, Plus } from "lucide-react";
import type React from "react";
import { en } from "../../../i18n/en";

interface PageListProps {
  pages: readonly { id: number; name: string }[];
  activePageId: number | null;
  selectedPageId: number | null;
  onSelect: (id: number) => void;
  onAdd?: () => void;
  onDuplicate: (id: number) => void;
  onMove: (id: number, index: number) => void;
  onDelete: (id: number) => void;
}

/** Pages section of the combined Layers panel. */
export const PageList: React.FC<PageListProps> = (props) => {
  const { pages, activePageId, selectedPageId, onSelect, onAdd } = props;

  return (
    <nav aria-label={en.pages} className="flex flex-col gap-1.5">
      <div className="flex h-7 items-center justify-between">
        <span className="font-medium text-fluid text-muted-foreground">{en.pages}</span>
        {onAdd && (
          <IconButton
            label={en.addPage}
            icon={<Plus className="h-4 w-4" />}
            className="h-7 w-7"
            onClick={onAdd}
          />
        )}
      </div>
      <ul className="flex flex-col gap-1">
        {pages.map(({ id, name }, index) => (
          <li key={id} className="flex min-w-0 items-center gap-1.5">
            <Button
              size="sm"
              variant={id === selectedPageId ? "default" : "ghost"}
              className={
                id === activePageId && id !== selectedPageId
                  ? "min-w-0 flex-1 justify-start bg-primary/12 text-primary"
                  : "min-w-0 flex-1 justify-start"
              }
              aria-current={id === activePageId ? "page" : undefined}
              onClick={() => onSelect(id)}
            >
              <File className="h-4 w-4 shrink-0" />
              <span className="truncate">{name}</span>
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <IconButton
                  label={en.pageOptions(name)}
                  icon={<MoreHorizontal className="h-4 w-4" />}
                  className="h-7 w-7"
                />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onSelect={() => props.onDuplicate(id)}>
                  {en.duplicatePage}
                </DropdownMenuItem>
                <DropdownMenuItem
                  disabled={index === 0}
                  onSelect={() => props.onMove(id, index - 1)}
                >
                  {en.movePageEarlier}
                </DropdownMenuItem>
                <DropdownMenuItem
                  disabled={index === pages.length - 1}
                  onSelect={() => props.onMove(id, index + 1)}
                >
                  {en.movePageLater}
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  disabled={pages.length === 1}
                  className="text-destructive focus:text-destructive"
                  onSelect={() => props.onDelete(id)}
                >
                  {en.deletePage}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </li>
        ))}
      </ul>
    </nav>
  );
};
