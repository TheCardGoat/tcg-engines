import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, applyAction, suggestedActions } from "./index.ts";
import type { PlayerFixture, PlayerId } from "./index.ts";
const fizz = "sfd-140-221",
  mixologist = "sfd-165-221",
  rites = "sfd-150-221";
const unit = "ogn-219-298",
  small = "ogn-044-298",
  big = "ogn-088-298",
  blade = "sfd-095-221",
  seeker = "ogn-024-298",
  eligible = "ogn-068-298";
const runes = {
  fury: "ogn-007-298",
  calm: "ogn-042-298",
  mind: "ogn-089-298",
  body: "ogn-126-298",
  chaos: "ogn-166-298",
  order: "ogn-214-298",
};
const resources = () =>
  Object.values(runes).flatMap((cardId) => Array.from({ length: 12 }, () => ({ cardId })));
function setup(p1: PlayerFixture, p2: PlayerFixture = {}) {
  return new RiftboundTestEngine(
    {
      p1: { ...p1, board: [...resources(), ...(p1.board ?? [])] },
      p2: { ...p2, board: [...resources(), ...(p2.board ?? [])] },
    },
    ["ogn-278-298", "ogn-278-298"],
  );
}

function fund(game: RiftboundTestEngine, id: string, player: PlayerId = "p1") {
  const cost = getGameplayCard(id).cost;
  game.asPlayer(player).energy(cost.energy);
  if (cost.power) game.asPlayer(player).power(runes[cost.domains[0]], cost.power);
}
function cast(
  game: RiftboundTestEngine,
  id: string,
  targets: string[][] = [],
  player: PlayerId = "p1",
) {
  if (game.state.priority !== player) game.pass();
  fund(game, id, player);
  game.asPlayer(player).play(game.id(player, id, "hand"), { targets });
  game.settle({ triggerOrder: "listed" });
}
function select(game: RiftboundTestEngine, card: string, player: PlayerId = "p1") {
  expect(game.state.prompt?.type).toBe("targets");
  game.asPlayer(player).chooseTargets([[card]]);
  game.settle({ triggerOrder: "listed" });
}
function killMixologist(game: RiftboundTestEngine) {
  cast(game, "ogn-229-298", [[game.id("p1", mixologist, "board")]]);
}
function equipRites(game: RiftboundTestEngine, target: string, payments: string[]) {
  game.playerOne.power(runes.chaos);
  game.playerOne.activate(game.id("p1", rites), 0, { targets: [[target]], costs: [payments] });
  game.settle({ triggerOrder: "listed" });
}
function conquer(game: RiftboundTestEngine, id: string) {
  game.playerOne.move([id], "battlefield:0");
  game.pass();
  game.pass();
}
describe("Fizz, Trickster", () => {
  it("targets a spell costing three Energy, retains Power, and recycles it after resolving", () => {
    const game = setup(
      { hand: [fizz], trash: [seeker] },
      { board: [{ cardId: big, location: "battlefield:0" }] },
    );
    const spell = game.id("p1", seeker, "trash"),
      enemy = game.id("p2", big);
    cast(game, fizz);
    select(game, spell);
    expect(game.state.prompt).toMatchObject({
      type: "finalizePlay",
      pending: { card: spell, ignoreCost: "energy", recycleAfter: true },
    });
    const action = { type: "play" as const, card: spell, targets: [[enemy]] };
    game.playerOne.expectFailure(action);
    game.playerOne.power(runes.fury);
    game.act("p1", action);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(enemy).damage).toBe(4);
    expect(game.playerOne.state.energy).toBe(0);
    expect(game.playerOne.state.hand).toHaveLength(1);
    expect(game.playerOne.state.deck.at(-1)).toBe(spell);
  });
  it("uses printed Energy eligibility without a Power cap and rejects wrong zones and kinds", () => {
    const wall = "ogn-064-298",
      expensive = "ogn-083-298";
    const game = setup(
      { hand: [fizz, seeker], trash: [seeker, wall, expensive, unit, blade] },
      { trash: [seeker] },
    );
    cast(game, fizz);
    expect(game.state.prompt).toMatchObject({
      candidates: [[game.id("p1", seeker, "trash"), game.id("p1", wall, "trash")]],
    });
    const before = game.state;
    for (const id of [
      game.id("p1", seeker, "hand"),
      game.id("p1", expensive, "trash"),
      game.id("p1", unit, "trash"),
      game.id("p1", blade, "trash"),
      game.id("p2", seeker, "trash"),
    ])
      game.playerOne.expectFailure({ type: "chooseTargets", targets: [[id]] });
    expect(game.state).toEqual(before);
    game.playerOne.chooseTargets([], { payCost: false });
    expect(game.state.pendingPlays ?? []).toEqual([]);
  });
  it("returns an unfinalizable spell to its original trash incarnation without recycling", () => {
    const game = setup({ hand: [fizz], trash: [seeker] });
    const spell = game.id("p1", seeker, "trash"),
      original = game.card(spell);
    cast(game, fizz);
    select(game, spell);
    game.playerOne.cancelPlay();
    expect(game.card(spell)).toEqual(original);
    expect(game.state.events.filter((e) => e.type === "recycled" && e.card === spell)).toEqual([]);
  });
  it("recycles a countered spell without resolving its effects", () => {
    const game = setup(
      { hand: [fizz], trash: [seeker] },
      { hand: ["ogn-064-298"], board: [{ cardId: big, location: "battlefield:0" }] },
    );
    const spell = game.id("p1", seeker, "trash"),
      target = game.id("p2", big);
    cast(game, fizz);
    select(game, spell);
    game.playerOne.power(runes.fury);
    game.playerOne.play(spell, { targets: [[target]] });
    cast(game, "ogn-064-298", [[spell]], "p2");
    expect(game.card(spell).zone).toBe("deck");
    expect(game.card(target).damage).toBe(0);
    expect(game.playerOne.state.hand).toEqual([]);
  });
  it("continues to play the chosen spell after Fizz leaves in response", () => {
    const game = setup({ hand: [fizz, "ogn-104-298"], trash: ["ogn-004-298"] });
    const spell = game.id("p1", "ogn-004-298", "trash");
    cast(game, fizz);
    game.playerOne.chooseTargets([[spell]]);
    cast(game, "ogn-104-298", [[game.id("p1", fizz, "board")]]);
    expect(game.state.prompt).toMatchObject({ type: "finalizePlay", pending: { card: spell } });
    expect(game.card(game.id("p1", fizz, "hand")).zone).toBe("hand");
  });
  it("keeps a spell's explicit self-banish instead of recycling it", () => {
    const shift = "sfd-200-221";
    const game = setup(
      { hand: [fizz], trash: [shift], board: [{ cardId: unit }] },
      { board: [{ cardId: big, location: "battlefield:0" }] },
    );
    const spell = game.id("p1", shift, "trash"),
      ally = game.id("p1", unit, "board");
    cast(game, fizz);
    select(game, spell);
    game.playerOne.power(runes.mind);
    game.playerOne.play(spell, { targets: [[ally], [game.id("p2", big)]] });
    game.settle({ triggerOrder: "listed" });
    expect(game.card(spell).zone).toBe("banished");
    game.playerOne.play(ally);
    expect(game.state.events.filter((e) => e.type === "recycled" && e.card === spell)).toEqual([]);
  });
  it("recycles rather than returning to hand when Abandon counters the finalized spell", () => {
    const abandon = "unl-131-219";
    const game = setup(
      { hand: [fizz], trash: [seeker] },
      { hand: [abandon], board: [{ cardId: big, location: "battlefield:0" }] },
    );
    const spell = game.id("p1", seeker, "trash"),
      enemy = game.id("p2", big, "board");
    cast(game, fizz);
    select(game, spell);
    game.power("p1", runes.fury);
    game.act("p1", { type: "play", card: spell, targets: [[enemy]] });
    cast(game, abandon, [[spell]], "p2");
    expect(game.state.prompt).toMatchObject({ type: "cards", reason: "predict", player: "p2" });
    expect(game.state.cards[spell].zone).toBe("deck");
    expect(game.state.players.p1.deck.at(-1)).toBe(spell);
    expect(game.state.players.p1.hand).toEqual([]);
    expect(game.state.cards[enemy].damage).toBe(0);
    const action = { type: "chooseCards" as const, cards: [] };
    const replayed = applyAction(JSON.parse(JSON.stringify(game.state)), "p2", action);
    expect(replayed.ok).toBe(true);
    game.act("p2", action);
    if (replayed.ok)
      expect(JSON.parse(JSON.stringify(replayed.state))).toEqual(
        JSON.parse(JSON.stringify(game.state)),
      );
    expect(game.state.events.filter((e) => e.type === "recycled" && e.card === spell)).toHaveLength(
      1,
    );
  });
  it("preserves the delayed recycle when Rebuttal steals the spell and changes its choices", () => {
    const rebuttal = "ven-152-166";
    const game = setup(
      { hand: [fizz], trash: [seeker], board: [{ cardId: big, location: "battlefield:1" }] },
      { hand: [rebuttal], board: [{ cardId: big, location: "battlefield:0" }] },
    );
    const spell = game.id("p1", seeker, "trash"),
      ally = game.id("p1", big, "board"),
      enemy = game.id("p2", big, "board");
    cast(game, fizz);
    select(game, spell);
    game.power("p1", runes.fury);
    game.act("p1", { type: "play", card: spell, targets: [[enemy]] });
    cast(game, rebuttal, [[spell]], "p2");
    game.power("p2", runes.order);
    game.act("p2", { type: "payEffect", pay: true });
    game.act("p2", { type: "remakeChoices", targets: [[ally]] });
    expect(game.state.cards[spell]).toMatchObject({ controller: "p2", zone: "chain" });
    game.settle({ triggerOrder: "listed" });
    expect(game.state.cards[ally].damage).toBe(4);
    expect(game.state.cards[enemy].damage).toBe(0);
    expect(game.state.players.p1.hand).toEqual([]);
    expect(game.state.players.p2.hand).toHaveLength(1);
    expect(game.state.players.p1.deck.at(-1)).toBe(spell);
    expect(game.state.players.p2.deck).not.toContain(spell);
    expect(game.state.cards[spell].recycleOnChainExit).toBeUndefined();
  });
});
describe("Glasc Mixologist", () => {
  it("revives a three-Energy one-Power unit exhausted without paying either base cost", () => {
    const game = setup({
      hand: ["ogn-229-298"],
      trash: [eligible],
      board: [{ cardId: mixologist }],
    });
    const chosen = game.id("p1", eligible, "trash");
    killMixologist(game);
    select(game, chosen);
    expect(game.state.prompt).toMatchObject({
      type: "finalizePlay",
      pending: { ignoreCost: "base" },
    });
    expect([...suggestedActions(game.state, "p1")]).toContainEqual(
      expect.objectContaining({ type: "play", card: chosen }),
    );
    game.playerOne.play(chosen);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(chosen)).toMatchObject({
      zone: "board",
      ready: false,
      location: "p1:base",
    });
    expect(game.playerOne.state.energy).toBe(0);
    expect(game.playerOne.state.power.fury ?? 0).toBe(0);
  });
  it("checks both printed cost limits and permits declining", () => {
    const highPower = "ogn-150-298";
    const game = setup(
      {
        hand: ["ogn-229-298"],
        trash: [eligible, highPower, big, blade, seeker],
        board: [{ cardId: mixologist }],
      },
      { trash: [eligible] },
    );
    killMixologist(game);
    expect(game.state.prompt).toMatchObject({ candidates: [[game.id("p1", eligible, "trash")]] });
    for (const id of [
      game.id("p1", highPower, "trash"),
      game.id("p1", big, "trash"),
      game.id("p1", blade, "trash"),
      game.id("p1", seeker, "trash"),
      game.id("p2", eligible, "trash"),
    ])
      game.playerOne.expectFailure({ type: "chooseTargets", targets: [[id]] });
    game.playerOne.chooseTargets([], { payCost: false });
    expect(game.state.pendingPlays ?? []).toEqual([]);
  });
  it.each([false, true])(
    "does not waive mandatory return costs (gear available %s)",
    (available) => {
      const quartermaster = "sfd-044-221";
      const game = setup({
        hand: ["ogn-229-298"],
        trash: [quartermaster],
        board: [{ cardId: mixologist }, ...(available ? [{ cardId: blade }] : [])],
      });
      const chosen = game.id("p1", quartermaster, "trash");
      killMixologist(game);
      select(game, chosen);
      game.playerOne.expectFailure({ type: "play", card: chosen });
      if (available) {
        const gear = game.id("p1", blade);
        game.playerOne.play(chosen, { costs: [[gear]] });
        expect(game.card(gear).zone).toBe("hand");
        expect(game.card(chosen).zone).toBe("board");
      } else {
        game.playerOne.cancelPlay();
        expect(game.card(chosen).zone).toBe("trash");
      }
    },
  );
  it("does not trigger when returned to hand instead of dying", () => {
    const game = setup({
      hand: ["ogn-104-298"],
      trash: [eligible],
      board: [{ cardId: mixologist }],
    });
    cast(game, "ogn-104-298", [[game.id("p1", mixologist)]]);
    expect(game.state.pendingPlays ?? []).toEqual([]);
    expect(game.state.prompt).toBeUndefined();
  });
  it("uses Karthus's additional Deathknell but cannot revive the same old incarnation twice", () => {
    const game = setup({
      hand: ["ogn-229-298"],
      trash: [eligible],
      board: [{ cardId: mixologist }, { cardId: "ogn-236-298" }],
    });
    const chosen = game.id("p1", eligible, "trash");
    killMixologist(game);
    game.playerOne.chooseTargets([[chosen]]);
    game.playerOne.chooseTargets([[chosen]]);
    game.settle({ triggerOrder: "listed" });
    game.playerOne.play(chosen);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(chosen).zone).toBe("board");
    expect(game.state.pendingPlays ?? []).toEqual([]);
    expect(game.state.chain).toEqual([]);
  });
});
describe("Last Rites", () => {
  it("pays one Chaos Power and exactly two distinct trash cards before attaching", () => {
    const game = setup({
      trash: [small, seeker, big],
      board: [{ cardId: rites }, { cardId: unit }],
    });
    const gear = game.id("p1", rites),
      target = game.id("p1", unit, "board"),
      a = game.id("p1", small, "trash"),
      b = game.id("p1", seeker, "trash");
    game.playerOne.power(runes.chaos);
    for (const costs of [[], [[a]], [[a, a]], [[a, b, game.id("p1", big, "trash")]]])
      game.playerOne.expectFailure({
        type: "activate",
        card: gear,
        ability: 0,
        targets: [[target]],
        costs,
      });
    game.playerOne.activate(gear, 0, { targets: [[target]], costs: [[a, b]] });
    expect(game.card(a).zone).toBe("deck");
    expect(game.card(b).zone).toBe("deck");
    expect(game.card(gear).attachedTo).toBeUndefined();
    game.settle({ triggerOrder: "listed" });
    expect(game.card(gear).attachedTo?.id).toBe(target);
  });
  it("keeps its paid recycle costs when the unit leaves in response", () => {
    const game = setup({
      hand: ["ogn-104-298"],
      trash: [small, seeker],
      board: [{ cardId: rites }, { cardId: unit }],
    });
    const target = game.id("p1", unit),
      gear = game.id("p1", rites),
      paid = game.playerOne.state.trash;
    game.playerOne.power(runes.chaos);
    game.playerOne.activate(gear, 0, { targets: [[target]], costs: [paid] });
    cast(game, "ogn-104-298", [[target]]);
    expect(game.card(gear).attachedTo).toBeUndefined();
    for (const id of paid) expect(game.card(id).zone).toBe("deck");
  });
  it("grants a conquer trigger to its unit and charges the revived unit's complete cost", () => {
    const game = setup({
      trash: [small, seeker, eligible],
      board: [{ cardId: rites }, { cardId: unit }],
    });
    const source = game.id("p1", unit),
      chosen = game.id("p1", eligible, "trash");
    equipRites(game, source, [game.id("p1", small, "trash"), game.id("p1", seeker, "trash")]);
    conquer(game, source);
    select(game, chosen);
    game.playerOne.expectFailure({ type: "play", card: chosen });
    game.playerOne.energy(getGameplayCard(eligible).cost.energy);
    game.playerOne.expectFailure({ type: "play", card: chosen });
    game.playerOne.power(runes.calm, getGameplayCard(eligible).cost.power);
    game.playerOne.play(chosen, { location: "battlefield:0" });
    game.settle({ triggerOrder: "listed" });
    expect(game.card(chosen)).toMatchObject({
      zone: "board",
      ready: false,
      location: "battlefield:0",
    });
    expect(game.playerOne.state.energy).toBe(0);
  });
  it("also triggers when the equipped unit holds", () => {
    const game = setup({
      trash: [small, seeker, big],
      board: [{ cardId: rites }, { cardId: unit, location: "battlefield:0" }],
    });
    equipRites(game, game.id("p1", unit), [
      game.id("p1", small, "trash"),
      game.id("p1", seeker, "trash"),
    ]);
    game.playerOne.endTurn();
    game.settle({ triggerOrder: "listed" });
    game.playerTwo.endTurn();
    game.settle({ triggerOrder: "listed" });
    expect(game.state.prompt).toMatchObject({
      type: "targets",
      candidates: [[game.id("p1", big, "trash")]],
    });
    game.playerOne.chooseTargets([], { payCost: false });
    game.settle({ triggerOrder: "listed" });
  });
  it("grants its trigger to the stolen unit's controller, using that player's trash", () => {
    const game = setup(
      {
        trash: [small, seeker, big],
        board: [{ cardId: rites }, { cardId: unit, location: "battlefield:0" }],
      },
      { hand: ["ogn-203-298"], trash: [eligible] },
    );
    const source = game.id("p1", unit, "board"),
      gear = game.id("p1", rites);
    equipRites(game, source, [game.id("p1", small, "trash"), game.id("p1", seeker, "trash")]);
    game.playerOne.endTurn();
    game.settle({ triggerOrder: "listed" });
    cast(game, "ogn-203-298", [[source]], "p2");
    expect(game.card(gear)).toMatchObject({ controller: "p1", attachedTo: { id: source } });
    game.playerTwo.move([source], "battlefield:1");
    game.pass();
    game.pass();
    expect(game.state.prompt).toMatchObject({
      type: "targets",
      player: "p2",
      candidates: [[game.id("p2", eligible, "trash")]],
    });
    game.playerTwo.expectFailure({
      type: "chooseTargets",
      targets: [[game.id("p1", big, "trash")]],
    });
    game.playerTwo.chooseTargets([], { payCost: false });
    game.settle({ triggerOrder: "listed" });
  });
  it("does not grant its triggers while unattached", () => {
    const game = setup({ trash: [big], board: [{ cardId: rites }, { cardId: unit }] });
    conquer(game, game.id("p1", unit));
    game.settle({ triggerOrder: "listed" });
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.pendingPlays ?? []).toEqual([]);
  });
  it("Weaponmaster discounts Power but still requires both recycled cards", () => {
    const master = "sfd-113-221";
    const game = setup({ hand: [master], trash: [small, seeker], board: [{ cardId: rites }] });
    cast(game, master);
    select(game, game.id("p1", rites));
    expect(game.state.prompt).toMatchObject({
      type: "equipPayment",
      options: [{ cost: { energy: 0, power: 0 } }],
    });
    game.playerOne.expectFailure({ type: "payEquip", pay: true, ability: 0 });
    const payments = game.playerOne.state.trash;
    game.playerOne.payEquip({ pay: true, ability: 0, costs: [payments] });
    game.settle({ triggerOrder: "listed" });
    expect(game.card(game.id("p1", rites)).attachedTo?.id).toBe(game.id("p1", master, "board"));
    for (const id of payments) expect(game.card(id).zone).toBe("deck");
  });
  it("continues a paid Equip from JSON with identical recycling and attachment", () => {
    const game = setup({ trash: [small, seeker], board: [{ cardId: rites }, { cardId: unit }] });
    game.playerOne.power(runes.chaos);
    const action = {
      type: "activate" as const,
      card: game.id("p1", rites),
      ability: 0,
      targets: [[game.id("p1", unit)]],
      costs: [game.playerOne.state.trash],
    };
    const result = applyAction(JSON.parse(JSON.stringify(game.state)), "p1", action);
    game.act("p1", action);
    expect(result.ok).toBe(true);
    if (result.ok)
      expect(JSON.parse(JSON.stringify(result.state))).toEqual(
        JSON.parse(JSON.stringify(game.state)),
      );
  });
});
