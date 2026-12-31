import { expect } from "vitest";
import { RiftboundTestEngine, applyAction } from "../../../../engine/src/index.ts";
export const animus = "rad-005-167",
  scout = "rad-008-167",
  apparatus = "rad-009-167";
export const unit = "ogn-219-298",
  gear = "ogn-090-298",
  sands = "rad-013-167",
  fury = "ogn-007-298";
export function setup(owner: "p1" | "p2" = "p1") {
  return new RiftboundTestEngine(
    {
      p1: {
        hand: [animus, scout, apparatus, sands],
        board: [
          ...Array.from({ length: 20 }, () => ({ cardId: fury })),
          ...(owner === "p1"
            ? [{ cardId: unit, location: "battlefield:0" as const }, { cardId: gear }]
            : []),
        ],
      },
      p2: {
        board:
          owner === "p2" ? [{ cardId: unit, location: "battlefield:0" }, { cardId: gear }] : [],
      },
    },
    ["ogn-278-298", "ogn-278-298"],
  );
}
export function settle(g: RiftboundTestEngine) {
  g.settle({ maxActions: 60 });
}
export function playAnimus(g: RiftboundTestEngine) {
  g.energy("p1", 2);
  const action = { type: "play" as const, card: g.id("p1", animus, "hand") };
  expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
  g.act("p1", action);
  settle(g);
  return g.state.cards[action.card];
}
export function kill(g: RiftboundTestEngine, owner: "p1" | "p2", kind: "unit" | "gear") {
  g.energy("p1", 3);
  g.power("p1", fury);
  g.playerOne.play(g.id("p1", sands, "hand"), {
    modes: [kind === "unit" ? 0 : 1],
    targets: [[g.id(owner, kind === "unit" ? unit : gear, "board")]],
  });
  settle(g);
}
