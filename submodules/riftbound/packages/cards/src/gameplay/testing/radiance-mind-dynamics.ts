import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
export const projectile = "rad-056-167",
  bot = "rad-057-167",
  mage = "rad-058-167",
  nova = "rad-059-167",
  unit = "ogn-219-298",
  gear = "ogn-090-298",
  rune = "ogn-089-298";
export const resources = () => Array.from({ length: 24 }, () => ({ cardId: rune }));
export function settle(g: RiftboundTestEngine) {
  g.settle({ maxActions: 60 });
}
