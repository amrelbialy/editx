import type { PostBuilder, PostPage } from "./page-playground/post-builder";

export const editorialCategory = { id: "editorial-promos", label: "Editorial & promos" };

const paper = "#EEE6D6";
const indigo = "#28275D";
const iris = "#6665D7";
const apricot = "#FFC899";
const citrus = "#F8E36A";
const berry = "#7D253C";
const orange = "#FFAF6B";
const night = "#20213B";
const mint = "#C8F3CB";
const lavender = "#C2AAFF";

function fashionEditorial(post: PostBuilder) {
  post.text("Masthead", "F O R M W O R K", [64, 62, 560, 42], 27, indigo, { fontWeight: "bold" });
  post.text("Issue", "STYLE NOTES / 01", [696, 65, 320, 36], 22, indigo, { align: "right" });
  post.rect("Top rule", [64, 125, 952, 2], indigo);
  post.rect("Artwork panel", [566, 191, 450, 687], indigo);
  post.group("Folded fabric illustration", [
    post.ellipse("Apricot spotlight", [680, 271, 264, 264], apricot),
    post.rotate(post.rect("Iris fabric fold", [668, 393, 206, 365], iris, 82), -28),
    post.rotate(post.rect("Cream fabric fold", [798, 565, 140, 240], paper, 58), 34),
    post.rotate(post.rect("Lilac seam", [779, 438, 30, 236], "#B4B3F5", 15), -28),
  ]);
  post.text("Headline", "Form &\nFold", [64, 268, 494, 310], 118, indigo, {
    fontFamily: "Georgia",
    fontWeight: "bold",
  });
  post.text(
    "Editorial deck",
    "Soft structure.\nA study in layers.",
    [69, 616, 450, 136],
    44,
    indigo,
    { fontFamily: "Georgia" },
  );
  post.rect("Bottom rule", [64, 925, 952, 2], indigo);
  post.text("Footer", "THE STUDIO EDIT / 01", [64, 970, 700, 44], 26, indigo, {
    fontWeight: "bold",
    letterSpacing: 3,
  });
}

function saleStory(post: PostBuilder) {
  post.text("Brand", "CITRUS DROP", [72, 126, 936, 86], 62, berry, {
    align: "center",
    fontWeight: "bold",
    letterSpacing: 5,
  });
  post.text("Promotion label", "A WEEKEND SPECIAL", [72, 245, 936, 68], 42, berry, {
    align: "center",
  });
  post.group("Editable citrus graphic", [
    post.ellipse("Orange rind", [109, 461, 862, 862], berry),
    post.ellipse("Orange pulp", [138, 490, 804, 804], orange),
    post.rotate(post.ellipse("Leaf left", [408, 390, 182, 74], "#426A50"), 24),
    post.rotate(post.ellipse("Leaf right", [554, 354, 181, 74], "#426A50"), -26),
  ]);
  post.text("Discount", "30%\nOFF", [166, 694, 748, 422], 172, berry, {
    align: "center",
    fontWeight: "bold",
  });
  post.text("Offer detail", "TAKE 30% OFF THE SUMMER EDIT", [80, 1392, 920, 65], 36, berry, {
    align: "center",
    fontWeight: "bold",
  });
  post.rect("CTA background", [212, 1535, 656, 128], berry, 64);
  post.text("CTA", "SHOP THE SALE", [230, 1571, 620, 64], 43, citrus, {
    align: "center",
    fontWeight: "bold",
  });
  post.text("Offer code", "USE CODE: SUN30", [72, 1732, 936, 64], 38, berry, { align: "center" });
}

