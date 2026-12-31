import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
export const avalanche = "rad-079-167",
  swarm = "rad-080-167",
  herd = "rad-081-167",
  unit = "ogn-219-298",
  rune = "ogn-126-298";
export const resources = () => Array.from({ length: 20 }, () => ({ cardId: rune }));
export function settle(g: RiftboundTestEngine) {
  g.settle({ maxActions: 60 });
}
