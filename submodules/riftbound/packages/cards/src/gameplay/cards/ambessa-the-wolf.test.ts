import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, might, applyAction } from "../../../../engine/src/index.ts";
import type { PlayerFixture } from "../../../../engine/src/index.ts";
const ambessa = "ven-084-166",
  rune = "ogn-126-298",
  calm = "ogn-042-298",
  fury = "ogn-007-298",
  flurry = "ogn-133-298",
  small = "ogn-044-298",
  sanction = "ven-035-166";
function setup(p1: PlayerFixture = {}, p2: PlayerFixture = {}) {
  return new RiftboundTestEngine(
    {
      p1: {
        ...p1,
        hand: p1.hand ?? [flurry],
        board: [
          ...[rune, calm, fury].flatMap((cardId) => Array.from({ length: 8 }, () => ({ cardId }))),
          ...(p1.board ?? [{ cardId: ambessa }]),
        ],
      },
      p2,
    },
    ["ogn-278-298", "ogn-297-298"],
  );
}

function empower(g: RiftboundTestEngine) {
  g.playerOne.energy(3);
  g.playerOne.power(rune);
  g.playerOne.activate(g.id("p1", ambessa, "board"), 0);
  g.settle({ triggerOrder: "listed" });
}
function castFlurry(g: RiftboundTestEngine) {
  g.playerOne.energy(1);
  g.playerOne.play(g.id("p1", flurry, "hand"));
  g.settle({ triggerOrder: "listed" });
}
function move(g: RiftboundTestEngine) {
  g.playerOne.move([g.id("p1", ambessa, "board")], "battlefield:0");
}
function finish(g: RiftboundTestEngine) {
  for (let i = 0; i < 100; i++) {
    const s = g.state;
    if (s.prompt?.type === "damage") g.asPlayer(s.prompt.player).assignDamage(s.prompt.targets);
    else if (s.prompt?.type === "orderTriggers")
      g.asPlayer(s.prompt.player).orderTriggers(s.prompt.ids);
    else if (s.showdown || s.chain.length) g.pass();
    else return;
  }
  throw new Error("Unsettled");
}
describe("Ambessa, The Wolf", () => {
  it.each([false, true])(
    "takes damage at a battlefield only when unempowered, Empowered=%s",
    (active) => {
      const g = setup({ board: [{ cardId: ambessa, location: "battlefield:0" }] });
      if (active) empower(g);
      castFlurry(g);
      const c = g.card(g.id("p1", ambessa, "board"));
      expect(c.damage).toBe(active ? 0 : 1);
      expect(might(g.state, c)).toBe(active ? 7 : 4);
    },
  );
  it("remains immune during an uncontested showdown", () => {
    const g = setup();
    empower(g);
    move(g);
    expect(g.state.showdown?.combat).toBe(false);
    castFlurry(g);
    expect(g.card(g.id("p1", ambessa, "board")).damage).toBe(0);
  });
  it("takes spell damage and combat damage when attacking", () => {
    const g = setup({}, { board: [{ cardId: "ogn-088-298", location: "battlefield:0" }] });
    empower(g);
    move(g);
    castFlurry(g);
    const id = g.id("p1", ambessa, "board");
    expect(g.card(id).damage).toBe(1);
    while (g.state.prompt?.type !== "damage") g.pass();
    const action = { type: "assignDamage" as const, order: g.state.prompt.targets };
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), g.state.prompt.player, action).ok).toBe(
      true,
    );
    g.act(g.state.prompt.player, action);
    if (g.state.prompt?.type === "damage")
      g.asPlayer(g.state.prompt.player).assignDamage(g.state.prompt.targets);
    finish(g);
    expect(g.card(id).zone).toBe("trash");
  });
  it("remains protected at another battlefield during combat elsewhere", () => {
    const g = setup(
      { board: [{ cardId: ambessa, location: "battlefield:1" }, { cardId: small }] },
      { board: [{ cardId: small, location: "battlefield:0" }] },
    );
    empower(g);
    g.playerOne.move([g.id("p1", small, "board")], "battlefield:0");
    castFlurry(g);
    expect(g.card(g.id("p1", ambessa, "board")).damage).toBe(0);
  });
  it("can die to combat damage while defending", () => {
    const g = setup(
      { board: [{ cardId: ambessa, location: "battlefield:0" }] },
      { board: [{ cardId: "ogn-088-298" }] },
    );
    empower(g);
    const id = g.id("p1", ambessa, "board");
    g.playerOne.endTurn();
    g.playerTwo.move([g.id("p2", "ogn-088-298", "board")], "battlefield:0");
    finish(g);
    expect(g.card(id).zone).toBe("trash");
  });
  it("loses immunity immediately after Disempower", () => {
    const g = setup({
      hand: [sanction, flurry],
      board: [{ cardId: ambessa, location: "battlefield:0" }],
    });
    empower(g);
    g.playerOne.energy(3);
    g.playerOne.power(calm);
    g.playerOne.play(g.id("p1", sanction, "hand"), {
      modes: [1],
      targets: [[g.id("p1", ambessa, "board")]],
    });
    g.settle({ triggerOrder: "listed" });
    castFlurry(g);
    expect(g.card(g.id("p1", ambessa, "board")).damage).toBe(1);
  });
});
