import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, applyAction } from "../../../../engine/src/index.ts";
const feline = "ven-132-166",
  spell = "ogn-095-298",
  unit = "ogn-219-298",
  rune = "ogn-214-298";
function setup() {
  return new RiftboundTestEngine(
    {
      p1: {
        hand: [feline, spell],
        board: [
          { cardId: unit, location: "battlefield:0" },
          ...Array.from({ length: 10 }, () => ({ cardId: rune })),
        ],
      },
      p2: {
        hand: [spell],
        board: [{ cardId: unit }, ...Array.from({ length: 4 }, () => ({ cardId: rune }))],
      },
    },
    ["ogn-278-298", "ogn-278-298"],
  );
}

function play(g: RiftboundTestEngine, location = "battlefield:0") {
  const c = getGameplayCard(feline).cost;
  g.playerOne.energy(c.energy);
  g.playerOne.power(rune, c.power);
  g.playerOne.play(g.id("p1", feline, "hand"), {
    location: location === "battlefield:0" ? "battlefield:0" : "p1:base",
  });
  g.settle({ showdown: true });
}
function name(g: RiftboundTestEngine) {
  const p = g.state.prompt;
  if (p?.type !== "choice") throw new Error("Missing naming prompt");
  const option = p.options.findIndex((o) => o.label === getGameplayCard(spell).name);
  g.playerOne.chooseOption(option);
  g.settle({ showdown: true });
}
function enemyPlay(g: RiftboundTestEngine) {
  return {
    type: "play" as const,
    card: g.id("p2", spell, "hand"),
    targets: [[g.id("p2", unit, "board")]],
  };
}
describe("Fallen Feline", () => {
  it("names only published spells and blocks the opponent after resolution", () => {
    const g = setup();
    play(g);
    const p = g.state.prompt;
    if (p?.type !== "choice") throw new Error("Missing prompt");
    expect(p.options.some((o) => o.label === getGameplayCard(unit).name)).toBe(false);
    expect(new Set(p.options.map((o) => o.label)).size).toBe(p.options.length);
    g.playerOne.expectFailure({ type: "chooseOption", option: -1 });
    name(g);
    g.playerOne.endTurn();
    g.playerTwo.energy(1);
    expect(g.attempt("p2", enemyPlay(g))).toMatchObject({
      ok: false,
      error: "This spell name is forbidden",
    });
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p2", enemyPlay(g)).ok).toBe(false);
  });
  it("allows responding before the play trigger names a spell", () => {
    const g = setup();
    const c = getGameplayCard(feline).cost;
    g.playerOne.energy(c.energy);
    g.playerOne.power(rune, c.power);
    g.playerOne.play(g.id("p1", feline, "hand"), { location: "battlefield:0" });
    expect(g.state.prompt).toBeUndefined();
    g.pass();
    g.playerTwo.energy(1);
    g.act("p2", enemyPlay(g));
    g.settle({ showdown: true });
    expect(g.ids("p2", spell, "trash")).toHaveLength(1);
    name(g);
  });
  it("does not restrict the controller's own spells", () => {
    const g = setup();
    play(g);
    name(g);
    g.playerOne.energy(1);
    g.playerOne.play(g.id("p1", spell, "hand"), { targets: [[g.id("p1", unit, "board")]] });
    g.settle({ showdown: true });
    expect(g.ids("p1", spell, "trash")).toHaveLength(1);
  });
  it("remembers the name in base and enables the restriction when moving to a battlefield", () => {
    const g = setup();
    play(g, "p1:base");
    name(g);
    g.playerOne.endTurn();
    g.playerTwo.energy(1);
    expect(g.attempt("p2", enemyPlay(g)).ok).toBe(true);
    g.playerTwo.endTurn();
    const id = g.id("p1", feline, "board");
    g.playerOne.move([id], "battlefield:0");
    g.settle({ showdown: true });
    g.playerOne.endTurn();
    g.playerTwo.energy(1);
    g.playerTwo.expectFailure(enemyPlay(g));
  });
});
