// Reviewed reprint. Keep the printed metadata and share the rules.
import type { SwuEventCard } from "@tcg/star-wars-unlimited-types";
import { ability } from "../../../helpers/ability.ts";
import edition from "../../09_IC27/events/youre-my-only-hope.ts";

export const swuYoureMyOnlyHope = {
  title: "You're My Only Hope",
  cost: 3,
  text: "Look at the top card of your deck. You may play it. It costs [5 resources] less. If your base has 5 or less remaining HP, you may play it for free instead.",
  unique: false,
  rules:
    "“Play for free” ignores all resource costs, including the aspect penalty, but not other additional costs.\n",
  id: "3509161777",
  rarity: "rare",
  aspects: ["heroism"],
  traits: ["gambit"],
  types: ["event"],
  setId: {
    set: "SOR",
    number: 246,
  },
  setCodes: [
    {
      set: "SOR",
      number: 246,
    },
  ],
  internalName: "youre-my-only-hope",
  cardType: "event",
  canonicalId: "youre-my-only-hope",
  slug: "youre-my-only-hope",
  name: "You're My Only Hope",
  printings: [
    {
      id: "SOR_246",
      artId: "50",
      setCode: "SOR",
      collectorNumber: "246",
      rarity: "rare",
      imageUrl: "https://cdn.starwarsunlimited.com/SWH_01_246_Youre_My_Only_Hope_372787ccf9.png",
    },
    {
      id: "3794938416",
      artId: "50",
      setCode: "SOR",
      collectorNumber: "246",
      rarity: "rare",
      imageUrl:
        "https://cdn.starwarsunlimited.com//0131246en_Youre_My_Only_Hope_Foil_f84f71c75a.png",
    },
    {
      id: "5459664318",
      artId: "50",
      setCode: "SOR",
      collectorNumber: "504",
      rarity: "rare",
      imageUrl:
        "https://cdn.starwarsunlimited.com//0132504en_Youre_My_Only_Hope_HYP_Foil_11df0d97cf.png",
    },
    {
      id: "4492106433",
      artId: "swu-db:4492106433",
      setCode: "SOR",
      collectorNumber: "504",
      rarity: "rare",
      imageUrl: "https://cdn.swu-db.com/images/cards/SOR/504.png",
    },
  ],
  abilities: ability.reprint(edition.abilities, [
    "Look at the top card of your deck. You may play it. It costs [5 resources] less. If your base has 5 or less remaining HP, you may play it for free instead.",
  ]),
} satisfies SwuEventCard;

export default swuYoureMyOnlyHope;
