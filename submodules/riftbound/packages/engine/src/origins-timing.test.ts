import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, might } from "./index.ts";
import type { PlayerFixture } from "./index.ts";
const guard = "ogn-219-298",
  mage = "ogs-014-024",
  vi = "ogn-036-298",
  consult = "ogn-083-298";
const rune = "ogn-126-298";
const fields = ["ogn-280-298", "ogn-280-298"];
function setup(p1: PlayerFixture = {}, p2: PlayerFixture = {}) {
  const resources = () => Array.from({ length: 8 }, () => ({ cardId: rune }));
  return new RiftboundTestEngine(
    {
      p1: { ...p1, board: [...resources(), ...(p1.board ?? [])] },
      p2: { ...p2, board: [...resources(), ...(p2.board ?? [])] },
    },
    fields,
  );
}
// Origins FAQ questions 24–27, checked against Core 145.2, 317, 376–381, 813.
// https://playriftbound.com/en-us/news/rules-and-releases/riftbound-origins-faq/
// https://cmsassets.rgpub.io/sanity/files/dsfx7636/news_live/5c7946f7c3b8c6e0faff85ab6dadc6d2e721ea94.pdf
describe("Origins FAQ: ability and ending-phase timing", () => {
  it("a Standard Move spends the exhaustion needed by a unit's Reaction ability", () => {
    const game = setup(
      { board: [{ cardId: mage }] },
      { board: [{ cardId: guard, location: "battlefield:0" }] },
    );
    const id = game.id("p1", mage, "board");
    game.act("p1", { type: "move", cards: [id], destination: "battlefield:0" });
    expect(game.state.showdown?.combat).toBe(true);
    expect(game.state.cards[id].ready).toBe(false);
    const before = game.state;
    expect(game.attempt("p1", { type: "activate", card: id, ability: 0 }).ok).toBe(false);
    expect(game.state).toEqual(before);
  });
  it("a ready defending unit can exhaust for its Reaction ability in combat only once", () => {
    const game = setup(
      { board: [{ cardId: mage, location: "battlefield:0" }] },
      { board: [{ cardId: guard }] },
    );
    const id = game.id("p1", mage, "board");
    game.act("p1", { type: "endTurn" });
    game.act("p2", {
      type: "move",
      cards: [game.id("p2", guard, "board")],
      destination: "battlefield:0",
    });
    game.pass();
    expect(game.state.cards[id].ready).toBe(true);
    game.act("p1", { type: "activate", card: id, ability: 0 });
    expect(game.state.cards[id].ready).toBe(false);
    expect(game.state.players.p1.spellEnergy).toBe(2);
    expect(game.state.chain).toHaveLength(0);
    expect(game.state.showdown?.combat).toBe(true);
    expect(game.attempt("p1", { type: "activate", card: id, ability: 0 }).ok).toBe(false);
  });
  it("readiness does not let a defending unit use an ordinary activated ability in combat", () => {
    const lee = "ogn-078-298";
    const game = setup(
      { board: [{ cardId: lee, location: "battlefield:0" }] },
      { board: [{ cardId: guard }] },
    );
    const id = game.id("p1", lee, "board");
    game.act("p1", { type: "endTurn" });
    game.act("p2", {
      type: "move",
      cards: [game.id("p2", guard, "board")],
      destination: "battlefield:0",
    });
    game.pass();
    const before = game.state;
    expect(game.attempt("p1", { type: "activate", card: id, ability: 0 }).ok).toBe(false);
    expect(game.state).toEqual(before);
    expect(game.state.cards[id]).toMatchObject({ ready: true, buff: 0 });
  });
  it("Vi can recycle repeatedly in an open own Main Phase, but not on the resulting chain or in combat", () => {
    const game = setup(
      { board: [{ cardId: vi }], trash: [guard, guard, guard] },
      { board: [{ cardId: guard, location: "battlefield:0" }] },
    );
    const id = game.id("p1", vi, "board"),
      trash = game.ids("p1", guard, "trash");
    const printedMight = might(game.state, game.state.cards[id]);
    const activate = (payment: string) => ({
      type: "activate" as const,
      card: id,
      ability: 0,
      costs: [[payment]],
    });
    game.act("p1", activate(trash[0]));
    expect(game.state.cards[trash[0]].zone).toBe("deck");
    expect(might(game.state, game.state.cards[id])).toBe(printedMight);
    expect(game.attempt("p1", activate(trash[1])).ok).toBe(false);
    game.resolveChain();
    game.act("p1", activate(trash[1]));
    game.resolveChain();
    expect(might(game.state, game.state.cards[id])).toBe(printedMight + 2);
    expect(game.state.cards[id].ready).toBe(true);
    game.act("p1", { type: "move", cards: [id], destination: "battlefield:0" });
    const before = game.state;
    expect(game.attempt("p1", activate(trash[2])).ok).toBe(false);
    expect(game.state).toEqual(before);
    expect(game.state.cards[trash[2]].zone).toBe("trash");
  });
  it("Vi cannot activate during the opponent's turn even when she has priority and recycling fuel", () => {
    const game = setup({ board: [{ cardId: vi }], trash: [guard] }, { hand: [consult] });
    const id = game.id("p1", vi, "board"),
      payment = game.id("p1", guard, "trash");
    game.act("p1", { type: "endTurn" });
    game.energy("p2", 4);
    game.act("p2", { type: "play", card: game.id("p2", consult) });
    game.pass();
    expect(game.state.priority).toBe("p1");
    const before = game.state;
    expect(
      game.attempt("p1", { type: "activate", card: id, ability: 0, costs: [[payment]] }).ok,
    ).toBe(false);
    expect(game.state).toEqual(before);
  });
  it.each(["ogn-257-298", "ogn-247-298"])(
    "legend %s follows its own timing keyword on an opponent's chain",
    (legend) => {
      const game = setup({ legend, board: [{ cardId: guard }] }, { hand: [consult] });
      const id = game.id("p1", legend),
        target = game.id("p1", guard, "board");
      game.act("p1", { type: "endTurn" });
      game.energy("p2", 4);
      game.act("p2", { type: "play", card: game.id("p2", consult) });
      game.pass();
      game.energy("p1", 1);
      const before = game.state;
      const action = {
        type: "activate" as const,
        card: id,
        ability: 0,
        targets: legend === "ogn-257-298" ? [[target]] : [],
      };
      if (legend === "ogn-257-298") {
        expect(game.attempt("p1", action).ok).toBe(false);
        expect(game.state).toEqual(before);
      } else {
        game.act("p1", action);
        expect(game.state.cards[id].ready).toBe(false);
        expect(game.state.players.p1.spellPower?.universal).toBe(1);
        expect(game.state.chain).toEqual(before.chain);
      }
    },
  );
  it("an end-turn declaration without triggers supplies no opponent Reaction window", () => {
    const game = setup({ hand: [consult] });
    const id = game.id("p1", consult, "hand");
    game.energy("p1", 4);
    game.act("p1", { type: "endTurn" });
    expect(game.state).toMatchObject({
      turnPlayer: "p2",
      phase: "main",
      priority: "p2",
      chain: [],
    });
    const before = game.state;
    expect(game.attempt("p1", { type: "play", card: id }).ok).toBe(false);
    expect(game.state).toEqual(before);
  });
  it("Dark Child's end trigger permits an opponent Reaction before the turn changes", () => {
    const game = setup({ legend: "ogs-017-024" }, { hand: [consult] });
    game.energy("p1", 2);
    const runes = game.ids("p1", rune, "board").filter((id) => !game.state.cards[id].ready);
    game.act("p1", { type: "endTurn" });
    game.act("p1", { type: "chooseTargets", targets: [runes] });
    game.pass();
    expect(game.state).toMatchObject({ phase: "end", turnPlayer: "p1", priority: "p2" });
    game.energy("p2", 4);
    const id = game.id("p2", consult, "hand");
    game.act("p2", { type: "play", card: id });
    expect(game.state.chain).toHaveLength(2);
    expect(game.state.cards[runes[0]].ready).toBe(false);
    game.resolveChain();
    expect(game.state.cards[id].zone).toBe("trash");
    expect(game.state.players.p2.hand).toHaveLength(3); // Consult the Past's two cards, then the next turn's draw.
    expect(runes.every((id) => game.state.cards[id].ready)).toBe(true);
    expect(game.state).toMatchObject({ phase: "main", turnPlayer: "p2", chain: [] });
  });
});
