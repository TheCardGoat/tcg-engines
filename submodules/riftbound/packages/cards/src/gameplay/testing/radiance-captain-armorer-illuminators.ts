import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
export const captain = "rad-129-167",
  armorer = "rad-130-167",
  illuminators = "rad-131-167",
  unit = "ogn-219-298",
  big = "ogn-088-298",
  rune = "ogn-214-298",
  body = "ogn-126-298",
  portal = "rad-087-167",
  offer = "rad-101-167",
  recruit = "ven-t04";
export const resources = () => Array.from({ length: 16 }, () => ({ cardId: rune }));
export function settle(g: RiftboundTestEngine) {
  g.settle({ triggerOrder: "listed", maxActions: 80 });
}
