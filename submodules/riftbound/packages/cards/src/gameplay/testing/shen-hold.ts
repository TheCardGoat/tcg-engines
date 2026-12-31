import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
export const shen = "ven-138-166",
  unit = "ogn-219-298",
  gear = "unl-138-219";
export function settle(g: RiftboundTestEngine) {
  g.settle({ triggerOrder: "listed", maxActions: 100 });
}
