import { Button } from "@editx/ui";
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
  const activeIndex = pages.findIndex(({ id }) => id === activePageId);
  const active = pages[activeIndex];

  return (
    <nav aria-label={en.pages} className="flex flex-col gap-2 border-border border-b p-3">
      <h2 className="font-semibold text-sm">{en.pages}</h2>
      <div className="flex flex-col gap-1.5">
        {pages.map(({ id, name }) => (
          <Button
            key={id}
            size="sm"
            variant={id === activePageId ? "default" : "outline"}
            className="justify-start"
            aria-current={id === activePageId ? "page" : undefined}
            onClick={() => onNavigate(id)}
          >
            <span className="truncate">{name}</span>
          </Button>
        ))}
      </div>
      <Button size="sm" variant="outline" onClick={onAdd}>
        {en.addPage}
      </Button>
      {active && (
        <div className="flex flex-wrap gap-1.5">
          <Button size="sm" variant="outline" onClick={() => onDuplicate(active.id)}>
            {en.duplicatePage}
          </Button>
          <Button
            size="sm"
            variant="outline"
            disabled={activeIndex === 0}
            onClick={() => onMove(active.id, activeIndex - 1)}
          >
            {en.movePageEarlier}
          </Button>
          <Button
            size="sm"
            variant="outline"
            disabled={activeIndex === pages.length - 1}
            onClick={() => onMove(active.id, activeIndex + 1)}
          >
            {en.movePageLater}
          </Button>
          <Button
            size="sm"
            variant="outline"
            disabled={pages.length === 1}
            onClick={() => onDelete(active.id)}
          >
            {en.deletePage}
          </Button>
        </div>
      )}
    </nav>
  );
};
