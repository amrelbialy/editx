import { Skeleton } from "@editx/ui";
import { en } from "../../i18n/en";

const PLACEHOLDER_CARDS = ["a", "b", "c", "d", "e", "f"];

/** Card-shaped placeholders shown while a hosted preset catalog loads. */
export function PresetGallerySkeleton() {
  return (
    <div role="status" aria-label={en.loadingPresets} className="flex flex-col gap-3">
      <Skeleton className="h-8 w-full motion-reduce:animate-none" />
      <div className="grid grid-cols-[repeat(auto-fit,minmax(8rem,1fr))] gap-2">
        {PLACEHOLDER_CARDS.map((key) => (
          <Skeleton
            key={key}
            className="h-24 w-full motion-reduce:animate-none"
            data-preset-skeleton
          />
        ))}
      </div>
    </div>
  );
}
