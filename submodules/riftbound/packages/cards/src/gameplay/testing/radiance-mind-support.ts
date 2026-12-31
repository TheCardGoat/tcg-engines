import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
export const spell = "rad-051-167",
  extractor = "rad-052-167",
  oracle = "rad-053-167",
  peddler = "rad-054-167",
  unit = "ogn-219-298",
  rune = "ogn-089-298";
export const resources = () => Array.from({ length: 8 }, () => ({ cardId: rune }));
export function settle(g: RiftboundTestEngine) {
  g.settle({ maxActions: 60 });
}
