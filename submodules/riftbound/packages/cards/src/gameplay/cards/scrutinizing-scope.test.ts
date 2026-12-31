import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction, projectGame } from "../../../../engine/src/index.ts";
const scope = "rad-064-167",
  unit = "ogn-219-298",
  gear = "ogn-090-298",
  spell = "rad-047-167",
  rune = "ogn-089-298";
function setup(top = unit) {
  return new RiftboundTestEngine({
    p1: { deck: [top, unit, gear], board: [{ cardId: scope }, { cardId: rune }] },
  });
}

function activate(g: RiftboundTestEngine) {
  g.playerOne.energy(1);
  g.playerOne.activate(g.id("p1", scope, "board"), 0, { targets: [["p2"]] });
  g.settle();
}
describe("Scrutinizing Scope", () => {
  it.each([
    [unit, 0],
    [gear, 1],
    [spell, 2],
  ] as const)("reveals and recycles %s when guessed correctly", (top, option) => {
    const g = setup(top),
      id = g.playerOne.state.deck[0];
    activate(g);
    expect(g.card(g.id("p1", scope, "board")).ready).toBe(false);
    expect(g.state.prompt).toMatchObject({ type: "choice", player: "p2" });
    expect(g.state.events.filter((e) => e.type === "revealed")).toHaveLength(0);
    g.playerOne.expectFailure({ type: "chooseOption", option });
    const action = { type: "chooseOption" as const, option };
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p2", action).ok).toBe(true);
    g.act("p2", action);
    g.settle();
    expect(g.playerOne.state.hand).toHaveLength(0);
    expect(g.playerOne.state.deck).toHaveLength(3);
    expect(g.state.events.some((e) => e.type === "revealed" && e.card === id)).toBe(true);
    expect(g.state.events.filter((e) => e.type === "recycled")).toHaveLength(1);
  });
  it("draws exactly the revealed card when the guess is wrong", () => {
    const g = setup(),
      id = g.playerOne.state.deck[0];
    activate(g);
    g.playerTwo.chooseOption(2);
    g.settle();
    expect(g.playerOne.state.hand).toEqual([id]);
    expect(g.state.events.filter((e) => e.type === "draw")).toHaveLength(1);
    expect(g.state.events.filter((e) => e.type === "recycled")).toHaveLength(0);
    expect(
      projectGame(g.state, "p2").events.some((e) => e.type === "revealed" && e.card === id),
    ).toBe(true);
  });
  it("requires an enemy player and the Energy and exhaustion costs", () => {
    const g = setup(),
      id = g.id("p1", scope, "board");
    g.playerOne.expectFailure({ type: "activate", card: id, ability: 0, targets: [["p2"]] });
    g.playerOne.energy(1);
    g.playerOne.expectFailure({ type: "activate", card: id, ability: 0, targets: [["p1"]] });
    g.playerOne.activate(id, 0, { targets: [["p2"]] });
    g.settle();
    g.playerTwo.chooseOption(0);
    g.settle();
    g.playerOne.expectFailure({ type: "activate", card: id, ability: 0, targets: [["p2"]] });
  });
  it("handles an empty deck after the opponent guesses", () => {
    const g = new RiftboundTestEngine({
      p1: { deck: [], board: [{ cardId: scope }, { cardId: rune }] },
    });
    activate(g);
    g.playerTwo.chooseOption(0);
    g.settle();
    expect(g.playerOne.state.hand).toHaveLength(0);
    expect(g.state.prompt).toBeUndefined();
  });
});

// Core 133.4–133.7, 135.2.d and 760. The reminder lists examples of types.
it("lets the opponent guess any card type before seeing the card", () => {
  for (const guess of ["rune", "battlefield", "legend"]) {
    const g = setup();
    const id = g.playerOne.state.deck[0];
    activate(g);
    const prompt = g.state.prompt;
    if (prompt?.type !== "choice") throw Error("Missing type choice");
    const labels = prompt.options.map((option) => option.label);
    expect([...labels].sort()).toEqual(["battlefield", "gear", "legend", "rune", "spell", "unit"]);
    expect(g.state.events.some((e) => e.type === "revealed")).toBe(false);
    g.playerTwo.chooseOption(labels.indexOf(guess));
    expect(projectGame(g.state, "p1").moveLog.at(-1)?.public.text).toBe(`Chose ${guess}`);
    g.settle();
    expect(g.playerOne.state.hand).toEqual([id]);
  }
});

it("recycles Patched Porobot when either of its printed types is guessed", () => {
  for (const guess of ["unit", "gear"]) {
    const g = setup("ven-058-166");
    const id = g.playerOne.state.deck[0];
    activate(g);
    const prompt = g.state.prompt;
    if (prompt?.type !== "choice") throw Error("Missing type choice");
    g.playerTwo.chooseOption(prompt.options.findIndex((option) => option.label === guess));
    g.settle();
    expect(g.playerOne.state.deck.at(-1)).toBe(id);
    expect(g.playerOne.state.hand).toHaveLength(0);
    expect(g.state.events.filter((e) => e.type === "recycled")).toHaveLength(1);
  }
});
