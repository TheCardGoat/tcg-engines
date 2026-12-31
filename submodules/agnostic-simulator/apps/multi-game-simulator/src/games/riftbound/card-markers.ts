import type { RiftboundClientCardV1, RiftboundClientMatchStateV1 } from "@tcg/riftbound-tabletop";
import { cardMight, mightBreakdown } from "./card-might";
import type { MarkerIconName } from "./card-marker-icons";

export const keywordMarkers = {
  tank: { label: "Tank", color: "#355868" },
  ganking: { label: "Ganking", color: "#356a67" },
  assault: { label: "Assault", color: "#884e32" },
  shield: { label: "Shield", color: "#365d87" },
  deflect: { label: "Deflect", color: "#3b6e87" },
  backline: { label: "Backline", color: "#575d80" },
  deathknell: { label: "Deathknell", color: "#635165" },
  weaponmaster: { label: "Weaponmaster", color: "#7b643c" },
  hunt: { label: "Hunt", color: "#526b37" },
  ambush: { label: "Ambush", color: "#535d42" },
} as const;
export type KeywordMarker = keyof typeof keywordMarkers;
export interface TabletopMarker {
  id: string;
  icon: MarkerIconName;
  label: string;
  value?: string;
  color: string;
  position: "center" | "edge";
}
const keywordIds = Object.keys(keywordMarkers) as KeywordMarker[];
/** Only standalone keyword declarations, never conditional mentions in rules text. */
function printedKeywords(text?: string): string[] {
  return (text ?? "").split("\n").flatMap((line) => {
    const match = /^\s*\[([^\]]+)\]/.exec(line);
    return match ? [match[1]!] : [];
  });
}
export function tabletopMarkers(
  card: RiftboundClientCardV1,
  state: RiftboundClientMatchStateV1,
): TabletopMarker[] {
  if (card.hiddenAt)
    return [
      {
        id: "hidden",
        icon: "hidden",
        label: "Hidden battlefield card",
        color: "#18303e",
        position: "edge",
      },
    ];
  if (
    card.face !== "up" ||
    !["base", "play", "battlefieldTwo", "battlefieldThree", "legend"].includes(card.zone)
  )
    return [];
  const definition = state.cardDefinitions[card.cardId];
  const markers: TabletopMarker[] = [];
  const gear = Object.values(state.cards).filter(
    (item) => item.attachedTo === card.id && item.face === "up",
  );
  const add = (
    id: string,
    icon: MarkerIconName,
    label: string,
    color: string,
    value?: string,
    position: TabletopMarker["position"] = "edge",
  ) => markers.push({ id, icon, label, color, value, position });
  if (card.counters.damage)
    add(
      "damage",
      "damage",
      `${card.counters.damage} marked damage`,
      "#a82c3a",
      String(card.counters.damage),
      "center",
    );
  const might = cardMight(card, definition, state);
  const bonus = might !== undefined ? might - (definition?.might ?? might) : 0;
  if (bonus) {
    const parts = mightBreakdown(card, definition, state);
    const signed = `${bonus > 0 ? "+" : ""}${bonus}`;
    add(
      "might",
      "might",
      `${signed} might adjustment: Buff ${parts.buff}, gear ${parts.gear}, this turn ${parts.turn}, other ${parts.adjustment}`,
      bonus > 0 ? "#8b6b25" : "#923b44",
      signed,
    );
  }
  if (card.token) add("token", "token", "Token", "#8b784e");
  if (card.counters.empowered)
    add(
      "empowered",
      "empowered",
      `Empowered${card.counters.empowered > 1 ? ` (${card.counters.empowered})` : ""}`,
      "#60428d",
      card.counters.empowered > 1 ? String(card.counters.empowered) : undefined,
    );
  if (gear.length)
    add("gear", "gear", `${gear.length} attached gear`, "#8b6b25", String(gear.length));
  const keywords = [
    // Catalog metadata and rules text describe the same printed abilities.
    ...new Set(
      [
        ...(card.attachedTo ? [] : (definition?.keywords ?? [])),
        ...printedKeywords(card.attachedTo ? undefined : definition?.rulesText),
      ].map((keyword) => keyword.trim().toLowerCase()),
    ),
    ...gear.flatMap((item) => printedKeywords(state.cardDefinitions[item.cardId]?.effectText)),
  ];
  for (const id of keywordIds) {
    const printed = keywords.filter((value) => new RegExp(`^${id}(?: \\d+)?$`, "i").test(value));
    const granted = card.counters[id];
    if (!printed.length && !granted) continue;
    const amount = printed.reduce(
      (total, keyword) => total + Number(keyword.match(/\d+$/)?.[0] ?? 0),
      granted ?? 0,
    );
    const { label, color } = keywordMarkers[id];
    add(
      id,
      id,
      `${label}${amount > 1 ? ` ${amount}` : ""}${granted ? " · manually recorded" : ""}`,
      color,
      amount > 1 ? String(amount) : undefined,
    );
  }
  for (const [key, value] of Object.entries(card.counters)) {
    if (["buff", "damage", "empowered", "might", "might_turn", ...keywordIds].includes(key))
      continue;
    add(key, "counter", `${key}: ${value}`, "#183840", String(value));
  }
  return markers;
}
