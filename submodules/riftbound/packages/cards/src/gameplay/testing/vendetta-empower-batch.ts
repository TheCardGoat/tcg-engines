import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
import type { PlayerFixture } from "../../../../engine/src/index.ts";
export const hunter = "ven-070-166",
  lifeblade = "ven-093-166",
  sunhawk = "ven-122-166",
  marauder = "ven-074-166",
  roar = "ven-072-166",
  tools = "ven-077-166",
  claw = "ven-078-166",
  emissary = "ven-128-166",
  disc = "ven-087-166",
  formula = "ven-062-166";
export const body = "ogn-126-298",
  order = "ogn-214-298",
  unit = "ogn-219-298",
  big = "ogn-088-298";
export function setup(p1: PlayerFixture = {}, p2: PlayerFixture = {}) {
  return new RiftboundTestEngine(
    {
      p1: {
        ...p1,
        board: [
          ...[body, order].flatMap((cardId) => Array.from({ length: 10 }, () => ({ cardId }))),
          ...(p1.board ?? []),
        ],
      },
      p2,
    },
    ["ogn-278-298", "ogn-297-298"],
  );
}
export function settle(g: RiftboundTestEngine, combat = false) {
  for (let i = 0; i < 100; i++) {
    const s = g.state;
    if (s.prompt?.type === "orderTriggers") g.asPlayer(s.prompt.player).orderTriggers(s.prompt.ids);
    else if (combat && s.prompt?.type === "damage")
      g.asPlayer(s.prompt.player).assignDamage(s.prompt.targets);
    else if (s.prompt) return;
    else if (s.chain.length || (combat && s.showdown)) g.pass();
    else return;
  }
  throw new Error("Unsettled");
}
export function activate(g: RiftboundTestEngine, card: string, energy: number, ability = 0) {
  if (energy) g.energy("p1", energy);
  g.playerOne.activate(g.id("p1", card, "board"), ability);
  settle(g);
}
