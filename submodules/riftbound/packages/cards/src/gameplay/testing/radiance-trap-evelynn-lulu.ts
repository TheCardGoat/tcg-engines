import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
export const trap = "rad-108-167",
  evelynn = "rad-109-167",
  lulu = "rad-110-167",
  hidden = "rad-095-167",
  unit = "ogn-219-298",
  rune = "ogn-166-298";
export const resources = () => Array.from({ length: 12 }, () => ({ cardId: rune }));
export function settle(g: RiftboundTestEngine) {
  g.settle({ maxActions: 80 });
}