function eventFlyer(post: PostBuilder) {
  post.text("Organizer", "THE LANTERN SOCIETY PRESENTS", [64, 62, 952, 48], 27, mint, {
    letterSpacing: 3,
  });
  post.text("Event headline", "Night\nMarket", [58, 154, 620, 352], 144, mint, {
    fontWeight: "bold",
  });
  post.ellipse("Lavender moon", [773, 123, 218, 218], lavender);
  post.ellipse("Moon shadow", [833, 100, 177, 177], night);
  post.text(
    "Event description",
    "Local makers. Late bites. Good records.",
    [64, 539, 952, 62],
    42,
    mint,
  );
  const awning = ["#C2AAFF", "#876CE1", "#C2AAFF", "#876CE1", "#C2AAFF", "#876CE1"];
  post.group("Editable market stall", [
    post.rect("Stall backdrop", [64, 664, 952, 344], "#373354", 30),
    post.rect("Counter", [136, 892, 808, 63], mint, 12),
    ...awning.map((color, index) =>
      post.rect(`Awning stripe ${index + 1}`, [132 + index * 136, 715, 136, 123], color, 20),
    ),
    post.ellipse("Display bowl", [227, 821, 152, 83], mint),
    post.rect("Record box", [749, 818, 108, 79], lavender, 9),
  ]);
  post.rect("Details rule", [64, 1061, 952, 2], mint);
  post.text("Date and time", "FRI 18 SEP / 6-10 PM", [64, 1116, 952, 74], 54, mint, {
    fontWeight: "bold",
  });
  post.text("Location", "LANTERN YARD / FREE ENTRY", [64, 1216, 952, 57], 34, lavender, {
    letterSpacing: 2,
  });
}

export const editorialTemplates: readonly (PostPage & { id: string; coverArt: string })[] = [
  {
    id: "form-and-fold",
    name: "Form & Fold",
    width: 1080,
    height: 1080,
    background: paper,
    group: editorialCategory.label,
    build: fashionEditorial,
    coverArt: `
      <rect x="186" y="25" width="105" height="188" fill="${indigo}"/>
      <circle cx="239" cy="91" r="34" fill="${apricot}"/>
      <rect x="211" y="90" width="45" height="87" rx="21" fill="${iris}" transform="rotate(-28 233 133)"/>
      <rect x="245" y="135" width="31" height="59" rx="15" fill="${paper}" transform="rotate(34 260 165)"/>
      <text x="23" y="101" font-family="Georgia,serif" font-size="39" font-weight="bold" fill="${indigo}">
        Form &amp;<tspan x="23" dy="45">Fold</tspan>
      </text>
      <text x="24" y="200" font-family="Arial,sans-serif" font-size="14" letter-spacing="2" fill="${indigo}">STYLE NOTES / 01</text>`,
  },
  {
    id: "citrus-drop",
    name: "Citrus Drop",
    width: 1080,
    height: 1920,
    background: citrus,
    group: editorialCategory.label,
    build: saleStory,
    coverArt: `
      <text x="160" y="37" text-anchor="middle" font-family="Arial,sans-serif" font-size="19"
        font-weight="bold" letter-spacing="3" fill="${berry}">CITRUS DROP</text>
      <circle cx="160" cy="125" r="66" fill="${orange}" stroke="${berry}" stroke-width="5"/>
      <ellipse cx="169" cy="60" rx="21" ry="8" transform="rotate(-23 169 60)" fill="#426A50"/>
      <text x="160" y="119" text-anchor="middle" font-family="Arial,sans-serif" font-size="32"
        font-weight="bold" fill="${berry}">30%<tspan x="160" dy="38">OFF</tspan></text>
      <rect x="110" y="201" width="100" height="19" rx="9" fill="${berry}"/>
      <text x="160" y="215" text-anchor="middle" font-family="Arial,sans-serif" font-size="11" fill="${citrus}">SHOP THE SALE</text>`,
  },
  {
    id: "night-market",
    name: "Night Market",
    width: 1080,
    height: 1350,
    background: night,
    group: editorialCategory.label,
    build: eventFlyer,
    coverArt: `
      <circle cx="250" cy="54" r="28" fill="${lavender}"/>
      <circle cx="262" cy="42" r="23" fill="${night}"/>
      <text x="24" y="59" font-family="Arial,sans-serif" font-size="40" font-weight="bold" fill="${mint}">
        Night<tspan x="24" dy="44">Market</tspan>
      </text>
      <rect x="23" y="124" width="274" height="68" rx="7" fill="#373354"/>
      <path d="M46 146h228" stroke="${lavender}" stroke-width="23" stroke-linecap="round"/>
      <path d="M83 146h170" stroke="#876CE1" stroke-width="23" stroke-dasharray="38 38"/>
      <rect x="46" y="169" width="228" height="10" rx="4" fill="${mint}"/>
      <text x="24" y="221" font-family="Arial,sans-serif" font-size="17" font-weight="bold" fill="${mint}">FRI 18 SEP / 6-10 PM</text>`,
  },
];
