import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction, suggestedActions } from "./index.ts";
import type { PlayerFixture } from "./index.ts";
const conscription = "unl-140-219",
  inspector = "unl-164-219",
  small = "ogn-044-298",
  big = "ogn-219-298",
  body = "ogn-126-298",
  chaos = "ogn-166-298",
  order = "ogn-214-298",
  fury = "ogn-007-298",
  mind = "ogn-089-298",
  discipline = "ogn-058-298",
  rush = "sfd-188-221",
  portal = "sfd-078-221",
  retreat = "ogn-104-298",
  nilah = "unl-115-219";
function setup(p1: PlayerFixture = {}, p2: PlayerFixture = {}) {
  const game = new RiftboundTestEngine(
    {
      p1: {
        ...p1,
        board: [
          ...Array.from({ length: 16 }, () => ({ cardId: body })),
          ...Array.from({ length: 4 }, () => ({ cardId: chaos })),
          ...Array.from({ length: 2 }, () => ({ cardId: order })),
          { cardId: fury },
          { cardId: mind },
          ...(p1.board ?? []),
        ],
      },
      p2,
    },
    ["ogn-278-298", "ogn-297-298"],
  );
  game.playerOne.energy(16);
  game.playerOne.power(chaos, 4);
  game.playerOne.power(order, 2);
  game.playerOne.power(fury);
  game.playerOne.power(mind);
  return game;
}

