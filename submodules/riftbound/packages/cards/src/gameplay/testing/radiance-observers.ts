import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, testRunes } from "../../../../engine/src/index.ts";
export const root = "rad-024-167",
  conservator = "rad-030-167",
  big = "ogn-088-298",
  small = "ogn-044-298",
  seven = "ogn-034-298",
  breach = "ven-066-166";
export function settle(g: RiftboundTestEngine) {
  g.settle({ triggerOrder: "listed", maxActions: 80 });
}
export const runes = testRunes;
export function fund(g: RiftboundTestEngine, card: string) {
  const c = getGameplayCard(card).cost;
  g.energy("p1", c.energy);
  if (c.power) g.power("p1", runes[c.domains[0]], c.power);
}
