import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, applyAction, projectGame, suggestedActions } from "./index.ts";
import type { PlayerFixture, PlayerId, CostPaymentStep } from "./index.ts";
const morde = "rad-143-167",
  restorationist = "rad-120-167",
  atakhan = "unl-170-219";
const unit = "ogn-219-298",
  mech = "ogn-088-298",
  anvil = "rad-012-167",
  reaction = "sfd-034-221";
const gear = "ogn-160-298",
  wipe = "ogn-123-298",
  negate = "ogn-064-298",
  qiyana = "ogn-155-298";
const runes = {
  fury: "ogn-007-298",
  calm: "ogn-042-298",
  mind: "ogn-089-298",
  body: "ogn-126-298",
  chaos: "ogn-166-298",
  order: "ogn-214-298",
};
function setup(p1: PlayerFixture = {}, p2: PlayerFixture = {}) {
  const resources = () =>
    Object.values(runes).flatMap((cardId) => Array.from({ length: 10 }, () => ({ cardId })));
  return new RiftboundTestEngine(
    {
      p1: { legend: morde, ...p1, board: [...resources(), ...(p1.board ?? [])] },
      p2: { ...p2, board: [...resources(), ...(p2.board ?? [])] },
    },
    ["ogn-297-298", "ogn-297-298"],
  );
}
function settle(game: RiftboundTestEngine) {
  for (let i = 0; i < 100; i++) {
    const s = game.state;
    if (s.prompt?.type === "orderTriggers")
      game.act(s.prompt.player, { type: "orderTriggers", ids: s.prompt.ids });
    else if (s.prompt || !s.chain.length) return;
    else game.pass();
  }
  throw new Error("Unsettled chain");
}
function fund(game: RiftboundTestEngine, card: string, player: PlayerId = "p1") {
  const cost = getGameplayCard(card).cost;
  game.energy(player, cost.energy);
  if (cost.power) game.power(player, runes[cost.domains[0]], cost.power);
}
function play(game: RiftboundTestEngine, card: string, player: PlayerId = "p1") {
  fund(game, card, player);
  game.act(player, { type: "play", card: game.id(player, card, "hand") });
  settle(game);
}
function add(game: RiftboundTestEngine, victim: string, costOrder?: CostPaymentStep[]) {
  game.act("p1", {
    type: "activate",
    card: game.id("p1", morde),
    ability: 0,
    costs: [[victim]],
    costOrder,
  });
}
function accept(game: RiftboundTestEngine) {
  expect(game.state.prompt).toMatchObject({
    type: "targets",
    trigger: { source: { cardId: restorationist } },
  });
  game.act("p1", { type: "chooseTargets", targets: [] });
  settle(game);
  expect(game.state.prompt).toMatchObject({
    type: "finalizePlay",
    pending: { cost: { energy: 0, power: 1, domains: ["order"] } },
  });
}
// Radiance FAQ questions 3–4: alternate play costs remain play costs; resources precede sacrifices.
// https://playriftbound.com/en-us/news/organizedplay/radiance-rules-faq-and-clarifications/
// The FAQ's card image explicitly allows Mordekaiser's Power for units OR gear.
describe("Mordekaiser, Iron Revenant restricted Power", () => {
  it.each([unit, anvil])(
    "banishes a %s from trash and adds Power without opening a response chain",
    (card) => {
      const game = setup({ trash: [card] });
      const id = game.id("p1", card, "trash");
      add(game, id);
      expect(game.state.cards[id].zone).toBe("banished");
      expect(game.state.cards[game.id("p1", morde)].ready).toBe(false);
      expect(game.state.players.p1).toMatchObject({
        power: {},
        permanentPlayPower: { universal: 1 },
      });
      expect(game.state.chain).toHaveLength(0);
    },
  );
  it.each([
    [0, "exhaust"],
    ["exhaust", 0],
  ] as CostPaymentStep[][])("supports non-resource payment order %j", (...steps) => {
    const game = setup({ trash: [unit] });
    add(game, game.id("p1", unit, "trash"), steps);
    expect(game.state.players.p1.permanentPlayPower).toEqual({ universal: 1 });
  });
  it("rejects board, hand, spell, and opponent-trash payments without exhausting the legend", () => {
    const game = setup(
      { hand: [unit], board: [{ cardId: unit }], trash: [reaction] },
      { trash: [unit] },
    );
    for (const id of [
      game.id("p1", unit, "board"),
      game.id("p1", unit, "hand"),
      game.id("p1", reaction, "trash"),
      game.id("p2", unit, "trash"),
    ]) {
      const before = game.state;
      expect(
        game.attempt("p1", {
          type: "activate",
          card: game.id("p1", morde),
          ability: 0,
          costs: [[id]],
        }).ok,
      ).toBe(false);
      expect(game.state).toEqual(before);
    }
  });
  it.each([qiyana, gear])("can pay Power for playing %s", (card) => {
    const game = setup({ hand: [card], trash: [unit] });
    add(game, game.id("p1", unit, "trash"));
    const cost = getGameplayCard(card).cost;
    game.energy("p1", cost.energy);
    if (cost.power > 1) game.power("p1", runes[cost.domains[0]], cost.power - 1);
    game.act("p1", { type: "play", card: game.id("p1", card) });
    settle(game);
    expect(game.state.cards[game.id("p1", card)].zone).toBe("board");
    expect(game.state.players.p1.permanentPlayPower?.universal).toBe(0);
  });
  it("cannot pay for spells or activated gear abilities", () => {
    const game = setup({
      hand: ["ogn-224-298"],
      trash: [unit],
      board: [{ cardId: anvil }, { cardId: unit }],
    });
    add(game, game.id("p1", unit, "trash"));
    game.energy("p1", 5);
    const before = game.state;
    expect(
      game.attempt("p1", {
        type: "play",
        card: game.id("p1", "ogn-224-298"),
        targets: [[game.id("p1", anvil)]],
      }).ok,
    ).toBe(false);
    expect(
      game.attempt("p1", { type: "activate", card: game.id("p1", anvil), ability: 0 }).ok,
    ).toBe(false);
    expect(game.state).toEqual(before);
  });
  it("keeps gear-ability Power separate while consuming overlapping play pools exactly once", () => {
    const producer = "sfd-189-221";
    const game = setup({
      hand: [gear],
      trash: [unit],
      board: [{ cardId: producer }, { cardId: anvil }],
    });
    add(game, game.id("p1", unit, "trash"));
    game.act("p1", { type: "activate", card: game.id("p1", producer), ability: 0 });
    game.energy("p1", 9);
    game.act("p1", { type: "play", card: game.id("p1", gear) });
    settle(game);
    expect(game.state.players.p1).toMatchObject({
      gearPower: { universal: 0 },
      permanentPlayPower: { universal: 0 },
    });
    game.energy("p1", 2);
    expect(
      game.attempt("p1", { type: "activate", card: game.id("p1", anvil), ability: 0 }).ok,
    ).toBe(false);
  });
  it("gear-ability Power pays an activation while unit-or-gear play Power remains untouched", () => {
    const producer = "sfd-189-221";
    const game = setup({ trash: [unit], board: [{ cardId: producer }, { cardId: anvil }] });
    add(game, game.id("p1", unit, "trash"));
    game.act("p1", { type: "activate", card: game.id("p1", producer), ability: 0 });
    game.energy("p1", 2);
    game.act("p1", { type: "activate", card: game.id("p1", anvil), ability: 0 });
    settle(game);
    expect(game.state.players.p1).toMatchObject({
      gearPower: { universal: 0 },
      permanentPlayPower: { universal: 1 },
    });
  });
  it("expires unspent restricted Power at turn end and exposes it publicly", () => {
    const game = setup({ trash: [unit] });
    add(game, game.id("p1", unit, "trash"));
    expect(projectGame(game.state, "p2").players.p1.permanentPlayPower).toEqual({ universal: 1 });
    game.act("p1", { type: "endTurn" });
    expect(game.state.players.p1.permanentPlayPower).toEqual({});
  });
});
describe("Meticulous Restorationist's alternate play", () => {
  it("can use Mordekaiser's Add reaction during finalization to pay its alternate Order cost", () => {
    const game = setup({ hand: [mech], trash: [restorationist, unit] });
    play(game, mech);
    accept(game);
    expect(game.state.players.p1.energy).toBe(0);
    const victim = game.id("p1", unit, "trash"),
      source = game.id("p1", morde);
    const action = [...suggestedActions(game.state, "p1")].find(
      (a) => a.type === "activate" && a.card === source && a.costs?.[0]?.includes(victim),
    );
    if (!action) throw new Error("Missing nested Add suggestion");
    const result = applyAction(JSON.parse(JSON.stringify(game.state)), "p1", action);
    expect(result.ok).toBe(true);
    game.act("p1", action);
    expect(game.state).toEqual(result.state);
    expect(game.state.prompt?.type).toBe("finalizePlay");
    const card = game.id("p1", restorationist);
    game.act("p1", { type: "play", card });
    settle(game);
    expect(game.state.cards[card]).toMatchObject({ zone: "board", ready: false });
    expect(game.state.players.p1.permanentPlayPower?.universal).toBe(0);
    expect(game.state.players.p1.energy).toBe(0);
  });
  it("requires Order or universal Power for the alternate cost and cannot banish the pending card as fuel", () => {
    const game = setup({ hand: [mech], trash: [restorationist] });
    play(game, mech);
    accept(game);
    const id = game.id("p1", restorationist);
    game.power("p1", runes.fury);
    const before = game.state;
    expect(game.attempt("p1", { type: "play", card: id }).ok).toBe(false);
    expect(
      game.attempt("p1", {
        type: "activate",
        card: game.id("p1", morde),
        ability: 0,
        costs: [[id]],
      }).ok,
    ).toBe(false);
    expect(game.state).toEqual(before);
    game.power("p1", runes.order);
    game.act("p1", { type: "play", card: id });
    settle(game);
    expect(game.state.cards[id].zone).toBe("board");
    expect(game.state.players.p1.power).toMatchObject({ fury: 1, order: 0 });
  });
  it.each([mech, gear, wipe])("triggers for a printed seven-or-more Energy %s", (card) => {
    const game = setup({ hand: [card], trash: [restorationist] });
    play(game, card);
    accept(game);
    game.power("p1", runes.order);
    game.act("p1", { type: "play", card: game.id("p1", restorationist) });
    settle(game);
    expect(game.state.cards[game.id("p1", restorationist)].zone).toBe("board");
  });
  it("does not trigger for a cheaper card or from hand or board", () => {
    const game = setup({
      hand: [unit, mech, restorationist],
      board: [{ cardId: restorationist }],
      trash: [restorationist],
    });
    play(game, unit);
    expect(game.state.prompt).toBeUndefined();
    // Only the trash copy observes the expensive play.
    play(game, mech);
    expect(game.state.triggers.map((t) => t.source.id)).toEqual([
      game.id("p1", restorationist, "trash"),
    ]);
    expect(game.state.prompt).toMatchObject({
      type: "targets",
      trigger: { source: { id: game.id("p1", restorationist, "trash") } },
    });
  });
  it("does not trigger for an opponent's play", () => {
    const game = setup({ trash: [restorationist] }, { hand: [mech] });
    game.act("p1", { type: "endTurn" });
    play(game, mech, "p2");
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.chain).toHaveLength(0);
    expect(game.state.cards[game.id("p1", restorationist)].zone).toBe("trash");
  });
  it("a countered expensive spell never triggers the trash ability", () => {
    const game = setup({ hand: [wipe], trash: [restorationist] }, { hand: [negate] });
    fund(game, wipe);
    game.act("p1", { type: "play", card: game.id("p1", wipe) });
    expect(game.state.prompt).toBeUndefined();
    game.pass();
    fund(game, negate, "p2");
    game.act("p2", { type: "play", card: game.id("p2", negate), targets: [[game.id("p1", wipe)]] });
    settle(game);
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.cards[game.id("p1", restorationist)].zone).toBe("trash");
  });
  it("can decline the trigger, or fail its later alternate payment without losing the trash card", () => {
    const game = setup({ hand: [mech, mech], trash: [restorationist] });
    play(game, mech);
    game.act("p1", { type: "chooseTargets", payCost: false, targets: [] });
    settle(game);
    expect(game.state.cards[game.id("p1", restorationist)].zone).toBe("trash");
    play(game, mech);
    accept(game);
    const before = game.state;
    expect(game.attempt("p1", { type: "play", card: game.id("p1", restorationist) }).ok).toBe(
      false,
    );
    expect(game.state).toEqual(before);
    game.act("p1", { type: "cancelPlay" });
    settle(game);
    expect(game.state.cards[game.id("p1", restorationist)].zone).toBe("trash");
  });
  it("banishing Restorationist itself in response prevents its old incarnation from being played", () => {
    const game = setup({ hand: [mech], trash: [restorationist] });
    play(game, mech);
    game.act("p1", { type: "chooseTargets", targets: [] });
    const id = game.id("p1", restorationist, "trash");
    add(game, id);
    settle(game);
    expect(game.state.cards[id].zone).toBe("banished");
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.players.p1.permanentPlayPower).toEqual({ universal: 1 });
  });
});
describe("Atakhan's additional sacrifice cost", () => {
  it("cannot banish the proposed sacrifice before resource payment and rolls back an underfunded play", () => {
    const game = setup({ hand: [atakhan], board: [{ cardId: unit }] });
    const victim = game.id("p1", unit),
      card = game.id("p1", atakhan);
    game.energy("p1", 6);
    game.power("p1", runes.order, 2);
    const before = game.state;
    expect(
      game.attempt("p1", {
        type: "activate",
        card: game.id("p1", morde),
        ability: 0,
        costs: [[victim]],
      }).ok,
    ).toBe(false);
    expect(game.attempt("p1", { type: "play", card, costs: [[victim]] }).ok).toBe(false);
    expect(game.state).toEqual(before);
    game.power("p1", runes.order);
    game.act("p1", { type: "play", card, costs: [[victim]] });
    settle(game);
    expect(game.state.cards[victim].zone).toBe("trash");
    expect(game.state.cards[card].zone).toBe("board");
    add(game, victim);
    expect(game.state.cards[victim].zone).toBe("banished");
    expect(game.state.players.p1.permanentPlayPower).toEqual({ universal: 1 });
  });
  it("an already-trashed card can supply the missing Power before Atakhan kills another unit", () => {
    const game = setup({ hand: [atakhan], board: [{ cardId: unit }], trash: [unit] });
    add(game, game.id("p1", unit, "trash"));
    game.energy("p1", 6);
    game.power("p1", runes.order, 2);
    const victim = game.id("p1", unit, "board");
    game.act("p1", { type: "play", card: game.id("p1", atakhan), costs: [[victim]] });
    settle(game);
    expect(game.state.cards[victim].zone).toBe("trash");
    expect(game.state.players.p1).toMatchObject({
      energy: 0,
      power: { order: 0 },
      permanentPlayPower: { universal: 0 },
    });
  });
  it("discounts printed Energy and Power, not Might, and still triggers Restorationist below seven paid Energy", () => {
    const game = setup({
      hand: [atakhan],
      board: [{ cardId: qiyana, buff: 1 }],
      trash: [restorationist],
    });
    game.energy("p1", 6);
    game.power("p1", runes.order, 2);
    const victim = game.id("p1", qiyana);
    game.act("p1", { type: "play", card: game.id("p1", atakhan), costs: [[victim]] });
    settle(game);
    expect(game.state.players.p1.energy).toBe(0);
    expect(game.state.cards[victim].zone).toBe("trash");
    accept(game);
    game.power("p1", runes.order);
    game.act("p1", { type: "play", card: game.id("p1", restorationist) });
    settle(game);
    expect(game.state.cards[game.id("p1", restorationist)].zone).toBe("board");
  });
  it("may omit its sacrifice and pay the full printed cost", () => {
    const game = setup({ hand: [atakhan], board: [{ cardId: unit }] });
    play(game, atakhan);
    expect(game.state.cards[game.id("p1", unit)].zone).toBe("board");
    expect(game.state.players.p1.energy).toBe(0);
  });
  it("keeps the discount when Hourglass replaces the sacrifice", () => {
    const hourglass = "ogn-077-298";
    const game = setup({ hand: [atakhan], board: [{ cardId: unit }, { cardId: hourglass }] });
    const victim = game.id("p1", unit);
    game.energy("p1", 6);
    game.power("p1", runes.order, 3);
    game.act("p1", { type: "play", card: game.id("p1", atakhan), costs: [[victim]] });
    settle(game);
    expect(game.state.cards[victim]).toMatchObject({ zone: "board", ready: false });
    expect(game.state.cards[game.id("p1", hourglass)].zone).toBe("trash");
    expect(game.state.cards[game.id("p1", atakhan)].zone).toBe("board");
    expect(game.state.players.p1).toMatchObject({ energy: 0, power: { order: 0 } });
  });
  it("a zero-cost token supplies no discount and cannot later be banished from trash", () => {
    const token = "token:mech";
    const game = setup({ hand: [atakhan], board: [{ cardId: token }] });
    const victim = game.id("p1", token);
    game.energy("p1", 9);
    game.power("p1", runes.order, 3);
    expect(
      game.attempt("p1", { type: "play", card: game.id("p1", atakhan), costs: [[victim]] }).ok,
    ).toBe(false);
    expect(game.state.cards[victim].zone).toBe("board");
    game.energy("p1", 1);
    game.act("p1", { type: "play", card: game.id("p1", atakhan), costs: [[victim]] });
    settle(game);
    expect(game.state.cards[victim].zone).toBe("removed");
    expect(
      game.attempt("p1", {
        type: "activate",
        card: game.id("p1", morde),
        ability: 0,
        costs: [[victim]],
      }).ok,
    ).toBe(false);
  });
  it("cannot sacrifice an enemy unit or a friendly gear", () => {
    const game = setup(
      { hand: [atakhan], board: [{ cardId: anvil }] },
      { board: [{ cardId: unit }] },
    );
    fund(game, atakhan);
    for (const id of [game.id("p1", anvil), game.id("p2", unit)]) {
      const before = game.state;
      expect(
        game.attempt("p1", { type: "play", card: game.id("p1", atakhan), costs: [[id]] }).ok,
      ).toBe(false);
      expect(game.state).toEqual(before);
    }
  });
  it("the defender chooses and kills one of their units at the attacked battlefield", () => {
    const game = setup(
      { board: [{ cardId: atakhan, location: "battlefield:1" }] },
      {
        board: [
          { cardId: unit, location: "battlefield:0" },
          { cardId: unit, location: "battlefield:0" },
          { cardId: unit },
        ],
      },
    );
    game.act("p1", { type: "move", cards: [game.id("p1", atakhan)], destination: "battlefield:0" });
    settle(game);
    const ids = game.ids("p2", unit, "board");
    expect(game.state.prompt).toMatchObject({
      type: "selectCards",
      player: "p2",
      min: 1,
      max: 1,
      options: ids.slice(0, 2),
    });
    expect(game.attempt("p1", { type: "chooseCards", cards: [ids[0]] }).ok).toBe(false);
    expect(game.attempt("p2", { type: "chooseCards", cards: [ids[2]] }).ok).toBe(false);
    expect(game.attempt("p2", { type: "chooseCards", cards: [] }).ok).toBe(false);
    game.act("p2", { type: "chooseCards", cards: [ids[1]] });
    expect(game.state.events.find((e) => e.type === "killed" && e.card === ids[1])).toMatchObject({
      actor: "p2",
      source: game.id("p1", atakhan),
      spell: false,
    });
    expect(game.state.cards[ids[1]].zone).toBe("trash");
    expect(game.state.cards[ids[0]].zone).toBe("board");
  });
});

