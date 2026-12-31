import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
export const chrono = "rad-050-167",
  unit = "ogn-219-298",
  rune = "ogn-089-298";
export function settle(g: RiftboundTestEngine) {
  g.settle({ maxActions: 60 });
}
