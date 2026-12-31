// Reviewed reprint. Keep the printed metadata and share the rules.
import type { SwuUnitCard } from "@tcg/star-wars-unlimited-types";
import edition from "../../09_IC27/units/lor-san-tekka-secret-keeper.ts";

export const swuLorSanTekkaSecretKeeper = {
  title: "Lor San Tekka",
  subtitle: "Secret Keeper",
  cost: 2,
  hp: 2,
  power: 3,
  text: "When Defeated: You may give an Experience token to a <uq> (unique) unit.",
  unique: true,
  id: "9910098295",
  rarity: "uncommon",
  aspects: ["command", "heroism"],
  traits: ["resistance"],
  arena: "ground",
  types: ["unit"],
  setId: {
    set: "LOF",
    number: 95,
  },
  setCodes: [
    {
      set: "LOF",
      number: 95,
    },
  ],
  internalName: "lor-san-tekka#secret-keeper",
  cardType: "unit",
  canonicalId: "lor-san-tekka#secret-keeper",
  slug: "lor-san-tekka-secret-keeper",
  name: "Lor San Tekka",
  printings: [
    {
      id: "LOF_095",
      artId: "27499",
      setCode: "LOF",
      collectorNumber: "95",
      rarity: "uncommon",
      imageUrl: "https://cdn.starwarsunlimited.com//05010095_EN_Lor_San_Tekka_d2ebf09e7c.png",
    },
    {
      id: "5882015288",
      artId: "27499",
      setCode: "LOF",
      collectorNumber: "359",
      rarity: "uncommon",
      imageUrl: "https://cdn.starwarsunlimited.com//05020359_EN_Lor_San_Tekka_db55cff6f1.png",
    },
    {
      id: "2338442637",
      artId: "27499",
      setCode: "LOF",
      collectorNumber: "597",
      rarity: "uncommon",
      imageUrl: "https://cdn.starwarsunlimited.com//05310597_EN_Lor_San_Tekka_36d37f5815.png",
    },
    {
      id: "0139080040",
      artId: "27499",
      setCode: "LOF",
      collectorNumber: "835",
      rarity: "uncommon",
      imageUrl: "https://cdn.starwarsunlimited.com//05320835_EN_Lor_San_Tekka_6a07500127.png",
    },
  ],
  abilities: edition.abilities,
} satisfies SwuUnitCard;

export default swuLorSanTekkaSecretKeeper;
