import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
export const clone = "token:shadow-clone",
  zed = "ven-023-166",
  deathMark = "ven-144-166",
  unit = "ogn-219-298",
  gear = "ogn-090-298",
  fury = "ogn-007-298",
  order = "ogn-214-298";
export function settle(g: RiftboundTestEngine) {
  g.settle({ maxActions: 60 });
}
