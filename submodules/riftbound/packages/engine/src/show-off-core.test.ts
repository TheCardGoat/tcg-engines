import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction, suggestedActions } from "./index.ts";
const construct = "rad-011-167",
  apparatus = "rad-009-167",
  unit = "ogn-219-298",
  rune = "ogn-007-298";
function setup() {
  return new RiftboundTestEngine(
    {
      p1: {
        hand: [construct, construct, apparatus, unit],
        trash: [apparatus],
        board: [
          { cardId: "token:mech" },
          { cardId: apparatus },
          { cardId: unit },
          ...Array.from({ length: 8 }, () => ({ cardId: rune })),
        ],
      },
      p2: { hand: [apparatus], board: [{ cardId: apparatus }] },
    },
    ["ogn-278-298", "ogn-278-298"],
  );
}
describe("Incorrigible Construct Show Off", () => {
  it("enters exhausted when Show Off is declined", () => {
    const g = setup();
    g.energy("p1", 4);
    const id = g.id("p1", construct, "hand");
    g.act("p1", { type: "play", card: id });
    expect(g.state.cards[id].ready).toBe(false);
  });
  it("reveals a hand Mech without moving or paying for it, including another Construct", () => {
    const g = setup();
    g.energy("p1", 4);
    const [id, other] = g.ids("p1", construct, "hand");
    const action = { type: "play" as const, card: id, showOff: [[other]] };
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
    g.act("p1", action);
    expect(g.state.cards[id].ready).toBe(true);
    expect(g.state.cards[other].zone).toBe("hand");
    expect(g.state.events).toContainEqual(
      expect.objectContaining({ type: "revealed", card: other, cardId: construct }),
    );
    expect(g.state.players.p1.energy).toBe(0);
  });
  it.each(["token:mech", apparatus])(
    "picks friendly board %s without revealing or targeting it",
    (cardId) => {
      const g = setup();
      g.energy("p1", 4);
      const id = g.id("p1", construct, "hand"),
        chosen = g.id("p1", cardId, "board");
      g.act("p1", { type: "play", card: id, showOff: [[chosen]] });
      expect(g.state.cards[id].ready).toBe(true);
      expect(g.state.cards[chosen].zone).toBe("board");
      expect(g.state.events.some((e) => e.type === "revealed" && e.card === chosen)).toBe(false);
    },
  );
  it("rejects self, enemy objects, non-Mechs, and trash without revealing anything", () => {
    const g = setup();
    g.energy("p1", 4);
    const id = g.id("p1", construct, "hand");
    for (const showOff of [
      id,
      g.id("p2", apparatus, "board"),
      g.id("p2", apparatus, "hand"),
      g.id("p1", unit, "hand"),
      g.id("p1", apparatus, "trash"),
    ])
      expect(
        g.attempt("p1", { type: "play", card: id, showOff: showOff ? [[showOff]] : undefined }).ok,
      ).toBe(false);
    expect(g.state.events.some((e) => e.type === "revealed")).toBe(false);
    expect(
      g.attempt("p1", {
        type: "play",
        card: g.id("p1", unit, "hand"),
        showOff: [[g.id("p1", apparatus, "board")]],
      }).ok,
    ).toBe(false);
  });
  it("enumerates both declining and each valid Show Off selection", () => {
    const g = setup();
    g.energy("p1", 4);
    const id = g.id("p1", construct, "hand");
    const actions = [...suggestedActions(g.state, "p1")].filter(
      (a) => a.type === "play" && a.card === id,
    );
    expect(actions).toContainEqual(
      expect.objectContaining({
        type: "play",
        card: id,
        showOff: [[g.id("p1", "token:mech", "board")]],
      }),
    );
    expect(actions).toContainEqual(
      expect.objectContaining({
        type: "play",
        card: id,
        showOff: [[g.id("p1", apparatus, "hand")]],
      }),
    );
    expect(
      actions.some(
        (a) =>
          a.type === "play" &&
          (a.showOff === undefined || a.showOff.every((selection) => selection.length === 0)),
      ),
    ).toBe(true);
  });
});
