import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction, suggestedActions } from "./index.ts";
import type { PlayerFixture } from "./index.ts";
const daisy = "unl-196-219",
  curtain = "unl-182-219",
  unit = "ogn-088-298",
  bird = "ogn-216-298",
  cat = "ogn-135-298",
  dog = "sfd-067-221",
  poro = "ogn-013-298",
  retreat = "ogn-104-298";
const runes = { calm: "ogn-042-298", order: "ogn-214-298", mind: "ogn-089-298" };
function setup(p1: PlayerFixture = {}, p2: PlayerFixture = {}) {
  const resources = () =>
    Object.values(runes).flatMap((cardId) => Array.from({ length: 14 }, () => ({ cardId })));
  return new RiftboundTestEngine(
    {
      p1: { ...p1, board: [...resources(), ...(p1.board ?? [])] },
      p2: { ...p2, board: [...resources(), ...(p2.board ?? [])] },
    },
    ["ogn-278-298", "ogn-297-298"],
  );
}

function castDaisy(game: RiftboundTestEngine, energy: number) {
  game.playerOne.energy(energy);
  game.playerOne.power(runes.calm, 2);
  const id = game.id("p1", daisy, "hand");
  game.playerOne.play(id);
  game.settle({ triggerOrder: "listed" });
  return id;
}
describe("Daisy!", () => {
  it.each([0, 1, 2, 3, 4])("discounts once per represented tag (%i)", (count) => {
    const game = setup({
      hand: [daisy],
      board: [bird, cat, dog, poro].slice(0, count).map((cardId) => ({ cardId })),
    });
    const id = castDaisy(game, 9 - count);
    expect(game.card(id)).toMatchObject({ zone: "board", ready: true });
    expect(game.playerOne.state.energy).toBe(0);
  });
  it("does not count duplicate tags or opposing units", () => {
    const game = setup(
      { hand: [daisy], board: [{ cardId: bird }, { cardId: bird }] },
      { board: [{ cardId: cat }, { cardId: dog }, { cardId: poro }] },
    );
    castDaisy(game, 8);
    expect(game.playerOne.state.energy).toBe(0);
  });
  it("counts Ivern's gained tag", () => {
    const game = setup({
      hand: [daisy, "unl-177-219"],
      board: [{ cardId: cat }, { cardId: dog }, { cardId: poro }],
    });
    game.playerOne.energy(6);
    game.playerOne.play(game.id("p1", "unl-177-219", "hand"), { chosenTag: "Bird" });
    castDaisy(game, 5);
    expect(game.playerOne.state.energy).toBe(0);
  });
  it("still requires both Power and sufficient discounted Energy", () => {
    const game = setup({
        hand: [daisy],
        board: [bird, cat, dog, poro].map((cardId) => ({ cardId })),
      }),
      id = game.id("p1", daisy, "hand");
    game.playerOne.energy(4);
    game.playerOne.power(runes.calm, 2);
    game.playerOne.expectFailure({ type: "play", card: id });
    game.playerOne.energy(1);
    game.playerOne.play(id);
    expect(game.playerOne.state.power.calm).toBe(0);
  });
  it("stuns an enemy here when attacking with all four tags", () => {
    const game = setup(
        { hand: [daisy], board: [bird, cat, dog, poro].map((cardId) => ({ cardId })) },
        {
          board: [
            { cardId: unit, location: "battlefield:0" },
            { cardId: unit, location: "battlefield:1" },
          ],
        },
      ),
      id = castDaisy(game, 5);
    const enemies = Object.values(game.state.cards).filter(
      (c) => c.controller === "p2" && c.cardId === unit,
    );
    game.playerOne.move([id], "battlefield:0");
    expect(game.state.prompt?.type).toBe("targets");
    game.playerOne.expectFailure({ type: "chooseTargets", targets: [[enemies[1].id]] });
    game.playerOne.chooseTargets([[enemies[0].id]]);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(enemies[0].id).stunned).toBe(true);
    expect(game.card(enemies[1].id).stunned).toBe(false);
  });
  it("does not trigger while missing a tag", () => {
    const game = setup(
        { hand: [daisy], board: [bird, cat, dog].map((cardId) => ({ cardId })) },
        { board: [{ cardId: unit, location: "battlefield:0" }] },
      ),
      id = castDaisy(game, 6);
    game.playerOne.move([id], "battlefield:0");
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.chain).toHaveLength(0);
  });
  it("does not recheck its attack condition after the trigger is finalized", () => {
    const game = setup(
        { hand: [daisy, retreat], board: [bird, cat, dog, poro].map((cardId) => ({ cardId })) },
        { board: [{ cardId: unit, location: "battlefield:0" }] },
      ),
      id = castDaisy(game, 5),
      target = game.id("p2", unit, "board");
    game.playerOne.move([id], "battlefield:0");
    game.playerOne.chooseTargets([[target]]);
    if (game.state.priority !== "p1") game.pass();
    game.playerOne.energy(1);
    game.playerOne.play(game.id("p1", retreat, "hand"), {
      targets: [[game.id("p1", poro, "board")]],
    });
    game.settle({ triggerOrder: "listed" });
    expect(game.card(target).stunned).toBe(true);
  });
});
describe("Curtain Call", () => {
  function fixture() {
    return setup(
      { hand: [curtain] },
      { board: [{ cardId: unit, location: "battlefield:0" }, { cardId: unit }] },
    );
  }
  it.each(Array.from({ length: 8 }, (_, mask) => mask))(
    "pays each independently selected Repeat cost (mask %i)",
    (mask) => {
      const game = fixture(),
        repeat = [0, 1, 2].filter((i) => mask & (1 << i)),
        modes = [0, ...repeat.map((i) => i + 1)];
      const cards = Object.values(game.state.cards).filter(
          (c) => c.controller === "p2" && c.cardId === unit,
        ),
        field = cards[0].id,
        base = cards[1].id;
      const energy = 4 + Number(repeat.includes(0)) + Number(repeat.includes(2)),
        power = Number(repeat.includes(1)) + Number(repeat.includes(2));
      game.playerOne.energy(energy);
      if (power) game.playerOne.power(runes.mind, power);
      const hand = game.playerOne.state.hand.length;
      game.playerOne.play(game.id("p1", curtain, "hand"), {
        repeat,
        modes,
        targets: repeat.map((i) => [i === 1 ? base : field]),
      });
      expect(game.state.chain).toHaveLength(1);
      expect(game.playerOne.state.energy).toBe(0);
      expect(game.playerOne.state.power.mind ?? 0).toBe(0);
      game.settle({ triggerOrder: "listed" });
      expect(game.playerOne.state.hand.length).toBe(hand);
      expect(game.card(field).damage).toBe(repeat.includes(0) ? 2 : 0);
      expect(game.card(base).damage).toBe(repeat.includes(1) ? 3 : 0);
      expect(game.might(field)).toBe(repeat.includes(2) ? 4 : 8);
    },
  );
  it("rejects repeated modes without paying resources", () => {
    const game = fixture(),
      id = game.id("p1", curtain, "hand");
    game.playerOne.energy(5);
    game.playerOne.expectFailure({ type: "play", card: id, repeat: [0], modes: [0, 0] });
    expect(game.playerOne.state.energy).toBe(5);
    expect(game.card(id).zone).toBe("hand");
  });
  it("rejects targets in the wrong location", () => {
    const game = fixture(),
      id = game.id("p1", curtain, "hand"),
      target = game.id("p2", unit, "board");
    game.playerOne.energy(4);
    game.playerOne.expectFailure({ type: "play", card: id, modes: [2], targets: [[target]] });
  });
  it("allows a different copy to use the same mode in the same turn", () => {
    const game = setup({ hand: [curtain, curtain] });
    for (let i = 0; i < 2; i++) {
      game.playerOne.energy(4);
      game.playerOne.play(game.id("p1", curtain, "hand"), { modes: [0] });
      game.settle({ triggerOrder: "listed" });
    }
    expect(game.playerOne.state.played).toBe(2);
  });
  it("suggests every ordering of all four distinct modes", () => {
    const game = fixture();
    game.playerOne.energy(6);
    game.playerOne.power(runes.mind, 2);
    const actions = [...suggestedActions(game.state, "p1")]
      .filter((action) => action.type === "play")
      .filter((action) => action.card === game.id("p1", curtain, "hand"));
    expect(actions.length).toBeGreaterThan(0);
    expect(actions.every((action) => new Set(action.modes).size === action.modes?.length)).toBe(
      true,
    );
    expect(
      new Set(
        actions
          .filter((action) => action.repeat?.length === 3)
          .map((action) => action.modes?.join(",")),
      ).size,
    ).toBe(24);
  });
  it("preserves distinct-mode finalization through JSON", () => {
    const game = fixture();
    game.playerOne.energy(4);
    expect(
      applyAction(JSON.parse(JSON.stringify(game.state)), "p1", {
        type: "play",
        card: game.id("p1", curtain, "hand"),
        modes: [0],
      }).ok,
    ).toBe(true);
  });
});
