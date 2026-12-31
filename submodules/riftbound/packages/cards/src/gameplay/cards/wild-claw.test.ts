import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction } from "../../../../engine/src/index.ts";
const wild = "ven-089-166",
  small = "ogn-044-298",
  big = "ogn-088-298",
  gear = "ven-054-166",
  spell = "ogn-058-298",
  caitlyn = "ogn-068-298",
  body = "ogn-126-298",
  calm = "ogn-042-298";
function setup(top: string = small) {
  return new RiftboundTestEngine(
    {
      p1: {
        hand: [wild, "ogn-104-298"],
        deck: [top, spell, spell, spell, spell, big],
        board: [
          ...Array.from({ length: 14 }, () => ({ cardId: body })),
          ...Array.from({ length: 4 }, () => ({ cardId: calm })),
        ],
      },
    },
    ["ogn-278-298", "ogn-297-298"],
  );
}

function cast(g: RiftboundTestEngine) {
  g.playerOne.energy(7);
  g.playerOne.power(body);
  g.playerOne.play(g.id("p1", wild, "hand"));
  g.settle({ triggerOrder: "listed" });
  expect(g.state.prompt?.type).toBe("inspectDeck");
}
function select(g: RiftboundTestEngine, id: string) {
  g.playerOne.chooseCards([id]);
  g.settle({ triggerOrder: "listed" });
  expect(g.state.prompt?.type).toBe("finalizePlay");
}
describe("Wild Claw", () => {
  it.each([small, gear])("plays %s at reduced cost then optionally empowers it", (card) => {
    const g = setup(card),
      id = g.id("p1", card, "deck"),
      sixth = g.playerOne.state.deck[5];
    cast(g);
    select(g, id);
    const action = { type: "play" as const, card: id };
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
    g.act("p1", action);
    g.settle({ triggerOrder: "listed" });
    expect(g.card(id).zone).toBe("board");
    expect(g.card(id).empowered).toBeFalsy();
    expect(g.playerOne.state.energy).toBe(0);
    expect(g.playerOne.state.deck[0]).toBe(sixth);
    expect(g.playerOne.state.deck).toHaveLength(5);
    expect(g.state.prompt?.type).toBe("targets");
    g.playerOne.chooseTargets([], { payCost: true });
    g.settle({ triggerOrder: "listed" });
    expect(g.card(id).empowered).toBe(true);
  });
  it("does not empower a unit returned to hand in response", () => {
    const g = setup(),
      id = g.id("p1", small, "deck");
    cast(g);
    select(g, id);
    g.playerOne.play(id);
    g.settle({ triggerOrder: "listed" });
    g.playerOne.chooseTargets([], { payCost: true });
    g.playerOne.energy(1);
    g.playerOne.play(g.id("p1", "ogn-104-298", "hand"), { targets: [[id]] });
    g.settle({ triggerOrder: "listed" });
    expect(g.card(id).zone).toBe("hand");
    expect(g.card(id).empowered).toBeFalsy();
  });
  it("leaves an unplayable selection banished without an Empower follow-up", () => {
    const g = setup(caitlyn),
      id = g.id("p1", caitlyn, "deck"),
      sixth = g.playerOne.state.deck[5];
    cast(g);
    select(g, id);
    g.playerOne.cancelPlay();
    g.settle({ triggerOrder: "listed" });
    expect(g.card(id).zone).toBe("banished");
    expect(g.playerOne.state.deck[0]).toBe(sixth);
    expect(g.state.prompt).toBeUndefined();
    expect(g.state.chain).toHaveLength(0);
  });
  it("allows declining the separate Empower ability", () => {
    const g = setup(),
      id = g.id("p1", small, "deck");
    cast(g);
    select(g, id);
    g.playerOne.play(id);
    g.settle({ triggerOrder: "listed" });
    g.playerOne.chooseTargets([], { payCost: false });
    g.settle({ triggerOrder: "listed" });
    expect(g.card(id).empowered).toBeFalsy();
    expect(g.card(id).zone).toBe("board");
  });
  it("allows declining the banish/play and recycles all five", () => {
    const g = setup(),
      sixth = g.playerOne.state.deck[5];
    cast(g);
    g.playerOne.chooseCards([]);
    g.settle({ triggerOrder: "listed" });
    expect(g.playerOne.state.deck).toHaveLength(6);
    expect(g.playerOne.state.deck[0]).toBe(sixth);
    expect(g.state.prompt).toBeUndefined();
  });
  it("rejects a spell and a card below the top five", () => {
    const g = setup(),
      sixth = g.playerOne.state.deck[5];
    cast(g);
    for (const id of [g.id("p1", spell, "deck"), sixth])
      g.playerOne.expectFailure({ type: "chooseCards", cards: [id] });
  });
  it("requires the remaining Energy above the five-Energy discount", () => {
    const g = setup(big),
      id = g.id("p1", big, "deck");
    cast(g);
    select(g, id);
    g.playerOne.expectFailure({ type: "play", card: id });
    g.playerOne.energy(2);
    g.playerOne.play(id);
    g.settle({ triggerOrder: "listed" });
    expect(g.card(id).zone).toBe("board");
    expect(g.playerOne.state.energy).toBe(0);
  });
  it("does not discount the printed Power cost", () => {
    const g = setup(caitlyn),
      id = g.id("p1", caitlyn, "deck");
    cast(g);
    select(g, id);
    g.playerOne.expectFailure({ type: "play", card: id });
    g.playerOne.power(calm);
    g.playerOne.play(id);
    g.settle({ triggerOrder: "listed" });
    expect(g.card(id).zone).toBe("board");
    expect(g.playerOne.state.power.calm).toBe(0);
  });
});
