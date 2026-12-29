import { EDITX_TEMPLATE_KIND, EditxEngine } from "@editx/engine";
import type { TemplateCatalogItem, TemplateCatalogProvider } from "@editx/template-editor";
import { buildPostPage, type PostPage } from "./page-playground/post-builder";
import { SOCIAL_POSTS, socialPostCategory } from "./page-playground/social-posts";
import { editorialCategory, editorialTemplates } from "./playground-editorial-templates";
import { photoCategory, photoTemplates } from "./playground-photo-templates";

export const sampleTemplateCategories = [
  socialPostCategory,
  editorialCategory,
  photoCategory,
  { id: "collections", label: "Collections" },
];

const coverArt: Record<(typeof SOCIAL_POSTS)[number]["id"], string> = {
  "slow-mornings": `
    <g fill="#173D2E" font-family="Georgia,serif">
      <text x="22" y="37" font-size="15">MORNING / CLUB</text>
      <text x="22" y="92" font-size="36" font-weight="bold">Good days</text>
      <text x="22" y="132" font-size="36" font-weight="bold">start slow.</text>
      <rect x="22" y="158" width="276" height="62" rx="10"/>
    </g>
    <circle cx="260" cy="86" r="26" fill="#F4C35B"/>
    <path fill="none" stroke="#F7F2E8" stroke-width="5" d="M256 173h12q10 0 10 10t-13 11"/>
    <path fill="#F7F2E8" d="M223 171h40v19q0 18-20 18t-20-18z"/>
    <text x="38" y="194" fill="#F4C35B" font-family="Arial,sans-serif" font-size="13">SHOP THE DROP</text>`,
  "open-studio": `
    <g fill="#F4F1EB" font-family="Arial,sans-serif" font-weight="bold">
      <text x="22" y="37" font-size="15" letter-spacing="2">OPEN STUDIO</text>
      <text x="22" y="101" font-size="36">Make room</text>
      <text x="22" y="143" font-size="36">for better</text>
      <text x="22" y="185" font-size="36">ideas.</text>
    </g>
    <circle cx="260" cy="159" r="41" fill="#9174E8"/>
    <path d="M223 165l66-36m-49-8l30 60" stroke="#D9FF70" stroke-width="14" stroke-linecap="round"/>
    <circle cx="282" cy="185" r="17" fill="none" stroke="#FFAA88" stroke-width="8"/>`,
  "weekend-reset": `
    <g fill="#393246" font-family="Georgia,serif">
      <text x="22" y="37" font-size="15" letter-spacing="2">FIELD NOTES</text>
      <text x="22" y="96" font-size="36" font-weight="bold">Less noise.</text>
      <text x="22" y="138" font-size="36" font-weight="bold">More space.</text>
      <text x="22" y="204" font-size="17">At your own pace.</text>
    </g>
    <circle cx="261" cy="174" r="38" fill="#F2BEA5"/>
    <path d="M259 184v-33" stroke="#315443" stroke-width="4"/>
    <ellipse cx="249" cy="155" rx="12" ry="6" fill="#55765B" transform="rotate(35 249 155)"/>
    <ellipse cx="271" cy="166" rx="14" ry="6" fill="#315443" transform="rotate(-32 271 166)"/>
    <path d="M244 180h33l-4 24h-25z" fill="#A28BBF"/>`,
};

