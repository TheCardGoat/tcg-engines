import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
export const expert = "rad-093-167",
  simian = "rad-094-167",
  companion = "rad-095-167",
  satchel = "rad-096-167",
  unit = "ogn-219-298",
  rune = "ogn-166-298",
  bomb = "token:bomb",
  gear = "sfd-095-221",
  discipline = "ogn-058-298";
export const resources = () => Array.from({ length: 16 }, () => ({ cardId: rune }));
export function settle(g: RiftboundTestEngine) {
  g.settle({ triggerOrder: "listed", maxActions: 80 });
}
