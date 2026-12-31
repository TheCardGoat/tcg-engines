import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
export const survivor = "rad-088-167",
  shrine = "rad-089-167",
  unit = "ogn-219-298",
  big = "rad-067-167",
  rune = "ogn-126-298";
export const resources = () => Array.from({ length: 24 }, () => ({ cardId: rune }));
export function settle(g: RiftboundTestEngine) {
  g.settle({ maxActions: 60 });
}
