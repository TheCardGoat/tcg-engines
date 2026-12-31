// Reviewed against the printed faces and the card-specific rulings.
import type { SwuUpgradeCard } from "@tcg/star-wars-unlimited-types";

export const swuSnapshotReflexes = {
  title: "Snapshot Reflexes",
  cost: 1,
  text: "When Played: You may attack with attached unit.",
  unique: false,
  rules: "You may only attack with your own units. Units must be ready in order to attack.\n",
  upgradePower: 1,
  upgradeHp: 1,
  id: "9985638644",
  rarity: "common",
  aspects: ["cunning"],
  traits: ["learned"],
  types: ["upgrade"],
  setId: {
    set: "SOR",
    number: 215,
  },
  setCodes: [
    {
      set: "SOR",
      number: 215,
    },
    {
      set: "SHD",
      number: 223,
    },
  ],
  internalName: "snapshot-reflexes",
  cardType: "upgrade",
  canonicalId: "snapshot-reflexes",
  slug: "snapshot-reflexes",
  name: "Snapshot Reflexes",
  printings: [
    {
      id: "SOR_215",
      artId: "419",
      setCode: "SOR",
      collectorNumber: "215",
      rarity: "common",
      imageUrl: "https://cdn.starwarsunlimited.com/SWH_01_215_Snapshot_Reflexes_fa4a7864c6.png",
    },
    {
      id: "1627207939",
      artId: "419",
      setCode: "SOR",
      collectorNumber: "215",
      rarity: "common",
      imageUrl:
        "https://cdn.starwarsunlimited.com//0131215en_Snapshot_Reflexes_Foil_7a842530b4.png",
    },
    {
      id: "4368671654",
      artId: "419",
      setCode: "SOR",
      collectorNumber: "477",
      rarity: "common",
      imageUrl:
        "https://cdn.starwarsunlimited.com//SWH_01_477_Snapshot_Reflexes_HYP_49c57bbe52.png",
    },
    {
      id: "6725886199",
      artId: "419",
      setCode: "SOR",
      collectorNumber: "477",
      rarity: "common",
      imageUrl:
        "https://cdn.starwarsunlimited.com//0132477en_Snapshot_Reflexes_HYP_Foil_f728b68dc3.png",
    },
  ],
  abilities: [
    {
      kind: "triggered",
      text: "When Played: You may attack with attached unit.",
      trigger: { event: "played" },
      effects: [
        {
          type: "optional",
          effects: [{ type: "attack", mode: "choose", attacker: { type: "attachedUnit" } }],
        },
      ],
    },
  ],
} satisfies SwuUpgradeCard;

export default swuSnapshotReflexes;
