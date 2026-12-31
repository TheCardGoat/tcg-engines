import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
export const ksante = "rad-086-167",
  portal = "rad-087-167",
  unit = "ogn-219-298",
  rune = "ogn-126-298";
export const resources = () => Array.from({ length: 12 }, () => ({ cardId: rune }));
export function settle(g: RiftboundTestEngine) {
  g.settle({ maxActions: 60 });
}
