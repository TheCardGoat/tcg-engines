import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
export const jarvan = "rad-133-167",
  anthem = "rad-134-167",
  fallen = "rad-135-167",
  unit = "ogn-219-298",
  small = "rad-131-167",
  gear = "rad-123-167",
  rune = "ogn-214-298";
export const resources = () => Array.from({ length: 16 }, () => ({ cardId: rune }));
export function settle(g: RiftboundTestEngine) {
  g.settle({ maxActions: 100 });
}
export function fund(g: RiftboundTestEngine, card: string) {
  const cost = getGameplayCard(card).cost;
  g.energy("p1", cost.energy);
  g.power("p1", rune, cost.power);
}