function play(
  game: RiftboundTestEngine,
  cardId: string,
  payAdditional = false,
  targets?: string[][],
) {
  game.playerOne.play(game.id("p1", cardId, "hand"), { payAdditional, targets });
  game.settle({ triggerOrder: "listed" });
}
describe("Conscription", () => {
  for (const buff of [0, 1])
    it(`takes an enemy unit with ${2 + buff} Might without spending XP`, () => {
      const game = setup(
        { xp: 5, hand: [conscription] },
        { board: [{ cardId: small, buff, location: "battlefield:0" }] },
      );
      const id = game.id("p2", small),
        version = game.card(id).version;
      play(game, conscription, false, [[id]]);
      expect(game.card(id)).toMatchObject({
        controller: "p1",
        owner: "p2",
        ready: false,
        location: "p1:base",
        version,
      });
      expect(game.playerOne.state.xp).toBe(5);
    });
  it("spends five XP to choose a larger enemy unit", () => {
    const game = setup(
      { xp: 5, hand: [conscription] },
      { board: [{ cardId: big, location: "battlefield:0" }] },
    );
    const id = game.id("p2", big),
      energy = game.playerOne.state.energy;
    game.playerOne.play(game.id("p1", conscription), {
      payAdditional: true,
      targets: [[id]],
      costOrder: ["xp"],
    });
    expect(game.playerOne.state.xp).toBe(0);
    expect(game.playerOne.state.energy).toBe(energy - 5);
    expect(game.card(id).controller).toBe("p2");
    game.settle({ triggerOrder: "listed" });
    expect(game.card(id)).toMatchObject({
      controller: "p1",
      ready: false,
      location: "p1:base",
    });
  });
  it("does not automatically spend XP just because the balance is sufficient", () => {
    const game = setup(
      { xp: 5, hand: [conscription] },
      { board: [{ cardId: big, location: "battlefield:0" }] },
    );
    const before = game.state;
    game.playerOne.expectFailure({
      type: "play",
      card: game.id("p1", conscription),
      targets: [[game.id("p2", big)]],
    });
    expect(game.state).toEqual(before);
  });
  it("rejects an unaffordable XP payment atomically even for a small target", () => {
    const game = setup(
      { xp: 4, hand: [conscription] },
      { board: [{ cardId: small, location: "battlefield:0" }] },
    );
    const before = game.state;
    game.playerOne.expectFailure({
      type: "play",
      card: game.id("p1", conscription),
      payAdditional: true,
      targets: [[game.id("p2", small)]],
    });
    expect(game.state).toEqual(before);
  });
  it("paid mode still requires an enemy unit at a battlefield", () => {
    const game = setup(
      { xp: 5, hand: [conscription], board: [{ cardId: big, location: "battlefield:1" }] },
      { board: [{ cardId: small }] },
    );
    const before = game.state;
    for (const id of [game.id("p1", big), game.id("p2", small)])
      game.playerOne.expectFailure({
        type: "play",
        card: game.id("p1", conscription),
        payAdditional: true,
        targets: [[id]],
      });
    expect(game.state).toEqual(before);
  });
  for (const paid of [false, true])
    it(`${paid ? "paid" : "unpaid"} targets retain their chosen Might restriction after a response`, () => {
      const game = setup(
        { xp: 5, hand: [conscription] },
        {
          hand: [discipline],
          board: [{ cardId: small, location: "battlefield:0" }, { cardId: body }, { cardId: body }],
        },
      );
      const id = game.id("p2", small);
      game.playerOne.play(game.id("p1", conscription), { payAdditional: paid, targets: [[id]] });
      game.pass();
      game.playerTwo.energy(2);
      game.playerTwo.play(game.id("p2", discipline), { targets: [[id]] });
      game.settle({ triggerOrder: "listed" });
      expect(game.card(id).controller).toBe(paid ? "p1" : "p2");
      expect(game.card(id).ready).toBe(!paid);
    });
  it("does not refund XP when the chosen unit leaves in response", () => {
    const game = setup(
      { xp: 5, hand: [conscription] },
      { hand: [retreat], board: [{ cardId: big, location: "battlefield:0" }, { cardId: body }] },
    );
    const id = game.id("p2", big);
    game.playerOne.play(game.id("p1", conscription), { payAdditional: true, targets: [[id]] });
    game.pass();
    game.playerTwo.energy(1);
    game.playerTwo.play(game.id("p2", retreat), { targets: [[id]] });
    game.settle({ triggerOrder: "listed" });
    expect(game.card(id)).toMatchObject({ zone: "hand", owner: "p2" });
    expect(game.playerOne.state.xp).toBe(0);
  });
  it("recalling the controlled Nilah does not trigger her movement XP", () => {
    const game = setup(
      { xp: 5, hand: [conscription] },
      { board: [{ cardId: nilah, location: "battlefield:0" }] },
    );
    const id = game.id("p2", nilah);
    play(game, conscription, true, [[id]]);
    expect(game.card(id)).toMatchObject({
      controller: "p1",
      location: "p1:base",
      ready: false,
    });
    expect(game.state.events.filter((event) => event.type === "xpGained")).toHaveLength(0);
  });
  it("suggests the paid large-target choice and serializes its payment", () => {
    const game = setup(
      { xp: 5, hand: [conscription] },
      { board: [{ cardId: big, location: "battlefield:0" }] },
    );
    const action = {
      type: "play" as const,
      card: game.id("p1", conscription),
      payAdditional: true,
      targets: [[game.id("p2", big)]],
    };
    expect([...suggestedActions(game.state, "p1")]).toContainEqual(expect.objectContaining(action));
    const result = applyAction(JSON.parse(JSON.stringify(game.state)), "p1", action);
    game.act("p1", action);
    expect(result.ok).toBe(true);
    if (result.ok)
      expect(JSON.parse(JSON.stringify(result.state))).toEqual(
        JSON.parse(JSON.stringify(game.state)),
      );
  });
  it("pays XP once when Repeat executes the paid instructions twice", () => {
    const game = setup(
      { xp: 5, hand: [conscription], board: [{ cardId: portal }] },
      {
        board: [
          { cardId: big, location: "battlefield:0" },
          { cardId: big, location: "battlefield:1" },
        ],
      },
    );
    game.playerOne.activate(game.id("p1", portal), 0, { power: ["mind"] });
    game.settle({ triggerOrder: "listed" });
    const ids = game.ids("p2", big, "board");
    game.playerOne.play(game.id("p1", conscription), {
      payAdditional: true,
      repeat: [0],
      targets: ids.map((id) => [id]),
    });
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.xp).toBe(0);
    for (const id of ids)
      expect(game.card(id)).toMatchObject({
        controller: "p1",
        location: "p1:base",
        ready: false,
      });
  });
  it("pending effect-driven plays include the paid large-target variant", () => {
    const game = setup(
      { xp: 5, hand: [rush], deck: [conscription, big] },
      { board: [{ cardId: big, location: "battlefield:0" }] },
    );
    const selected = game.playerOne.state.deck[0];
    play(game, rush);
    game.playerOne.chooseCards([selected]);
    expect(game.state.prompt?.type).toBe("finalizePlay");
    const action = {
      type: "play" as const,
      card: selected,
      payAdditional: true,
      targets: [[game.id("p2", big)]],
    };
    expect([...suggestedActions(game.state, "p1")]).toContainEqual(expect.objectContaining(action));
    game.act("p1", action);
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.xp).toBe(0);
    expect(game.ids("p1", big, "board")).toHaveLength(1);
  });
});
describe("Safety Inspector", () => {
  it("without payment each player chooses and kills a friendly unit in turn order", () => {
    const game = setup(
      { hand: [inspector], board: [{ cardId: big }] },
      { board: [{ cardId: big }] },
    );
    const own = game.id("p1", big),
      enemy = game.id("p2", big);
    play(game, inspector);
    expect(game.state.prompt?.player).toBe("p1");
    game.playerOne.chooseCards([own]);
    expect(game.card(own).zone).toBe("trash");
    expect(game.state.prompt?.player).toBe("p2");
    game.playerTwo.chooseCards([enemy]);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(enemy).zone).toBe("trash");
  });
  it("can sacrifice the Inspector itself and still makes the opponent sacrifice", () => {
    const game = setup({ hand: [inspector] }, { board: [{ cardId: big }] });
    play(game, inspector);
    const self = game.id("p1", inspector),
      enemy = game.id("p2", big);
    game.playerOne.chooseCards([self]);
    expect(game.card(self).zone).toBe("trash");
    game.playerTwo.chooseCards([enemy]);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(enemy).zone).toBe("trash");
  });
  it("spending three XP exempts its controller without changing the resource cost", () => {
    const game = setup(
      { xp: 3, hand: [inspector], board: [{ cardId: big }] },
      { board: [{ cardId: big }] },
    );
    const energy = game.playerOne.state.energy,
      power = game.playerOne.state.power.order ?? 0;
    play(game, inspector, true);
    expect(game.playerOne.state.xp).toBe(0);
    expect(game.playerOne.state.energy).toBe(energy - 5);
    expect(game.playerOne.state.power.order).toBe(power - 1);
    expect(game.state.prompt?.player).toBe("p2");
    game.playerTwo.chooseCards([game.id("p2", big)]);
    game.settle({ triggerOrder: "listed" });
    expect(game.ids("p1", big, "board")).toHaveLength(1);
    expect(game.ids("p1", inspector, "board")).toHaveLength(1);
  });
  it("having XP does not exempt its controller unless payment was selected", () => {
    const game = setup({ xp: 3, hand: [inspector] });
    play(game, inspector);
    expect(game.playerOne.state.xp).toBe(3);
    expect(game.state.prompt?.player).toBe("p1");
  });
  it("rejects insufficient XP without moving the unit or paying resources", () => {
    const game = setup({ xp: 2, hand: [inspector] });
    const before = game.state;
    game.playerOne.expectFailure({
      type: "play",
      card: game.id("p1", inspector),
      payAdditional: true,
    });
    expect(game.state).toEqual(before);
  });
  it("a paid trigger preserves the exemption after the Inspector leaves", () => {
    const game = setup(
      { xp: 3, hand: [inspector, retreat], board: [{ cardId: big }] },
      { board: [{ cardId: big }] },
    );
    game.playerOne.play(game.id("p1", inspector), { payAdditional: true });
    const id = game.id("p1", inspector);
    game.playerOne.play(game.id("p1", retreat), { targets: [[id]] });
    game.settle({ triggerOrder: "listed" });
    expect(game.card(id).zone).toBe("hand");
    expect(game.state.prompt?.player).toBe("p2");
    game.playerTwo.chooseCards([game.id("p2", big)]);
    game.settle({ triggerOrder: "listed" });
    expect(game.ids("p1", big, "board")).toHaveLength(1);
  });
  it("finishes a paid trigger when the opponent controls no units", () => {
    const game = setup({ xp: 3, hand: [inspector] });
    play(game, inspector, true);
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.chain).toHaveLength(0);
    expect(game.ids("p1", inspector, "board")).toHaveLength(1);
  });
});

