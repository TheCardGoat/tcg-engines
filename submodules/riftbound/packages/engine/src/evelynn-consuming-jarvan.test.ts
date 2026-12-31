import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction, suggestedActions } from "./index.ts";
const unit = "ogn-219-298",
  rune = "ogn-126-298",
  portal = "rad-087-167",
  draw = "ogn-083-298",
  retreat = "ogn-104-298";
const resources = () => Array.from({ length: 16 }, () => ({ cardId: rune }));

function fight(g: RiftboundTestEngine) {
  for (let i = 0; i < 80 && g.state.showdown; i++) {
    const p = g.state.prompt;
    if (p?.type === "damage") g.asPlayer(p.player).assignDamage(p.targets);
    else if (p) throw new Error(p.type);
    else g.pass();
    g.settle({ triggerOrder: "listed" });
  }
}
describe("Evelynn, Consuming", () => {
  it.each(["rad-090-167", "rad-090a-167"])(
    "Ambushes a friendly field as a Reaction: %s",
    (cardId) => {
      const g = new RiftboundTestEngine(
        {
          p1: { hand: ["ogn-058-298"], board: [...resources(), { cardId: unit }] },
          p2: {
            hand: [cardId],
            board: [...resources(), { cardId: unit, location: "battlefield:0" }],
          },
        },
        ["ogn-278-298", "ogn-278-298"],
      );
      g.playerOne.energy(2);
      g.playerOne.play(g.id("p1", "ogn-058-298", "hand"), {
        targets: [[g.id("p1", unit, "board")]],
      });
      if (g.state.priority !== "p2") g.pass();
      g.playerTwo.energy(5);
      g.playerTwo.power(rune, 1);
      const action = {
        type: "play" as const,
        card: g.id("p2", cardId, "hand"),
        location: "battlefield:0" as const,
      };
      g.playerTwo.expectFailure({ ...action, location: "p2:base" });
      expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p2", action).ok).toBe(true);
      g.act("p2", action);
      expect(g.card(action.card)).toMatchObject({
        zone: "board",
        location: "battlefield:0",
        ready: false,
      });
    },
  );
  it.each(["rad-090-167", "rad-090a-167"])(
    "readies and gains temporary Might for a Hidden card: %s",
    (cardId) => {
      const g = new RiftboundTestEngine(
        {
          p1: {
            hand: [draw],
            board: [
              ...resources(),
              { cardId, ready: false },
              { cardId: unit, location: "battlefield:0" },
            ],
          },
        },
        ["ogn-278-298", "ogn-278-298"],
      );
      const id = g.id("p1", cardId, "board"),
        hidden = g.id("p1", draw, "hand");
      g.playerOne.power(rune, 1);
      g.playerOne.hide(hidden, "battlefield:0");
      g.playerOne.endTurn();
      g.playerTwo.endTurn();
      g.settle({ triggerOrder: "listed" });
      // Exhaust through movement so the trigger must actually ready Evelynn.
      g.playerOne.move([id], "battlefield:1");
      g.settle({ triggerOrder: "listed" });
      fight(g);
      expect(g.card(id).ready).toBe(false);
      g.playerOne.play(hidden);
      g.settle({ triggerOrder: "listed" });
      expect(g.card(id).ready).toBe(true);
      expect(g.might(id)).toBe(6);
      g.playerOne.endTurn();
      g.settle({ triggerOrder: "listed" });
      expect(g.might(id)).toBe(5);
    },
  );
  it("does not trigger for a card played from hand", () => {
    const g = new RiftboundTestEngine({
      p1: { hand: [unit], board: [...resources(), { cardId: "rad-090-167", ready: false }] },
    });
    const id = g.id("p1", "rad-090-167", "board");
    g.playerOne.energy(4);
    g.playerOne.play(g.id("p1", unit, "hand"));
    g.settle({ triggerOrder: "listed" });
    expect(g.card(id).ready).toBe(false);
    expect(g.might(id)).toBe(5);
  });
});
describe("Jarvan IV, Martial Paragon", () => {
  it.each(["rad-091-167", "rad-091a-167"])(
    "grants Action to Deploy gear during a showdown: %s",
    (cardId) => {
      const g = new RiftboundTestEngine(
        {
          p1: {
            hand: [portal, "sfd-095-221", "ogn-058-298"],
            board: [...resources(), { cardId: unit }, { cardId }],
          },
        },
        ["ogn-278-298", "ogn-278-298"],
      );
      g.playerOne.energy(4);
      g.playerOne.move([g.id("p1", unit, "board")], "battlefield:0");
      g.settle({ triggerOrder: "listed" });
      if (g.state.priority !== "p1") g.pass();
      const action = {
        type: "play" as const,
        card: g.id("p1", portal, "hand"),
        location: "battlefield:0" as const,
      };
      g.playerOne.expectFailure({ type: "play", card: g.id("p1", "sfd-095-221", "hand") });
      g.playerOne.play(g.id("p1", "ogn-058-298", "hand"), {
        targets: [[g.id("p1", unit, "board")]],
      });
      if (g.state.priority !== "p1") g.pass();
      g.playerOne.expectFailure(action);
      g.settle({ triggerOrder: "listed" });
      if (g.state.priority !== "p1") g.pass();
      expect([...suggestedActions(g.state, "p1")]).toContainEqual(expect.objectContaining(action));
      expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
      g.act("p1", action);
      g.settle({ triggerOrder: "listed" });
      g.playerOne.chooseTargets([], { payCost: false });
      g.settle({ triggerOrder: "listed" });
      expect(g.card(action.card).zone).toBe("board");
    },
  );
  it("loses the grant immediately when Jarvan leaves", () => {
    const g = new RiftboundTestEngine({
      p1: {
        hand: [portal, retreat],
        board: [...resources(), { cardId: unit }, { cardId: "rad-091-167" }],
      },
    });
    const id = g.id("p1", "rad-091-167", "board");
    g.playerOne.energy(4);
    g.playerOne.move([g.id("p1", unit, "board")], "battlefield:0");
    g.settle({ triggerOrder: "listed" });
    if (g.state.priority !== "p1") g.pass();
    g.playerOne.play(g.id("p1", retreat, "hand"), { targets: [[id]] });
    g.settle({ triggerOrder: "listed" });
    if (g.state.priority !== "p1") g.pass();
    g.playerOne.expectFailure({
      type: "play",
      card: g.id("p1", portal, "hand"),
      location: "battlefield:0",
    });
  });
  it.each(["local", "distant", "enemy", "nonDeploy"] as const)(
    "requires friendly Deploy gear here on conquest: %s",
    (kind) => {
      const g = new RiftboundTestEngine(
        {
          p1: {
            runeDeck: [rune],
            board: [
              { cardId: "rad-091-167" },
              ...(kind !== "enemy"
                ? [
                    {
                      cardId: kind === "nonDeploy" ? "sfd-095-221" : portal,
                      location:
                        kind === "distant"
                          ? ("battlefield:1" as const)
                          : ("battlefield:0" as const),
                    },
                  ]
                : []),
            ],
          },
          p2: { board: kind === "enemy" ? [{ cardId: portal, location: "battlefield:0" }] : [] },
        },
        ["ogn-278-298", "ogn-278-298"],
      );
      g.playerOne.move([g.id("p1", "rad-091-167", "board")], "battlefield:0");
      g.settle({ triggerOrder: "listed" });
      fight(g);
      g.settle({ triggerOrder: "listed" });
      const ids = g.ids("p1", rune, "board");
      expect(ids).toHaveLength(kind === "local" ? 1 : 0);
      if (ids[0]) expect(g.card(ids[0]).ready).toBe(false);
    },
  );
});
