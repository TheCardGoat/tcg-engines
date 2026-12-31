// Reviewed against the printed faces and the card-specific rulings.
import type { SwuUpgradeCard } from "@tcg/star-wars-unlimited-types";

export const swuSnapshotReflexes = {
  title: "Snapshot Reflexes",
  cost: 1,
  text: "When Played: You may attack with attached unit. (It can only attack if it's ready.)",
  unique: false,
  rules:
    "You can only attack with your own readied units, so playing Snapshot Reflexes on an enemy unit does not trigger an attack.",
  upgradePower: 1,
  upgradeHp: 1,
  id: "2011561919",
  rarity: "special",
  aspects: ["cunning"],
  traits: ["learned"],
  types: ["upgrade"],
  setId: {
    set: "SHD",
    number: 223,
  },
  setCodes: [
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
      id: "SHD_223",
      artId: "6406",
      setCode: "SHD",
      collectorNumber: "223",
      rarity: "special",
      imageUrl: "https://cdn.starwarsunlimited.com//0201223_EN_Snapshot_Reflexes_150cba7ffb.png",
    },
  ],
  abilities: [
    {
      kind: "triggered",
      text: "When Played: You may attack with attached unit. (It can only attack if it's ready.)",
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