// Core 412.1 and 412.6: responsibility and spell/ability attribution are independent.
describe("Responsibility for instructed sacrifices", () => {
  it("an opponent sacrificing to Cull the Weak does not trigger either player's Immortal Phoenix", () => {
    const cull = "ogn-209-298",
      phoenix = "ogn-037-298";
    const game = setup(
      { hand: [cull], trash: [phoenix] },
      { board: [{ cardId: unit }], trash: [phoenix] },
    );
    play(game, cull);
    const victim = game.id("p2", unit);
    expect(game.state.prompt).toMatchObject({ type: "selectCards", player: "p2" });
    game.act("p2", { type: "chooseCards", cards: [victim] });
    settle(game);
    expect(game.state.events.find((e) => e.type === "killed" && e.card === victim)).toMatchObject({
      actor: "p2",
      source: game.id("p1", cull),
      spell: true,
    });
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.chain).toHaveLength(0);
    expect(game.state.cards[game.id("p1", phoenix)].zone).toBe("trash");
    expect(game.state.cards[game.id("p2", phoenix)].zone).toBe("trash");
  });
  it("the spell controller's own sacrifice does trigger their Immortal Phoenix", () => {
    const cull = "ogn-209-298",
      phoenix = "ogn-037-298";
    const game = setup({ hand: [cull], trash: [phoenix], board: [{ cardId: unit }] });
    play(game, cull);
    game.act("p1", { type: "chooseCards", cards: [game.id("p1", unit)] });
    settle(game);
    expect(game.state.prompt).toMatchObject({
      type: "targets",
      player: "p1",
      trigger: { source: { cardId: phoenix } },
    });
    game.act("p1", { type: "chooseTargets", targets: [], payCost: false });
    settle(game);
    expect(game.state.prompt).toBeUndefined();
  });
});
