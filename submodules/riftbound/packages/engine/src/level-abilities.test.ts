import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction, keyword, might, suggestedActions } from "./index.ts";
import type { PlayerFixture } from "./index.ts";
const yi = "unl-059-219",
  concentrate = "unl-091-219",
  master = "unl-191-219",
  fruit = "unl-049-219",
  fish = "unl-108-219",
  diplomat = "unl-092-219",
  crowd = "unl-102-219",
  keeper = "unl-203-219",
  nilah = "unl-115-219",
  body = "ogn-126-298",
  calm = "ogn-042-298",
  order = "ogn-214-298",
  unit = "ogn-219-298",
  discipline = "ogn-058-298",
  kill = "ogn-229-298",
  flash = "ogs-011-024",
  svell = "sfd-059-221";
function setup(p1: PlayerFixture = {}, p2: PlayerFixture = {}, energy = 18) {
  const game = new RiftboundTestEngine(
    {
      p1: {
        ...p1,
        board: [
          ...Array.from({ length: 18 }, () => ({ cardId: body })),
          ...Array.from({ length: 3 }, () => ({ cardId: calm })),
          ...Array.from({ length: 3 }, () => ({ cardId: order })),
          ...(p1.board ?? []),
        ],
      },
      p2,
    },
    ["ogn-278-298", "ogn-297-298"],
  );
  game.playerOne.energy(energy);
  game.playerOne.power(calm, 3);
  game.playerOne.power(order, 3);
  return game;
}

