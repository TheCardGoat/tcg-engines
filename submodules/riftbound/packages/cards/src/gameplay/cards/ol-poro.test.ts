import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction } from "../../../../engine/src/index.ts";
const poro = "ven-029-166",
  help = "sfd-111-221",
  rune = "ogn-126-298";
function setup() {
  return new RiftboundTestEngine(
    {
      p1: {
        hand: [poro, help],
        board: [
          { cardId: "ogn-219-298", location: "battlefield:0" },
          ...Array.from({ length: 4 }, () => ({ cardId: rune })),
        ],
      },
      p2: { board: [{ cardId: "ogn-219-298" }] },
    },
    ["ogn-278-298", "ogn-278-298"],
  );
}

function castHelp(g: RiftboundTestEngine) {
  g.playerOne.energy(2);
  g.playerOne.power(rune);
  g.playerOne.play(g.id("p1", help, "hand"));
  g.settle();
  g.playerOne.chooseCards([g.id("p1", poro, "hand")]);
  g.settle();
}
describe("Ol' Poro", () => {
  it.each([1, 2, 3])(
    "cannot be played on personal turn %i, regardless of the match turn",
    (turn) => {
      const g = setup();
      for (let i = 1; i < turn; i++) {
        g.playerOne.endTurn();
        g.playerTwo.endTurn();
      }
      g.playerOne.energy(2);
      const id = g.id("p1", poro, "hand"),
        before = g.state;
      g.playerOne.expectFailure({ type: "play", card: id });
      expect(g.state).toEqual(before);
      expect(g.playerOne.hasSuggestedAction((a) => a.type === "play" && a.card === id)).toBe(false);
    },
  );
  it("becomes playable on the fourth personal turn", () => {
    const g = setup();
    for (let i = 0; i < 3; i++) {
      g.playerOne.endTurn();
      g.playerTwo.endTurn();
    }
    g.playerOne.energy(2);
    const id = g.id("p1", poro, "hand"),
      action = { type: "play" as const, card: id };
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
    g.act("p1", action);
    expect(g.card(id)).toMatchObject({ zone: "board", ready: false });
  });
  it("does not let an effect bypass the restriction on an early own turn", () => {
    const g = setup();
    castHelp(g);
    const id = g.id("p1", poro);
    g.playerOne.expectFailure({ type: "play", card: id, location: "battlefield:0" });
    expect(g.playerOne.hasSuggestedAction((action) => action.type === "play")).toBe(false);
    g.playerOne.cancelPlay();
    expect(g.card(id).zone).toBe("hand");
  });
  it("can be played by an effect in a showdown during an opponent's turn", () => {
    const g = setup();
    g.playerOne.endTurn();
    g.playerTwo.move([g.id("p2", "ogn-219-298", "board")], "battlefield:0");
    g.pass();
    castHelp(g);
    expect(g.state.prompt?.type).toBe("finalizePlay");
    const id = g.id("p1", poro);
    g.playerOne.play(id, { location: "battlefield:0" });
    expect(g.card(id)).toMatchObject({
      zone: "board",
      ready: false,
      location: "battlefield:0",
    });
  });
});
