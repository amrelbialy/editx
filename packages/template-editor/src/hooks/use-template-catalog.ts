import { useCallback, useEffect, useRef, useState } from "react";
import { en } from "../i18n/en";
import type {
  TemplateCatalogCategory,
  TemplateCatalogItem,
  TemplateCatalogProvider,
} from "../template-editor.types";

export interface TemplateCatalogRow {
  readonly category: TemplateCatalogCategory;
  readonly items: readonly TemplateCatalogItem[];
}

interface CatalogState {
  readonly rows: readonly TemplateCatalogRow[];
  readonly loading: boolean;
  readonly error: string | null;
  readonly nextCursor?: string;
}

const emptyState: CatalogState = { rows: [], loading: false, error: null };
const errorMessage = (cause: unknown) => (cause instanceof Error ? cause.message : String(cause));

export function useTemplateCatalog(
  provider: TemplateCatalogProvider | undefined,
  query: string,
  categoryId: string | null,
) {
  const categoryController = useRef<AbortController | null>(null);
  const listGeneration = useRef(0);
  const listController = useRef<AbortController | null>(null);
  const [categories, setCategories] = useState<readonly TemplateCatalogCategory[]>([]);
  const [categoriesError, setCategoriesError] = useState<string | null>(null);
  const [categoriesLoading, setCategoriesLoading] = useState(Boolean(provider));
  const [state, setState] = useState<CatalogState>(emptyState);

  const loadCategories = useCallback(() => {
    categoryController.current?.abort();
    const controller = new AbortController();
    categoryController.current = controller;
    setCategories([]);
    setCategoriesError(null);
    setCategoriesLoading(Boolean(provider));
    setState(emptyState);
    if (!provider) return;
    void Promise.resolve()
      .then(() => {
        controller.signal.throwIfAborted();
        return provider.listCategories({ signal: controller.signal });
      })
      .then(({ items }) => {
        if (!controller.signal.aborted) {
          setCategories(items);
          setCategoriesLoading(false);
        }
      })
      .catch((cause: unknown) => {
        if (!controller.signal.aborted) {
          setCategoriesError(errorMessage(cause));
          setCategoriesLoading(false);
        }
      });
  }, [provider]);

  const load = useCallback(
    (cursor?: string) => {
      if (!provider || categoriesLoading || categoriesError) return;
      const generation = ++listGeneration.current;
      listController.current?.abort();
      const controller = new AbortController();
      listController.current = controller;
      setState((current) => ({ ...(cursor ? current : emptyState), loading: true, error: null }));
      const selected =
        !query && categoryId
          ? categories.find((category) => category.id === categoryId)
          : undefined;
      const requests =
        query || selected
          ? [
              {
                category: selected ?? { id: "search", label: en.templateSearchResults },
                categoryId: selected?.id,
              },
            ]
          : categories.map((category) => ({ category, categoryId: category.id }));
      void Promise.all(
        requests.map(async ({ category, categoryId: requestCategoryId }) => {
          const result = await provider.listTemplates({
            query: query || undefined,
            categoryId: requestCategoryId,
            cursor,
            limit: 12,
            signal: controller.signal,
          });
          return {
            category,
            items: result.items,
            nextCursor: result.nextCursor,
          };
        }),
      )
        .then((rows) => {
          if (generation !== listGeneration.current || controller.signal.aborted) return;
          setState((current) => ({
            rows:
              cursor && rows[0] && current.rows[0]
                ? [{ ...rows[0], items: [...current.rows[0].items, ...rows[0].items] }]
                : rows,
            loading: false,
            error: null,
            nextCursor: query || selected ? rows[0]?.nextCursor : undefined,
          }));
        })
        .catch((cause: unknown) => {
          if (generation === listGeneration.current && !controller.signal.aborted) {
            setState((current) => ({ ...current, loading: false, error: errorMessage(cause) }));
          }
        });
    },
    [categories, categoriesError, categoriesLoading, categoryId, provider, query],
  );

  const { nextCursor } = state;
  const loadMore = useCallback(() => {
    if (nextCursor) load(nextCursor);
  }, [load, nextCursor]);

  useEffect(() => {
    loadCategories();
    return () => categoryController.current?.abort();
  }, [loadCategories]);

  useEffect(() => {
    if (categoriesLoading) return;
    if (categoriesError) {
      setState(emptyState);
      return;
    }
    load();
    return () => listController.current?.abort();
  }, [categoriesLoading, categoriesError, load]);

  return {
    categories,
    categoriesLoading,
    error: categoriesError ?? state.error,
    loading: categoriesLoading || state.loading,
    loadingMore: state.loading && Boolean(nextCursor),
    rows: state.rows,
    loadMore: nextCursor ? loadMore : undefined,
    retry: state.error && nextCursor ? loadMore : loadCategories,
  };
}