function play(game: RiftboundTestEngine, cardId: string) {
  game.playerOne.play(game.id("p1", cardId, "hand"));
  game.settle({ triggerOrder: "listed" });
}
function spend(game: RiftboundTestEngine, cardId = crowd) {
  game.playerOne.activate(game.id("p1", cardId), 0);
  game.settle({ triggerOrder: "listed" });
}
describe("replacing Level discounts", () => {
  for (const [xp, energy, power] of [
    [0, 12, 3],
    [2, 12, 3],
    [3, 10, 2],
    [5, 10, 2],
    [6, 8, 1],
    [10, 8, 1],
    [11, 6, 0],
    [16, 6, 0],
  ])
    it(`Master Yi costs ${energy} Energy and ${power} Calm at ${xp} XP`, () => {
      const game = setup({ xp, hand: [yi] });
      const before = game.playerOne.state;
      play(game, yi);
      expect(game.playerOne.state.energy).toBe(before.energy - energy);
      expect(game.playerOne.state.power.calm).toBe((before.power.calm ?? 0) - power);
      expect(game.playerOne.state.xp).toBe(xp);
    });
  for (const [xp, cost] of [
    [5, 5],
    [6, 3],
    [10, 3],
    [11, 1],
  ])
    it(`Concentrate uses its highest qualifying tier at ${xp} XP`, () => {
      const game = setup({ xp, hand: [concentrate] });
      const before = game.playerOne.state;
      play(game, concentrate);
      expect(game.playerOne.state.energy).toBe(before.energy - cost);
      expect(game.playerOne.state.hand).toHaveLength(2);
      expect(game.playerOne.state.deck).toHaveLength(before.deck.length - 2);
    });
  it("does not stack replacing discount tiers to make Yi free", () => {
    const game = setup({ xp: 11, hand: [yi] }, {}, 5);
    const before = game.state;
    game.playerOne.expectFailure({ type: "play", card: game.id("p1", yi) });
    expect(game.state).toEqual(before);
  });
  it("a previous XP payment changes the discount for the next play", () => {
    const game = setup({ xp: 11, legend: keeper, hand: [yi] });
    spend(game, keeper);
    expect(game.playerOne.state.xp).toBe(8);
    const before = game.playerOne.state;
    play(game, yi);
    expect(game.playerOne.state.energy).toBe(before.energy - 8);
    expect(game.playerOne.state.power.calm).toBe((before.power.calm ?? 0) - 1);
  });
  it("suggests and serializes an otherwise unaffordable discounted play", () => {
    const game = setup({ xp: 11, hand: [yi] }, {}, 6);
    const action = { type: "play" as const, card: game.id("p1", yi) };
    expect([...suggestedActions(game.state, "p1")]).toContainEqual(expect.objectContaining(action));
    const result = applyAction(JSON.parse(JSON.stringify(game.state)), "p1", action);
    game.act("p1", action);
    expect(result.ok).toBe(true);
    if (result.ok)
      expect(JSON.parse(JSON.stringify(result.state))).toEqual(
        JSON.parse(JSON.stringify(game.state)),
      );
  });
});
describe("Level 16 targeting protection", () => {
  for (const xp of [15, 16])
    it(`enemy spells ${xp === 16 ? "cannot" : "can"} choose Yi at ${xp} XP`, () => {
      const game = setup({ hand: [kill] }, { xp, board: [{ cardId: yi }] });
      const before = game.state;
      const action = {
        type: "play" as const,
        card: game.id("p1", kill),
        targets: [[game.id("p2", yi)]],
      };
      const result = game.attempt("p1", action);
      expect(result.ok).toBe(xp === 15);
      if (xp === 16) {
        expect(game.state).toEqual(before);
        expect(
          game.playerOne.hasSuggestedAction(
            (entry) => entry.type === "play" && entry.card === action.card,
          ),
        ).toBe(false);
      }
    });
  it("friendly spells can still choose protected Yi", () => {
    const game = setup({ xp: 16, hand: [discipline], board: [{ cardId: yi }] });
    const id = game.id("p1", yi);
    game.playerOne.play(game.id("p1", discipline), { targets: [[id]] });
    game.settle({ triggerOrder: "listed" });
    expect(game.might(id)).toBe(14);
  });
  it("area damage still affects protected Yi", () => {
    const flurry = "ogn-133-298";
    const game = setup(
      { hand: [flurry] },
      { xp: 16, board: [{ cardId: yi, location: "battlefield:0" }] },
    );
    play(game, flurry);
    expect(game.card(game.id("p2", yi)).damage).toBe(1);
  });
  it("gaining Level 16 in response makes an enemy's earlier choice illegal", () => {
    const game = setup(
      { hand: [discipline] },
      {
        xp: 15,
        hand: [flash],
        board: [
          { cardId: yi },
          { cardId: nilah, location: "battlefield:1" },
          { cardId: body },
          { cardId: body },
        ],
      },
    );
    const target = game.id("p2", yi),
      before = game.playerOne.state.deck.length;
    game.playerOne.play(game.id("p1", discipline), { targets: [[target]] });
    game.pass();
    game.playerTwo.energy(2);
    game.playerTwo.play(game.id("p2", flash), { targets: [[game.id("p2", nilah)]] });
    game.settle({ triggerOrder: "listed" });
    expect(game.playerTwo.state.xp).toBe(16);
    expect(game.might(target)).toBe(12);
    expect(game.playerOne.state.deck.length).toBe(before - 1);
  });
  it("spending below Level 16 makes Yi targetable again", () => {
    const game = setup(
      { xp: 16, board: [{ cardId: yi }, { cardId: crowd }] },
      { hand: [kill], board: [...Array.from({ length: 4 }, () => ({ cardId: order }))] },
    );
    const target = game.id("p1", yi);
    spend(game);
    game.playerOne.endTurn();
    game.settle({ triggerOrder: "listed" });
    game.playerTwo.energy(4);
    game.playerTwo.power(order, 2);
    game.playerTwo.play(game.id("p2", kill), { targets: [[target]] });
    game.settle({ triggerOrder: "listed" });
    expect(game.card(target).zone).toBe("trash");
  });
});
describe("Wuju Master", () => {
  for (const xp of [5, 6])
    it(`grants its friendly-unit Might aura at ${xp} XP`, () => {
      const game = setup(
        {
          xp,
          legend: master,
          board: [{ cardId: unit }, { cardId: diplomat, location: "battlefield:0" }],
        },
        { board: [{ cardId: unit }] },
      );
      expect(game.might(game.id("p1", unit))).toBe(xp === 6 ? 5 : 4);
      expect(game.might(game.id("p1", diplomat))).toBe(xp === 6 ? 3 : 2);
      expect(game.might(game.id("p2", unit))).toBe(4);
    });
  for (const xp of [10, 11])
    it(`applies entry readiness at ${xp} XP`, () => {
      const game = setup({ xp, legend: master, hand: [unit] });
      play(game, unit);
      expect(game.card(game.id("p1", unit, "board")).ready).toBe(xp === 11);
    });
  it("spending XP switches off readiness for future entries without exhausting existing units", () => {
    const game = setup({
      xp: 11,
      legend: master,
      hand: [unit, diplomat],
      board: [{ cardId: crowd }],
    });
    play(game, unit);
    const first = game.id("p1", unit, "board");
    spend(game);
    play(game, diplomat);
    expect(game.card(first).ready).toBe(true);
    expect(game.card(game.id("p1", diplomat)).ready).toBe(false);
  });
  it("losing Level 6 can make marked damage lethal in the paying action's cleanup", () => {
    const game = setup({
      xp: 6,
      legend: master,
      board: [{ cardId: unit, damage: 4 }, { cardId: crowd }],
    });
    const victim = game.id("p1", unit);
    spend(game);
    expect(game.card(victim).zone).toBe("trash");
  });
});
describe("Honeyfruit", () => {
  it("enters exhausted despite Wuju Master's unit-only ready aura", () => {
    const game = setup({ xp: 11, legend: master, hand: [fruit] });
    play(game, fruit);
    expect(game.card(game.id("p1", fruit)).ready).toBe(false);
  });
  for (const xp of [5, 6])
    it(`the ordinary Add ability always adds only Power at ${xp} XP`, () => {
      const game = setup({ xp, board: [{ cardId: fruit }] });
      const before = game.playerOne.state.energy;
      game.playerOne.activate(game.id("p1", fruit), 0);
      expect(game.playerOne.state.energy).toBe(before);
      expect(game.playerOne.state.power.universal).toBe(1);
      expect(game.state.chain).toHaveLength(0);
    });
  it("Level 6 enables an immediate Add of one Energy and one universal Power", () => {
    const game = setup({ xp: 6, board: [{ cardId: fruit }] });
    const before = game.playerOne.state.energy;
    game.playerOne.activate(game.id("p1", fruit), 1);
    expect(game.playerOne.state.energy).toBe(before + 1);
    expect(game.playerOne.state.power.universal).toBe(1);
    expect(game.card(game.id("p1", fruit)).ready).toBe(false);
    expect(game.state.chain).toHaveLength(0);
  });
  it("rejects the Level ability below six XP without exhausting or producing resources", () => {
    const game = setup({ xp: 5, board: [{ cardId: fruit }] });
    const before = game.state;
    game.playerOne.expectFailure({ type: "activate", card: game.id("p1", fruit), ability: 1 });
    expect(game.state).toEqual(before);
    expect(
      game.playerOne.hasSuggestedAction(
        (action) =>
          action.type === "activate" &&
          action.card === game.id("p1", fruit) &&
          action.ability === 1,
      ),
    ).toBe(false);
  });
  it("spending XP deactivates the improved ability while leaving the ordinary one usable", () => {
    const game = setup({ xp: 6, board: [{ cardId: fruit }, { cardId: crowd }] });
    spend(game);
    const id = game.id("p1", fruit);
    game.playerOne.expectFailure({ type: "activate", card: id, ability: 1 });
    game.playerOne.activate(id, 0);
    expect(game.playerOne.state.power.universal).toBe(1);
  });
});
describe("Wily Newtfish's gain history", () => {
  it("having XP from previous turns does not activate its bonuses", () => {
    const game = setup({ xp: 20, board: [{ cardId: fish }] });
    const card = game.card(game.id("p1", fish));
    expect(might(game.state, card)).toBe(4);
    expect(keyword(game.state, card, "ganking")).toBe(0);
  });
  it("gaining then spending all XP keeps the bonuses until the turn ends", () => {
    const game = setup({ xp: 1, hand: [diplomat], board: [{ cardId: fish }, { cardId: crowd }] });
    const id = game.id("p1", fish);
    play(game, diplomat);
    spend(game);
    expect(game.playerOne.state.xp).toBe(0);
    expect(game.might(id)).toBe(5);
    expect(keyword(game.state, game.card(id), "ganking")).toBe(1);
    game.playerOne.endTurn();
    game.settle({ triggerOrder: "listed" });
    expect(game.might(id)).toBe(4);
    expect(keyword(game.state, game.card(id), "ganking")).toBe(0);
  });
  it("a fish played after the XP gain also gets the bonuses", () => {
    const game = setup({ hand: [diplomat, fish] });
    play(game, diplomat);
    play(game, fish);
    expect(game.might(game.id("p1", fish))).toBe(5);
  });
  it("a copied printed ability independently grants another bonus", () => {
    const game = setup({ hand: [diplomat], board: [{ cardId: fish }, { cardId: svell }] });
    const id = game.id("p1", fish);
    game.playerOne.activate(game.id("p1", svell), 0, { targets: [[id]] });
    game.settle({ triggerOrder: "listed" });
    play(game, diplomat);
    expect(game.might(id)).toBe(6);
    expect(keyword(game.state, game.card(id), "ganking")).toBe(2);
  });
});

