import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
export const note = "rad-048-167",
  smith = "rad-049-167",
  unit = "ogn-219-298",
  rune = "ogn-089-298";
export const resources = () => Array.from({ length: 8 }, () => ({ cardId: rune }));
export function settle(g: RiftboundTestEngine) {
  g.settle({ maxActions: 60 });
}
