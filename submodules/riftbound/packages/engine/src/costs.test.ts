import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, suggestedActions } from "./index.ts";
const runes = (n: number, cardId = "ogn-126-298") => Array.from({ length: n }, () => ({ cardId }));
const fields = ["ogn-280-298", "ogn-297-298"];

describe("card costs", () => {
  it("discards another card for Buccaneer's discount and queues its discard trigger after entry", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-002-298", "ogn-182-298"],
          board: runes(4),
        },
      },
      fields,
    );
    const buccaneer = game.id("p1", "ogn-002-298");
    const scrap = game.id("p1", "ogn-182-298");
    game.playerOne.energy(4);
    const before = game.state;
    game.playerOne.expectFailure({ type: "play", card: buccaneer });
    game.playerOne.expectFailure({ type: "play", card: buccaneer, costs: [[buccaneer]] });
    expect(game.state).toEqual(before);
    expect([...suggestedActions(game.state, "p1")]).toContainEqual(
      expect.objectContaining({
        type: "play",
        card: buccaneer,
        costs: [[scrap]],
      }),
    );
    game.playerOne.play(buccaneer, { costs: [[scrap]] });
    expect(game.card(buccaneer).zone).toBe("board");
    expect(game.card(scrap).zone).toBe("trash");
    expect(game.playerOne.state.energy).toBe(0);
    expect(game.playerOne.state.hand).toHaveLength(0);
    expect(game.state.chain).toHaveLength(1);
    game.resolveChain();
    expect(game.playerOne.state.hand).toHaveLength(1);
  });

  it("Meditation only accepts a ready friendly unit and draws two after the cost", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-048-298"],
          board: [...runes(2), { cardId: "ogn-219-298" }, { cardId: "ogn-049-298", ready: false }],
        },
        p2: { board: [{ cardId: "ogn-219-298" }] },
      },
      fields,
    );
    game.playerOne.energy(2);
    const card = game.id("p1", "ogn-048-298");
    for (const id of [game.id("p2", "ogn-219-298"), game.id("p1", "ogn-049-298")])
      game.playerOne.expectFailure({ type: "play", card, costs: [[id]] });
    const unit = game.id("p1", "ogn-219-298", "board");
    game.playerOne.play(card, { costs: [[unit]] });
    expect(game.card(unit).ready).toBe(false);
    expect(game.playerOne.state.hand).toHaveLength(0);
    game.resolveChain();
    expect(game.playerOne.state.hand).toHaveLength(2);
  });

  it("Meditation can decline the optional payment, and countering does not refund it", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { hand: ["ogn-048-298"], board: [...runes(2), { cardId: "ogn-219-298" }] },
        p2: { hand: ["ogn-064-298"], board: runes(5, "ogn-042-298") },
      },
      fields,
    );
    const unit = game.id("p1", "ogn-219-298", "board");
    game.playerOne.energy(2);
    const meditation = game.id("p1", "ogn-048-298");
    const declined = game.attempt("p1", { type: "play", card: meditation });
    expect(declined.ok && declined.state.cards[unit].ready).toBe(true);
    game.playerOne.play(meditation, { costs: [[unit]] });
    game.pass();
    game.playerTwo.energy(5);
    game.playerTwo.power("ogn-042-298", 2);
    game.playerTwo.play(game.id("p2", "ogn-064-298"), { targets: [[meditation]] });
    game.resolveChain();
    expect(game.card(unit).ready).toBe(false);
    expect(game.playerOne.state.hand).toHaveLength(0);
    expect(game.card(meditation).zone).toBe("trash");
  });

  it("recycles exactly three trash cards to the bottom before Garbage Grabber draws", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          board: [...runes(1), { cardId: "ogn-099-298" }],
          trash: ["ogn-219-298", "ogn-049-298", "ogn-088-298"],
        },
      },
      fields,
    );
    game.playerOne.energy(1);
    const card = game.id("p1", "ogn-099-298");
    const trash = game.playerOne.state.trash;
    const originalDeck = game.playerOne.state.deck;
    game.playerOne.expectFailure({
      type: "activate",
      card,
      ability: 0,
      costs: [[trash[0], trash[0], trash[1]]],
    });
    game.playerOne.expectFailure({
      type: "activate",
      card,
      ability: 0,
      costs: [trash.slice(0, 2)],
    });
    game.playerOne.activate(card, 0, { costs: [trash] });
    expect(game.card(card).ready).toBe(false);
    expect(game.playerOne.state.trash).toEqual([]);
    expect(game.playerOne.state.deck.slice(0, originalDeck.length)).toEqual(originalDeck);
    expect(new Set(game.playerOne.state.deck.slice(-3))).toEqual(new Set(trash));
    game.resolveChain();
    expect(game.playerOne.state.hand).toEqual([originalDeck[0]]);
  });

  it("Vi's recycle payment is required for every activation", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          board: [{ cardId: "ogn-036-298" }],
          trash: ["ogn-219-298"],
        },
      },
      fields,
    );
    const card = game.id("p1", "ogn-036-298"),
      trash = game.id("p1", "ogn-219-298", "trash");
    const initial = game.might(card);
    game.playerOne.expectFailure({ type: "activate", card, ability: 0 });
    game.playerOne.activate(card, 0, { costs: [[trash]] });
    game.resolveChain();
    expect(game.might(card)).toBe(initial + 1);
    game.playerOne.expectFailure({ type: "activate", card, ability: 0, costs: [[trash]] });
  });

  it("spends a buff to ignore Wallop's base cost, but still charges enemy Deflect", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { hand: ["ogn-146-298"], board: [...runes(1), { cardId: "ogn-219-298", buff: 1 }] },
        p2: { board: [{ cardId: "ogn-013-298", ready: false }] },
      },
      fields,
    );
    const card = game.id("p1", "ogn-146-298"),
      buff = game.id("p1", "ogn-219-298", "board"),
      enemy = game.id("p2", "ogn-013-298");
    const action = { type: "play" as const, card, costs: [[buff]], targets: [[enemy]] };
    game.playerOne.expectFailure(action);
    expect(game.card(buff).buff).toBe(1);
    game.playerOne.power("ogn-126-298");
    game.act("p1", action);
    expect(game.card(buff).buff).toBe(0);
    game.resolveChain();
    expect(game.card(enemy).ready).toBe(true);
  });

  it("Kraken Hunter can spend three buffs to cover its base and Accelerate power", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-150-298"],
          board: [
            ...runes(4),
            ...["ogn-219-298", "ogn-049-298", "ogn-088-298"].map((cardId) => ({
              cardId,
              buff: 1,
            })),
          ],
        },
      },
      fields,
    );
    game.playerOne.energy(4);
    const card = game.id("p1", "ogn-150-298");
    const buffs = ["ogn-219-298", "ogn-049-298", "ogn-088-298"].map((id) =>
      game.id("p1", id, "board"),
    );
    const action = { type: "play" as const, card, accelerate: true, costs: [buffs] };
    game.playerOne.expectFailure({ ...action, costs: [buffs.slice(0, 2)] });
    game.act("p1", action);
    expect(game.card(card)).toMatchObject({ zone: "board", ready: true });
    expect(buffs.every((id) => !game.card(id).buff)).toBe(true);
  });

  it("Sett must spend his own buff and cannot repeat without another buff", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          board: [
            { cardId: "ogn-164-298", buff: 1 },
            { cardId: "ogn-219-298", buff: 1 },
          ],
        },
      },
      fields,
    );
    const card = game.id("p1", "ogn-164-298"),
      other = game.id("p1", "ogn-219-298", "board");
    const initial = game.might(card);
    game.playerOne.expectFailure({ type: "activate", card, ability: 0, costs: [[other]] });
    game.playerOne.activate(card, 0, { costs: [[card]] });
    game.resolveChain();
    expect(game.might(card)).toBe(initial + 3);
    game.playerOne.expectFailure({ type: "activate", card, ability: 0, costs: [[card]] });
  });

  it("Cruel Patron requires a friendly unit and its death trigger resolves after entry", () => {
    const game = new RiftboundTestEngine(
      { p1: { hand: ["ogn-208-298"], board: [...runes(4), { cardId: "ogn-096-298" }] } },
      fields,
    );
    game.playerOne.energy(4);
    const card = game.id("p1", "ogn-208-298"),
      victim = game.id("p1", "ogn-096-298");
    game.playerOne.expectFailure({ type: "play", card });
    game.playerOne.play(card, { costs: [[victim]] });
    expect(game.card(card).zone).toBe("board");
    expect(game.card(victim).zone).toBe("trash");
    expect(game.playerOne.state.hand).toHaveLength(0);
    game.resolveChain();
    expect(game.playerOne.state.hand).toHaveLength(1);
  });

  it("a replacement death still pays Cruel Patron's kill cost", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogs-020-024", "ogn-208-298"],
          board: [...runes(8), { cardId: "ogn-219-298", location: "battlefield:0", damage: 1 }],
        },
      },
      fields,
    );
    const victim = game.id("p1", "ogn-219-298", "board");
    game.playerOne.energy(4);
    game.playerOne.play(game.id("p1", "ogs-020-024"), { targets: [[victim]] });
    game.resolveChain();
    game.playerOne.energy(4);
    game.playerOne.play(game.id("p1", "ogn-208-298"), { costs: [[victim]] });
    expect(game.card(victim)).toMatchObject({
      zone: "board",
      location: "p1:base",
      ready: false,
      damage: 0,
    });
    expect(game.card(game.id("p1", "ogn-208-298")).zone).toBe("board");
  });

  it("Malzahar may exhaust and sacrifice himself for immediate resources", () => {
    const game = new RiftboundTestEngine({ p1: { board: [{ cardId: "ogn-113-298" }] } }, fields);
    const card = game.id("p1", "ogn-113-298");
    game.playerOne.activate(card, 0, { costs: [[card]] });
    expect(game.card(card).zone).toBe("trash");
    expect(game.playerOne.state.power.universal).toBe(2);
    expect(game.state.chain).toHaveLength(0);
  });
});
