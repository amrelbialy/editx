import cityPhotoUrl from "../assets/city-layers.jpg";
import cityCoverUrl from "../assets/city-layers-cover.webp";
import coastPhotoUrl from "../assets/postcard-algarve.jpg";
import coastCoverUrl from "../assets/postcard-algarve-cover.webp";
import { photoCategory, photoTemplate } from "./playground-photo-loader";
import { brightPathTemplate } from "./playground-workshop-template";

export { photoCategory };

const editorialInk = "#2C231E";
const rust = "#963D28";
const ivory = "#FBF3DC";
const teal = "#08433E";

export const photoTemplates = [
  photoTemplate({
    id: "city-layers",
    name: "City Layers",
    width: 1080,
    height: 1080,
    background: "#F4E9D8",
    imageUrl: cityPhotoUrl,
    thumbnailUrl: cityCoverUrl,
    build(post, image) {
      post.image("Street style photograph", image, [450, 44, 586, 873], 1000, 1489);
      post.text("Series", "THE STREET EDIT", [44, 53, 350, 40], 24, rust, {
        fontWeight: "bold",
        letterSpacing: 4,
      });
      post.rect("Top rule", [44, 111, 334, 2], rust);
      post.text("Headline, first line", "City", [38, 251, 394, 142], 123, editorialInk, {
        fontFamily: "Georgia",
      });
      post.text("Headline, second line", "Layers", [38, 382, 396, 144], 111, editorialInk, {
        fontFamily: "Georgia",
        fontStyle: "italic",
      });
      post.text(
        "Deck",
        "A study in texture\nand movement.",
        [44, 570, 352, 100],
        35,
        editorialInk,
        {
          fontFamily: "Georgia",
        },
      );
      post.rect("Edition rule", [44, 838, 48, 4], rust);
      post.text("Edition", "AUTUMN  /  VOL. 01", [44, 874, 376, 43], 23, rust, {
        fontWeight: "bold",
        letterSpacing: 3,
      });
      post.rect("Footer rule", [44, 954, 992, 2], rust);
      post.text("Location", "DUMBO, BROOKLYN", [44, 983, 430, 35], 23, editorialInk, {
        letterSpacing: 3,
      });
      post.text(
        "Photo credit",
        "PHOTO: BRANDON ATCHISON / UNSPLASH",
        [484, 985, 552, 39],
        20,
        editorialInk,
        { align: "right", letterSpacing: 1 },
      );
    },
  }),
  photoTemplate(
    {
      id: "postcard-algarve",
      name: "Postcard from Algarve",
      width: 1200,
      height: 800,
      background: ivory,
      imageUrl: coastPhotoUrl,
      thumbnailUrl: coastCoverUrl,
      build(post, image) {
        post.image("Atlantic coast photograph", image, [32, 32, 1136, 638], 1440, 809);
        post.text("Greeting", "A POSTCARD FROM", [72, 386, 585, 45], 28, ivory, {
          fontWeight: "bold",
          letterSpacing: 6,
        });
        post.text("Destination", "Algarve", [64, 429, 780, 200], 150, ivory, {
          fontFamily: "Georgia",
          fontStyle: "italic",
        });
        post.rect("Footer rule", [32, 698, 1136, 2], teal);
        post.text("Location", "PORTUGAL  /  ATLANTIC COAST", [32, 720, 740, 50], 26, teal, {
          fontWeight: "bold",
          letterSpacing: 4,
        });
        post.text("Photo credit", "PHOTO: MO / UNSPLASH", [800, 723, 368, 44], 22, teal, {
          align: "right",
          letterSpacing: 1,
        });
      },
    },
    {
      name: "Postcard back",
      width: 1200,
      height: 800,
      background: ivory,
      group: photoCategory.label,
      build(post) {
        post.text("Series", "POSTCARDS  /  01", [58, 51, 460, 40], 23, teal, {
          fontWeight: "bold",
          letterSpacing: 4,
        });
        post.rect("Header rule", [58, 108, 1084, 2], teal);
        post.text("Greeting", "Wish you were here.", [58, 231, 494, 71], 51, teal, {
          fontFamily: "Georgia",
          fontStyle: "italic",
        });
        post.text(
          "Message",
          "Salt in the air, sand in my shoes.\nTaking the long way back.",
          [60, 335, 485, 136],
          31,
          teal,
          { fontFamily: "Georgia" },
        );
        post.rect("Postcard divider", [598, 176, 2, 518], teal);
        post.rect("Stamp border", [1010, 162, 132, 154], teal, 3);
        post.rect("Stamp inset", [1012, 164, 128, 150], ivory, 2);
        post.text("Stamp label", "STAMP", [1012, 224, 128, 36], 18, teal, {
          align: "center",
          letterSpacing: 2,
        });
        post.text("Recipient label", "TO", [655, 356, 462, 36], 24, teal, {
          fontWeight: "bold",
          letterSpacing: 4,
        });
        for (const y of [423, 502, 581, 660]) {
          post.rect("Address line", [655, y, 487, 2], "#91A497");
        }
        post.rect("Footer rule", [58, 719, 1084, 2], teal);
        post.text("Location", "ALGARVE  /  PORTUGAL", [58, 739, 460, 40], 19, teal, {
          letterSpacing: 3,
        });
      },
    },
  ),
  brightPathTemplate,
];