function thumbnail(background: string, artwork: string): TemplateCatalogItem["thumbnail"] {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 240">
    <rect width="320" height="240" fill="${background}"/>${artwork}</svg>`;
  return { url: `data:image/svg+xml,${encodeURIComponent(svg)}`, width: 320, height: 240 };
}

type DesignPages = readonly [PostPage, ...PostPage[]];

interface DemoDesign {
  item: TemplateCatalogItem;
  categoryId: string;
  pages: DesignPages | ((signal: AbortSignal, fetchPhoto: typeof fetch) => Promise<DesignPages>);
}

function singlePageDesign(
  post: PostPage & { id: string },
  categoryId: string,
  preview: TemplateCatalogItem["thumbnail"],
): DemoDesign {
  return {
    item: { id: post.id, label: post.name, thumbnail: preview },
    categoryId,
    pages: [post],
  };
}

const designs: readonly DemoDesign[] = [
  ...SOCIAL_POSTS.map((post) =>
    singlePageDesign(post, socialPostCategory.id, thumbnail(post.background, coverArt[post.id])),
  ),
  ...editorialTemplates.map((post) =>
    singlePageDesign(post, editorialCategory.id, thumbnail(post.background, post.coverArt)),
  ),
  ...photoTemplates.map(({ id, name, thumbnail, loadPages }) => ({
    item: { id, label: name, thumbnail },
    categoryId: photoCategory.id,
    pages: loadPages,
  })),
  {
    item: {
      id: "social-post-collection",
      label: "Social Post Collection",
      thumbnail: thumbnail(
        "#EBE2F5",
        `<text x="160" y="38" text-anchor="middle" fill="#393246" font-family="Arial,sans-serif"
            font-size="18" font-weight="bold" letter-spacing="2">SOCIAL POST COLLECTION</text>
          ${SOCIAL_POSTS.map(
            (post, index) => `<svg x="${12 + index * 101}" y="82" width="94" height="70.5"
              viewBox="0 0 320 240" preserveAspectRatio="xMidYMid meet">
              <rect width="320" height="240" fill="${post.background}"/>${coverArt[post.id]}</svg>`,
          ).join("")}
          <text x="160" y="225" text-anchor="middle" fill="#393246" font-family="Arial,sans-serif"
            font-size="15">3 EDITABLE PAGES</text>`,
      ),
    },
    categoryId: "collections",
    pages: SOCIAL_POSTS,
  },
];

export const sampleTemplates = designs.map(({ item, categoryId }) => ({ ...item, categoryId }));

export async function buildSampleTemplate(
  templateId: string,
  signal: AbortSignal,
  fetchPhoto = fetch,
) {
  signal.throwIfAborted();
  const design = designs.find(({ item }) => item.id === templateId);
  if (!design) throw new Error(`Unknown sample template "${templateId}".`);

  const [cover, ...remaining] =
    typeof design.pages === "function" ? await design.pages(signal, fetchPhoto) : design.pages;
  signal.throwIfAborted();
  const engine = new EditxEngine();
  try {
    await engine.scene.create({ width: cover.width, height: cover.height });
    signal.throwIfAborted();
    const firstPage = engine.scene.getCurrentPage();
    if (firstPage === null) throw new Error("The sample template has no initial page.");
    buildPostPage(engine, firstPage, cover);
    for (const post of remaining) {
      const pageId = engine.scene.addPage({ width: post.width, height: post.height });
      buildPostPage(engine, pageId, post);
    }
    engine.scene.setActivePage(firstPage);
    engine.document.setProperties({
      kind: EDITX_TEMPLATE_KIND,
      metadata: { name: design.item.label, description: "", tags: [], preview: null },
    });
    return engine.document.saveToString();
  } finally {
    engine.dispose();
  }
}

export const playgroundTemplateCatalog: TemplateCatalogProvider = {
  listCategories({ signal }) {
    signal.throwIfAborted();
    return { items: sampleTemplateCategories };
  },
  listTemplates({ query, categoryId, cursor, limit = designs.length, signal }) {
    signal.throwIfAborted();
    const search = query?.trim().toLowerCase();
    const matching = designs.filter(
      ({ item, categoryId: category }) =>
        (!categoryId || category === categoryId) &&
        (!search || item.label.toLowerCase().includes(search)),
    );
    const start = cursor === undefined ? 0 : Number(cursor);
    if (!Number.isSafeInteger(start) || start < 0) throw new Error("Invalid template cursor.");
    const end = start + limit;
    return {
      items: matching.slice(start, end).map(({ item }) => item),
      nextCursor: end < matching.length ? String(end) : undefined,
    };
  },
  async getDocument({ templateId, signal }) {
    return { type: "json", json: await buildSampleTemplate(templateId, signal) };
  },
};
