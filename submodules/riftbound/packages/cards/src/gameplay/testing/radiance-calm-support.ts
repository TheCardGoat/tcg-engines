import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
export const hunker = "rad-034-167",
  bloom = "rad-035-167",
  raptor = "rad-036-167",
  unit = "ogn-219-298";
export const runes = { calm: "ogn-042-298", order: "ogn-214-298", fury: "ogn-007-298" };
export function settle(g: RiftboundTestEngine) {
  g.settle({ maxActions: 80 });
}
export function fund(g: RiftboundTestEngine, id: string) {
  const c = getGameplayCard(id).cost;
  g.energy("p1", c.energy);
  if (c.power) g.power("p1", id === "rad-013-167" ? runes.fury : runes.calm, c.power);
}
