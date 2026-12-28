import { Button } from "@editx/ui";
import type React from "react";

interface PageNavigationProps {
  pages: readonly { id: number; name: string }[];
  activePageId: number | null;
  onNavigate: (id: number) => void;
  onAdd: () => void;
  onDuplicate: (id: number) => void;
  onMove: (id: number, index: number) => void;
  onDelete: (id: number) => void;
}

export const PageNavigation: React.FC<PageNavigationProps> = (props) => {
  const { pages, activePageId, onNavigate, onAdd, onDuplicate, onMove, onDelete } = props;
  const activeIndex = pages.findIndex(({ id }) => id === activePageId);
  const active = pages[activeIndex];

  return (
    <nav aria-label="Pages" className="flex shrink-0 flex-wrap items-center gap-2 border-t p-3">
      <div className="flex min-w-0 gap-2 overflow-x-auto">
        {pages.map(({ id, name }) => (
          <Button
            key={id}
            size="sm"
            variant={id === activePageId ? "default" : "outline"}
            aria-current={id === activePageId ? "page" : undefined}
            onClick={() => onNavigate(id)}
          >
            {name}
          </Button>
        ))}
      </div>
      <Button size="sm" variant="outline" onClick={onAdd}>
        Add page
      </Button>
      {active && (
        <>
          <Button size="sm" variant="outline" onClick={() => onDuplicate(active.id)}>
            Duplicate page
          </Button>
          <Button
            size="sm"
            variant="outline"
            disabled={activeIndex === 0}
            onClick={() => onMove(active.id, activeIndex - 1)}
          >
            Move page left
          </Button>
          <Button
            size="sm"
            variant="outline"
            disabled={activeIndex === pages.length - 1}
            onClick={() => onMove(active.id, activeIndex + 1)}
          >
            Move page right
          </Button>
          <Button
            size="sm"
            variant="outline"
            disabled={pages.length === 1}
            onClick={() => onDelete(active.id)}
          >
            Delete page
          </Button>
        </>
      )}
    </nav>
  );
};
