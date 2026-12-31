import type { RiftboundClientCardDefinitionV1 } from "@tcg/riftbound-tabletop";

export interface OfficialRiftboundFixtureCard {
  readonly id: string;
  readonly definition: RiftboundClientCardDefinitionV1;
}

/**
 * A small, deterministic slice of the official Riot Card Gallery.
 *
 * These are real Origins printings, not simulator placeholders. Keeping the
 * slice in source makes the visual route work offline and prevents catalog
 * ordering or availability from changing the fixture under test.
 *
 * Source: https://playriftbound.com/en-us/card-gallery/
 * Verified: 2026-07-27
 */
export const officialRiftboundFixtureCards = [
  {
    id: "ogn-056-298",
    definition: {
      name: "Adaptatron",
      cardType: "Unit",
      might: 3,
      domains: ["Calm"],
      imageUrl:
        "https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/a3ddb00a2a872eaceb96469739531414aa27455d-744x1039.png?accountingTag=RB",
    },
  },
  {
    id: "ogn-066a-298",
    definition: {
      name: "Ahri, Alluring",
      cardType: "Unit",
      might: 4,
      domains: ["Calm"],
      imageUrl:
        "https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/933f5d58cc0e27d017982306b9ae0f581c9c8d27-744x1039.png?accountingTag=RB",
    },
  },
  {
    id: "ogn-119a-298",
    definition: {
      name: "Ahri, Inquisitive",
      cardType: "Unit",
      might: 3,
      domains: ["Mind"],
      imageUrl:
        "https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/7adc5aa8dba66bf918b8140699cb3a74f7b0efb5-744x1039.png?accountingTag=RB",
    },
  },
  {
    id: "ogn-230-298",
    definition: {
      name: "Albus Ferros",
      cardType: "Unit",
      might: 3,
      domains: ["Order"],
      imageUrl:
        "https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/ec0be8d2a79196b689fccf9ee42ce8baa7e9c35e-744x1039.png?accountingTag=RB",
    },
  },
  {
    id: "ogn-148-298",
    definition: {
      name: "Anivia, Primal",
      cardType: "Unit",
      might: 8,
      domains: ["Body"],
      imageUrl:
        "https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/ca1a56035333e31b3a04d67ee9131bb4d533e5db-744x1039.png?accountingTag=RB",
    },
  },
  {
    id: "ogn-107-298",
    definition: {
      name: "Ava Achiever",
      cardType: "Unit",
      might: 4,
      domains: ["Mind"],
      imageUrl:
        "https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/93e91aa99eb09baa68dd95b0013a89d9ffde5240-744x1039.png?accountingTag=RB",
    },
  },
] as const satisfies readonly OfficialRiftboundFixtureCard[];

/** Additional board-layout fixtures from the official gallery snapshot, 2026-10-26. */
export const officialBoardFixtureCards = [
  {
    id: "ogn-280-298",
    definition: {
      name: "Grove of the God-Willow",
      cardType: "Battlefield",
      domains: ["Colorless"],
      imageUrl:
        "https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/1574863000ab23d69cbd388a32b1a09f29f78d5f-1038x744.png?accountingTag=RB",
    },
  },
  {
    id: "ogn-297-298",
    definition: {
      name: "Windswept Hillock",
      cardType: "Battlefield",
      domains: ["Colorless"],
      imageUrl:
        "https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/aba557a4053fd76c6aa95b2b907ec682bad70d9f-1038x744.png?accountingTag=RB",
    },
  },
  {
    id: "ogn-299-298",
    definition: {
      name: "Daughter of the Void",
      cardType: "Legend",
      domains: ["Fury", "Mind"],
      imageUrl:
        "https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/57e13462b8fea9a5cfa1b424d3ad3005f37b00ad-1488x2078.png?accountingTag=RB",
    },
  },
  {
    id: "ogn-249-298",
    definition: {
      name: "Relentless Storm",
      cardType: "Legend",
      domains: ["Fury", "Body"],
      imageUrl:
        "https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/8ef9c1827ccbba313d4591275e831854afffa5b1-744x1039.png?accountingTag=RB",
    },
  },
  {
    id: "ogn-126-298",
    definition: {
      name: "Body Rune",
      cardType: "Rune",
      domains: ["Body"],
      imageUrl:
        "https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/3b3c3c07626d6180457c849047e0228dc0d19539-744x1039.png?accountingTag=RB",
    },
  },
  {
    id: "ogn-304-star-298",
    definition: {
      name: "Blind Monk",
      cardType: "Legend",
      domains: ["Calm", "Body"],
      imageUrl:
        "https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/b4dfd543b1cfcdefba4568fe78146e0d6e46add7-1488x2078.png?accountingTag=RB",
    },
  },
] satisfies readonly OfficialRiftboundFixtureCard[];
