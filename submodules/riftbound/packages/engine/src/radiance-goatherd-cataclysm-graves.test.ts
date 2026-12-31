import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction } from "./index.ts";
const goat = "rad-083-167",
  cat = "rad-084-167",
  graves = "rad-085-167",
  unit = "ogn-219-298",
  big = "rad-067-167",
  rune = "ogn-126-298";
const resources = () => Array.from({ length: 16 }, () => ({ cardId: rune }));

function combat(g: RiftboundTestEngine) {
  for (let i = 0; i < 2 && !g.state.prompt && g.state.showdown; i++) g.pass();
  for (let i = 0; i < 4; i++) {
    const p = g.state.prompt;
    if (p?.type === "damage") g.asPlayer(p.player).assignDamage(p.targets);
    else break;
  }
  g.settle();
}
describe("Stalwart Goatherd", () => {
  it.each([false, true])("optionally destroys gear costing at most four: %s", (accept) => {
    const g = new RiftboundTestEngine(
      {
        p1: { hand: [goat], board: resources() },
        p2: {
          board: [
            { cardId: "rad-044-167", location: "battlefield:0" },
            { cardId: "rad-062-167", location: "battlefield:1" },
          ],
        },
      },
      ["ogn-278-298", "ogn-278-298"],
    );
    const target = g.id("p2", "rad-044-167", "board");
    g.playerOne.energy(4);
    g.playerOne.play(g.id("p1", goat, "hand"));
    g.settle();
    g.playerOne.expectFailure({
      type: "chooseTargets",
      targets: [[g.id("p2", "rad-062-167", "board")]],
    });
    g.playerOne.chooseTargets(accept ? [[target]] : [], { payCost: accept });
    g.settle();
    expect(g.card(target).zone).toBe(accept ? "trash" : "board");
  });
});
describe("Cataclysm", () => {
  it("moves its ally, bans opposing spells after resolution, and expires at turn end", () => {
    const g = new RiftboundTestEngine(
      {
        p1: { hand: [cat, "rad-034-167"], board: [...resources(), { cardId: unit }] },
        p2: {
          hand: ["rad-034-167"],
          board: [...resources(), { cardId: "ogn-049-298", location: "battlefield:0" }],
        },
      },
      ["ogn-278-298", "ogn-278-298"],
    );
    const ally = g.id("p1", unit, "board"),
      enemy = g.id("p2", "ogn-049-298", "board");
    g.playerOne.energy(4);
    g.playerOne.power(rune, 1);
    const action = {
      type: "play" as const,
      card: g.id("p1", cat, "hand"),
      targets: [[ally]],
      destinations: ["battlefield:0" as const],
    };
    g.playerOne.expectFailure({ ...action, destinations: ["battlefield:1"] });
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
    g.act("p1", action);
    g.settle();
    expect(g.card(ally).location).toBe("battlefield:0");
    if (g.state.priority !== "p2") g.pass();
    g.playerTwo.energy(1);
    g.playerTwo.expectFailure({
      type: "play",
      card: g.id("p2", "rad-034-167", "hand"),
      targets: [[enemy]],
    });
    if (g.state.priority !== "p1") g.pass();
    combat(g);
    g.playerOne.endTurn();
    g.settle();
    g.playerTwo.energy(1);
    expect(
      g.attempt("p2", { type: "play", card: g.id("p2", "rad-034-167", "hand"), targets: [[enemy]] })
        .ok,
    ).toBe(true);
  });
});
describe("Graves, Blasting Through", () => {
  it("uses current Might to damage all local enemies and contributes no combat damage", () => {
    const g = new RiftboundTestEngine(
      {
        p1: { hand: ["rad-032-167"], board: [...resources(), { cardId: graves }] },
        p2: {
          board: [
            { cardId: big, location: "battlefield:0" },
            { cardId: unit, location: "battlefield:0" },
            { cardId: unit, location: "battlefield:1" },
          ],
        },
      },
      ["ogn-278-298", "ogn-278-298"],
    );
    const id = g.id("p1", graves, "board"),
      target = g.id("p2", big, "board");
    g.playerOne.move([id], "battlefield:0");
    if (g.state.priority !== "p1") g.pass();
    g.energy("p1", 2);
    g.act("p1", { type: "play", card: g.id("p1", "rad-032-167", "hand"), targets: [[id], []] });
    g.settle({ triggerOrder: "listed" });
    expect(g.state.cards[target].damage).toBe(6);
    expect(g.might(id)).toBe(6);
    const distant = g.ids("p2", unit, "board");
    expect(distant).toHaveLength(1);
    expect(g.card(distant[0]).damage).toBe(0);
    combat(g);
    expect(g.card(target).zone).toBe("board");
    expect(g.card(id).zone).toBe("trash");
  });
  it("also triggers when defending", () => {
    const g = new RiftboundTestEngine(
        {
          p1: { board: [{ cardId: big }] },
          p2: { board: [{ cardId: graves, location: "battlefield:0" }] },
        },
        ["ogn-278-298", "ogn-278-298"],
      ),
      target = g.id("p1", big, "board");
    g.playerOne.move([target], "battlefield:0");
    g.settle();
    expect(g.card(target).damage).toBe(4);
  });
});