it("Wuju Master's entry replacement also applies to a token instructed to enter exhausted", () => {
  const game = setup({ xp: 11, legend: master, board: [{ cardId: unit }] });
  const arranged = game.state;
  arranged.cards[game.id("p1", unit)].grantedTriggers = [
    {
      event: "end",
      effects: [
        { type: "token", cardId: "token:mech", amount: 1, location: "base", exhausted: true },
      ],
    },
  ];
  const started = applyAction(arranged, "p1", { type: "endTurn" });
  if (!started.ok) throw new Error(started.error);
  let state = started.state;
  for (let i = 0; i < 20 && state.chain.length; i++) {
    const passed = applyAction(state, state.priority, { type: "pass" });
    if (!passed.ok) throw new Error(passed.error);
    state = passed.state;
  }
  const token = Object.values(state.cards).find((card) => card.cardId === "token:mech");
  expect(token).toMatchObject({ zone: "board", location: "p1:base", ready: true });
});

it("does not retroactively ready the Diplomat whose play trigger reaches Level 11", () => {
  const game = setup({ xp: 10, legend: master, hand: [diplomat] });
  play(game, diplomat);
  expect(game.playerOne.state.xp).toBe(11);
  expect(game.card(game.id("p1", diplomat)).ready).toBe(false);
});

it("an XP gain in response does not refund a finalized spell's cost", () => {
  const game = setup({
    xp: 5,
    hand: [concentrate, flash],
    board: [{ cardId: nilah, location: "battlefield:0" }],
  });
  const energy = game.playerOne.state.energy;
  game.playerOne.play(game.id("p1", concentrate));
  expect(game.playerOne.state.energy).toBe(energy - 5);
  game.playerOne.play(game.id("p1", flash), { targets: [[game.id("p1", nilah)]] });
  const paid = game.playerOne.state.energy;
  game.settle({ triggerOrder: "listed" });
  expect(game.playerOne.state.xp).toBe(6);
  expect(game.playerOne.state.energy).toBe(paid);
  expect(game.playerOne.state.hand).toHaveLength(2);
});
