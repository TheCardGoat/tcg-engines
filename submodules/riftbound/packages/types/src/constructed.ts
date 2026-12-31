/** General Constructed registration lists. The November additions take effect in Korea
 * and Traditional Chinese regions at their local Radiance release.
 * https://playriftbound.com/en-us/rules-hub/
 * https://playriftbound.com/en-us/news/announcements/radiance-ban-list-updates-effective-november-23-2026/
 */
export type RiftboundConstructedFormat = "standard" | "2v2";
export type RiftboundBanList = "2026-09-18" | "2026-11-23";
const septemberCards = [
  "Called Shot",
  "Ekko, Recurrent",
  "Draven, Vanquisher",
  "Fight or Flight",
  "Scrapheap",
  "Stealthy Pursuer",
  "Stacked Deck",
] as const;
const septemberFields = [
  "The Arena's Greatest",
  "Aspirant's Climb",
  "The Dreaming Tree",
  "Obelisk of Power",
  "Reaver's Row",
] as const;
export const riftboundConstructedPolicy = {
  sourceUrl: "https://playriftbound.com/en-us/rules-hub/",
  updatedAt: "2026-11-23",
  reviewedAt: "2026-12-16",
  bannedCards: [
    ...septemberCards,
    "Riven, Broken Blade",
    "Zhonya's Hourglass",
    "Stellacorn Herder",
    "Nocturne, Horrifying",
    "Rhasa the Sunderer",
    "Brynhir Thundersong",
    "Dazzling Aurora",
    "Baited Hook",
  ],
  bannedBattlefields: [...septemberFields, "Star Spring", "Emperor's Dais"],
  additional2v2Legends: ["Wuju Bladesman"],
} as const;
function normalized(name: string): string {
  return name
    .normalize("NFC")
    .replace(/[’‘]/g, "'")
    .toLocaleLowerCase("en-US");
}
/** Match full names across printings; the Hub uses shortened names for these two entries. */
export function riftboundConstructedBan(
  name: string,
  format: RiftboundConstructedFormat,
  banList: RiftboundBanList = riftboundConstructedPolicy.updatedAt,
): string | undefined {
  const candidate = normalized(name);
  if (format === "2v2" && candidate === "fight or flight" && banList === "2026-11-23")
    return undefined;
  const common =
    banList === "2026-09-18"
      ? [...septemberCards, ...septemberFields]
      : [
          ...riftboundConstructedPolicy.bannedCards,
          ...riftboundConstructedPolicy.bannedBattlefields,
        ];
  const match = common.find((banned) => normalized(banned) === candidate);
  if (match) return match;
  if (candidate === "dreaming tree") return "The Dreaming Tree";
  if (
    format === "2v2" &&
    ["Wuju Bladesman", "Wuju Bladesman, Starter", "Master Yi, Wuju Bladesman"].some(
      (alias) => normalized(alias) === candidate,
    )
  )
    return "Wuju Bladesman";
  return undefined;
}
