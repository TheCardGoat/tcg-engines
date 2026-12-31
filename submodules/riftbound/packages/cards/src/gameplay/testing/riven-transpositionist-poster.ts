import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
export const riven = "rad-114-167",
  transposer = "rad-115-167",
  poster = "rad-116-167",
  unit = "ogn-219-298",
  big = "rad-067-167",
  rune = "ogn-166-298",
  recruit = "ven-t04";
export const resources = () => Array.from({ length: 16 }, () => ({ cardId: rune }));
export function settle(g: RiftboundTestEngine) {
  g.settle({ triggerOrder: "listed", maxActions: 80 });
}
export function close(g: RiftboundTestEngine) {
  for (let i = 0; i < 80 && g.state.showdown; i++) {
    if (g.state.prompt) throw new Error(g.state.prompt.type);
    g.pass();
    settle(g);
  }
}
export function activate(g: RiftboundTestEngine, target: string) {
  g.power("p1", rune, 1);
  g.playerOne.activate(g.id("p1", transposer, "board"), 0, { targets: [[target]] });
  settle(g);
}
