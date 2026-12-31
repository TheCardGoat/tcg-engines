import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
export const ntofo = "rad-071-167",
  traveler = "rad-072-167",
  armory = "rad-073-167",
  witness = "rad-074-167",
  unit = "ogn-219-298",
  rune = "ogn-126-298";
export const resources = () => Array.from({ length: 8 }, () => ({ cardId: rune }));
export function settle(g: RiftboundTestEngine) {
  g.settle({ maxActions: 60 });
}
