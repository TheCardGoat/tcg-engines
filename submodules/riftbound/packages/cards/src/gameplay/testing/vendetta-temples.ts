import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
export const temple = "ven-159-166",
  shadow = "ven-165-166",
  legend = "ven-147-166",
  unit = "ogn-219-298",
  tank = "sfd-055-221",
  flash = "ogs-011-024",
  rune = "ogn-042-298";
export function settle(g: RiftboundTestEngine) {
  g.settle({ triggerOrder: "listed", maxActions: 100 });
}
