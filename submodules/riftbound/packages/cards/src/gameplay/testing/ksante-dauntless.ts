import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
export const ksante = "rad-045-167",
  unit = "ogn-219-298",
  recruit = "ven-t04";
export function settle(g: RiftboundTestEngine) {
  g.settle({ maxActions: 60 });
}
