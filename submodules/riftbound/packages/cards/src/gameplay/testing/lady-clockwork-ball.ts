import { expect } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, applyAction } from "../../../../engine/src/index.ts";
import type { PlayerFixture } from "../../../../engine/src/index.ts";
export const lady = "rad-145-167",
  ball = "rad-146-167",
  shield = "rad-123-167",
  unit = "ogn-219-298",
  big = "ogn-088-298",
  gold = "unl-t05";
export const runes = {
  order: "ogn-214-298",
  fury: "ogn-007-298",
  calm: "ogn-042-298",
  mind: "ogn-089-298",
  body: "ogn-126-298",
  chaos: "ogn-166-298",
};
export function setup(p1: PlayerFixture = {}, p2: PlayerFixture = {}) {
  return new RiftboundTestEngine(
    {
      p1: {
        ...p1,
        board: [
          ...Object.values(runes).flatMap((cardId) =>
            Array.from({ length: 10 }, () => ({ cardId })),
          ),
          ...(p1.board ?? []),
        ],
      },
      p2,
    },
    ["ogn-278-298", "ogn-278-298"],
  );
}
export function settle(g: RiftboundTestEngine) {
  g.settle({ triggerOrder: "listed", maxActions: 100 });
}
export function nextMain(g: RiftboundTestEngine) {
  g.playerOne.endTurn();
  settle(g);
  g.playerTwo.endTurn();
  settle(g);
  expect(g.state.prompt?.type).toBe("targets");
}
export function animate(g: RiftboundTestEngine, target: string) {
  g.energy("p1", 1);
  const action = { type: "chooseTargets" as const, targets: [[target]] };
  expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
  g.act("p1", action);
  settle(g);
}
export function fund(g: RiftboundTestEngine, cardId: string) {
  const c = getGameplayCard(cardId).cost;
  g.energy("p1", c.energy);
  if (c.power) g.power("p1", runes[c.domains[0]], c.power);
}
export function mode(g: RiftboundTestEngine, index: number) {
  g.playerOne.chooseTargets([], { modes: [index] });
  settle(g);
}