it("optional Energy/Power discounts never reduce the XP payment", () => {
  const game = setup(
    { xp: 5, hand: [conscription], board: [{ cardId: "sfd-149-221" }] },
    { board: [{ cardId: big, location: "battlefield:0" }] },
  );
  const energy = game.playerOne.state.energy,
    power = game.playerOne.state.power.chaos;
  play(game, conscription, true, [[game.id("p2", big)]]);
  expect(game.playerOne.state.xp).toBe(0);
  expect(game.playerOne.state.energy).toBe(energy - 5);
  expect(game.playerOne.state.power.chaos).toBe((power ?? 0) - 2);
});

it("rejects an XP payment-order step when the optional payment was declined", () => {
  const game = setup(
    { xp: 5, hand: [conscription] },
    { board: [{ cardId: small, location: "battlefield:0" }] },
  );
  const before = game.state;
  game.playerOne.expectFailure({
    type: "play",
    card: game.id("p1", conscription),
    targets: [[game.id("p2", small)]],
    costOrder: ["xp"],
  });
  expect(game.state).toEqual(before);
});

it("a stolen paid Conscription retains its broad targets without charging the new controller XP", () => {
  const reversal = "ogn-080-298",
    calm = "ogn-042-298";
  const game = setup(
    { xp: 5, hand: [conscription], board: [{ cardId: big, location: "battlefield:1" }] },
    {
      xp: 0,
      hand: [reversal],
      board: [
        { cardId: big, location: "battlefield:0" },
        ...Array.from({ length: 4 }, () => ({ cardId: calm })),
      ],
    },
  );
  const target = game.id("p1", big, "board"),
    spell = game.id("p1", conscription);
  game.playerOne.play(spell, { payAdditional: true, targets: [[game.id("p2", big)]] });
  game.pass();
  game.playerTwo.energy(4);
  game.playerTwo.power(calm, 3);
  game.playerTwo.play(game.id("p2", reversal), { targets: [[spell]] });
  game.settle({ triggerOrder: "listed" });
  expect(game.state.prompt?.type).toBe("spellChoices");
  game.playerTwo.remakeChoices([[target]]);
  game.settle({ triggerOrder: "listed" });
  expect(game.card(target)).toMatchObject({
    controller: "p2",
    ready: false,
    location: "p2:base",
  });
  expect(game.playerOne.state.xp).toBe(0);
  expect(game.playerTwo.state.xp).toBe(0);
});
