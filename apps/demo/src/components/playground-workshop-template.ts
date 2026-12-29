import portraitUrl from "../assets/bright-path.webp";
import coverUrl from "../assets/bright-path-cover.webp";
import { photoTemplate } from "./playground-photo-loader";

const ink = "#17233F";
const mint = "#BCE8D5";
const green = "#25866A";
const coral = "#FF9B7A";
const peach = "#FFE3D4";
const sun = "#FFC845";
const headline = { fontWeight: "bold", letterSpacing: -4 } as const;

const sparkle = "M40 0 C44 28 52 36 80 40 C52 44 44 52 40 80 C36 52 28 44 0 40 C28 36 36 28 40 0 Z";
const sparkleBox = { width: 80, height: 80 };

export const brightPathTemplate = photoTemplate({
  id: "bright-path",
  name: "Bright Path Workshop",
  width: 1080,
  height: 1350,
  background: "#FFFFFF",
  imageUrl: portraitUrl,
  imageType: "image/webp",
  thumbnailUrl: coverUrl,
  build(post, portrait) {
    post.rect("Color block", [0, 1060, 1080, 290], mint);
    post.ellipse("Portrait halo", [520, 600, 500, 500], peach);
    post.path(
      "Outline cloud",
      [28, 900, 260, 170],
      "M40 150 C10 150 4 105 34 92 C26 50 78 32 100 56 C114 14 180 12 190 62 C232 56 252 104 224 128 C236 150 210 156 196 150 Z",
      { stroke: green, strokeWidth: 8 },
    );
    post.path(
      "Zigzag line",
      [770, 84, 250, 70],
      "M4 60 L45 10 L86 60 L127 10 L168 60 L209 10 L246 60",
      { stroke: green, strokeWidth: 9 },
    );
    post.text("Eyebrow", "FREE EVENING WORKSHOP", [64, 92, 520, 40], 26, green, {
      fontWeight: "bold",
      letterSpacing: 4,
    });
    post.rotate(
      post.path(
        "Headline highlight",
        [52, 376, 316, 108],
        "M10 30 C60 6 260 0 322 18 C334 40 326 80 316 98 C240 110 90 112 12 96 C2 76 0 50 10 30 Z",
        { fill: coral },
        { width: 330, height: 112 },
      ),
      -2,
    );
    post.text("Headline, first line", "learn to", [58, 214, 860, 140], 124, ink, headline);
    post.text("Headline, highlighted word", "build", [58, 352, 340, 140], 124, ink, headline);
    post.text("Headline, second line", "the", [394, 352, 300, 140], 124, ink, headline);
    post.text("Headline, last line", "future.", [58, 490, 620, 140], 124, ink, headline);
    post.text(
      "Description",
      "A hands-on class for first-time\nmakers. No experience needed.",
      [64, 672, 470, 90],
      30,
      ink,
    );
    post.group("Call to action", [
      post.rect("Button", [64, 810, 340, 84], ink, 42),
      post.text("Button label", "save your seat", [64, 833, 340, 40], 30, "#FFFFFF", {
        fontWeight: "bold",
        align: "center",
      }),
    ]);
    post.image("Speaker cut-out", portrait, [466, 590, 591, 760], 591, 760);
    post.path("Sparkle", [452, 578, 80, 80], sparkle, { fill: sun });
    post.path("Small sparkle", [994, 760, 44, 44], sparkle, { fill: green }, sparkleBox);
    post.text("Date", "THU 24 MAY  /  6 PM", [64, 1112, 400, 40], 26, ink, {
      fontWeight: "bold",
      letterSpacing: 3,
    });
    post.text("Wordmark", "brightpath.", [64, 1218, 420, 72], 60, ink, headline);
  },
});
