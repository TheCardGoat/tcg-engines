import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
export const squad = "rad-075-167",
  zeebles = "rad-076-167",
  wrath = "rad-077-167",
  tusker = "rad-078-167",
  unit = "ogn-219-298",
  gear = "ogn-090-298",
  rune = "ogn-126-298";
export const resources = () => Array.from({ length: 16 }, () => ({ cardId: rune }));
export function settle(g: RiftboundTestEngine) {
  g.settle({ maxActions: 60 });
}
