import { Button, PresetCard, SearchInput } from "@editx/ui";
import { ArrowLeft } from "lucide-react";
import type React from "react";
import { useEffect, useMemo, useRef, useState } from "react";
import { en } from "../../i18n/en";
import { HorizontalPreview } from "./horizontal-preview.component";

interface BrowserItem {
  id: string;
  label: string;
}

interface BrowserGroup<T extends BrowserItem> {
  id: string;
  label: string;
  presets: readonly T[];
}

interface PresetBrowserProps<T extends BrowserItem> {
  label: string;
  groups: readonly BrowserGroup<T>[];
  renderThumbnail: (preset: T) => React.ReactNode;
  onSelect: (preset: T) => void;
}

/**
 * Preset rows that preview each category in a horizontal slider; "More" opens a
 * focused grid for one category, matching the Templates and Images panels.
 */
export function PresetBrowser<T extends BrowserItem>(props: PresetBrowserProps<T>) {
  const { label, groups, renderThumbnail, onSelect } = props;
  const rootRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const backRef = useRef<HTMLButtonElement>(null);

  const [query, setQuery] = useState("");
  const [groupId, setGroupId] = useState<string | null>(null);

  const visibleGroups = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return groups
      .map((group) =>
        !needle || group.label.toLowerCase().includes(needle)
          ? group
          : {
              ...group,
              presets: group.presets.filter((p) => p.label.toLowerCase().includes(needle)),
            },
      )
      .filter((group) => group.presets.length > 0);
  }, [groups, query]);

  const focused = groupId === null ? undefined : visibleGroups.find(({ id }) => id === groupId);

  useEffect(() => {
    if (groupId !== null) backRef.current?.focus({ preventScroll: true });
  }, [groupId]);

  const selectGroup = (id: string | null) => {
    const scroller = rootRef.current?.parentElement?.parentElement;
    if (scroller) scroller.scrollTop = 0;
    setGroupId(id);
    if (id === null) searchRef.current?.focus({ preventScroll: true });
  };
  const card = (preset: T, className: string) => (
    <PresetCard
      key={preset.id}
      ariaLabel={preset.label}
      label={preset.label}
      className={className}
      onClick={() => onSelect(preset)}
    >
      {renderThumbnail(preset)}
    </PresetCard>
  );

  return (
    <div ref={rootRef} className="flex flex-col gap-3">
      <div className="sticky top-0 z-10 -mx-3 -mt-3 flex flex-col gap-2 border-border border-b bg-card p-3">
        <SearchInput
          ref={searchRef}
          ariaLabel={en.searchPresets}
          placeholder={en.searchPresets}
          clearLabel={en.clearSearch}
          value={query}
          onValueChange={setQuery}
        />
        {groupId !== null && (
          <div className="flex items-center gap-2 text-sm">
            <Button
              ref={backRef}
              aria-label={en.backToPanel(label)}
              variant="outline"
              size="sm"
              className="shrink-0"
              onClick={() => selectGroup(null)}
            >
              <ArrowLeft />
              {label}
            </Button>
            <span aria-hidden="true">/</span>
            <span className="min-w-0 font-medium [overflow-wrap:anywhere]">
              {groups.find(({ id }) => id === groupId)?.label}
            </span>
          </div>
        )}
      </div>
      {groupId !== null ? (
        focused ? (
          <section aria-label={focused.label} className="grid grid-cols-2 gap-2">
            {focused.presets.map((preset) => card(preset, "min-w-0"))}
          </section>
        ) : (
          <p className="py-6 text-center text-muted-foreground text-sm">{en.noPresets}</p>
        )
      ) : visibleGroups.length === 0 ? (
        <p className="py-6 text-center text-muted-foreground text-sm">{en.noPresets}</p>
      ) : (
        visibleGroups.map((group) => (
          <section key={group.id} aria-label={group.label} className="flex min-w-0 flex-col gap-2">
            <header className="flex items-center justify-between gap-2">
              <h3 className="min-w-0 font-medium text-sm [overflow-wrap:anywhere]">
                {group.label}
              </h3>
              <Button
                aria-label={en.morePresetsIn(group.label)}
                variant="ghost"
                size="sm"
                className="shrink-0"
                onClick={() => selectGroup(group.id)}
              >
                {en.more}
              </Button>
            </header>
            <HorizontalPreview label={`${group.label} presets`}>
              {group.presets.map((preset) => card(preset, "basis-[44%] shrink-0 snap-start"))}
            </HorizontalPreview>
          </section>
        ))
      )}
    </div>
  );
}
