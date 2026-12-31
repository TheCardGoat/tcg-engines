import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
export const hush = "rad-041-167",
  orianna = "rad-042-167",
  unit = "ogn-219-298";
export const runes = { order: "ogn-214-298", calm: "ogn-042-298", fury: "ogn-007-298" };
export const resources = () =>
  Object.values(runes).flatMap((cardId) => Array.from({ length: 8 }, () => ({ cardId })));
export function settle(g: RiftboundTestEngine) {
  g.settle({ maxActions: 80 });
}
