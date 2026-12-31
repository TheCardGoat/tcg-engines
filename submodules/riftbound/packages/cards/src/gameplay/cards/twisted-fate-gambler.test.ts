import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import type { Domain } from "@tcg/riftbound-types";
import {
  RiftboundTestEngine,
  applyAction,
  suggestedActions,
  projectGame,
} from "../../../../engine/src/index.ts";
import type { PlayerId } from "../../../../engine/src/index.ts";
const fields = ["ogn-280-298", "ogn-297-298"];
const runeIds: Record<Domain, string> = {
  fury: "ogn-007-298",
  calm: "ogn-042-298",
  mind: "ogn-089-298",
  body: "ogn-126-298",
  chaos: "ogn-166-298",
  order: "ogn-214-298",
};
const resources = () =>
  Object.values(runeIds).flatMap((cardId) => Array.from({ length: 12 }, () => ({ cardId })));
function fund(game: RiftboundTestEngine, id: string, player: PlayerId = "p1") {
  const cost = getGameplayCard(id).cost;
  game.asPlayer(player).energy(cost.energy);
  if (cost.power) game.asPlayer(player).power(runeIds[cost.domains[0]], cost.power);
}
function play(
  game: RiftboundTestEngine,
  id: string,
  targets: string[][] = [],
  player: PlayerId = "p1",
) {
  fund(game, id, player);
  game.asPlayer(player).play(game.id(player, id, "hand"), { targets });
}

const fate = "ogn-200-298";
const vanguard = "ogn-219-298",
  braum = "ogn-049-298";
function basic(domain: Domain, hand: string[] = []) {
  return new RiftboundTestEngine(
    {
      p1: {
        hand,
        runeDeck: [runeIds[domain], runeIds.chaos],
        board: [...resources(), { cardId: fate }],
      },
      p2: {
        hand: ["ogn-104-298", "ogs-011-024"],
        board: [
          ...resources(),
          { cardId: vanguard, location: "battlefield:0" },
          { cardId: braum, location: "battlefield:0" },
          { cardId: "ogn-044-298", location: "battlefield:1" },
          { cardId: "ogn-088-298" },
        ],
      },
    },
    fields,
  );
}
function attack(game: RiftboundTestEngine) {
  const id = game.id("p1", fate);
  game.playerOne.move([id], "battlefield:0");
  return id;
}
function choose(game: RiftboundTestEngine, id = game.id("p2", vanguard, "board")) {
  game.playerOne.chooseTargets([[id]]);
  return id;
}
describe("Twisted Fate, Gambler rune-domain reflexive abilities", () => {
  it("a Reaction resolves between Twisted Fate revealing Mind and its reflexive draw", () => {
    const game = basic("mind", ["ogn-095-298"]);
    attack(game);
    game.pass();
    game.pass();
    expect(game.state.players.p1.hand).toHaveLength(1);
    expect(game.state.events.some((e) => e.type === "revealed")).toBe(true);
    play(game, "ogn-095-298", [[game.id("p2", vanguard, "board")]]);
    game.pass();
    game.pass();
    expect(game.state.players.p1.hand).toHaveLength(1);
    expect(game.state.chain).toHaveLength(1);
    game.settle({ triggerOrder: "listed" });
    expect(game.state.players.p1.hand).toHaveLength(2);
  });
  it("reveals and bottom-recycles Mind before putting a separate draw ability on the chain", () => {
    const game = basic("mind"),
      before = game.playerOne.state.runeDeck;
    attack(game);
    expect(game.state.chain).toHaveLength(1);
    expect(game.state.chain[0].targets).toEqual([]);
    expect(game.state.events.some((e) => e.type === "revealed")).toBe(false);
    game.pass();
    game.pass();
    expect(game.playerOne.state.runeDeck).toEqual([before[1], before[0]]);
    expect(game.state.chain).toHaveLength(1);
    expect(game.state.chain[0].ability.effects).toEqual([{ type: "draw", amount: 1 }]);
    expect(game.playerOne.state.deck).toHaveLength(20);
    const view = projectGame(game.state, "p2");
    expect(view.events.filter((e) => e.type === "revealed")).toEqual([
      expect.objectContaining({ card: before[0], cardId: runeIds.mind, player: "p1" }),
    ]);
    expect(JSON.stringify(view)).not.toContain(JSON.stringify(before[1]));
    game.settle({ triggerOrder: "listed" });
    expect(game.state.players.p1.deck).toHaveLength(19);
    expect(game.state.events.filter((e) => e.type === "recycled")).toHaveLength(1);
    expect(game.playerOne.state.runeDeck).toHaveLength(2);
  });
  it("Fury targets one enemy here, dealing 2 to it and 1 to each other enemy here", () => {
    const game = basic("fury"),
      tf = attack(game);
    game.settle({ triggerOrder: "listed" });
    const primary = game.id("p2", vanguard, "board"),
      other = game.id("p2", braum);
    expect(game.state.prompt).toMatchObject({ type: "targets", candidates: [[primary, other]] });
    expect(game.playerOne.state.runeDeck.map((id) => game.card(id).cardId)).toEqual([
      runeIds.chaos,
      runeIds.fury,
    ]);
    choose(game);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(primary).damage).toBe(2);
    expect(game.card(other).damage).toBe(1);
    for (const id of [tf, game.id("p2", "ogn-044-298"), game.id("p2", "ogn-088-298")])
      expect(game.card(id).damage).toBe(0);
    expect(game.playerOne.state.deck).toHaveLength(20);
  });
  it("Order can stun an enemy in base or at another battlefield", () => {
    const game = basic("order");
    attack(game);
    game.settle({ triggerOrder: "listed" });
    const target = game.id("p2", "ogn-088-298"),
      elsewhere = game.id("p2", "ogn-044-298");
    const prompt = game.state.prompt;
    if (prompt?.type !== "targets") throw new Error("Expected Order target choice");
    expect(prompt.candidates[0]).toEqual(expect.arrayContaining([target, elsewhere]));
    game.playerOne.expectFailure({ type: "chooseTargets", targets: [[game.id("p1", fate)]] });
    choose(game, target);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(target).stunned).toBe(true);
    expect(game.card(elsewhere).stunned).toBe(false);
    expect(game.playerOne.state.deck).toHaveLength(20);
  });
  it.each(["calm", "body", "chaos"] as const)(
    "recycles %s without inventing a listed mode",
    (domain) => {
      const game = basic(domain),
        before = game.playerOne.state.runeDeck;
      attack(game);
      game.settle({ triggerOrder: "listed" });
      expect(game.playerOne.state.runeDeck).toEqual([before[1], before[0]]);
      expect(game.state.chain).toHaveLength(0);
      expect(game.state.prompt).toBeUndefined();
      expect(game.playerOne.state.deck).toHaveLength(20);
      expect(game.state.events.filter((e) => e.type === "damage" || e.type === "stunned")).toEqual(
        [],
      );
    },
  );
  it("an empty rune deck neither reveals nor recycles nor creates a mode", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { runeDeck: [], board: [{ cardId: fate }] },
        p2: { board: [{ cardId: vanguard, location: "battlefield:0" }] },
      },
      fields,
    );
    attack(game);
    game.settle({ triggerOrder: "listed" });
    expect(game.state.chain).toHaveLength(0);
    expect(game.state.prompt).toBeUndefined();
    expect(game.playerOne.state.deck).toHaveLength(20);
    expect(game.state.events.filter((e) => e.type === "revealed" || e.type === "recycled")).toEqual(
      [],
    );
  });
  it("a lone rune remains in the rune deck and still supplies its domain", () => {
    const game = new RiftboundTestEngine(
        {
          p1: { runeDeck: [runeIds.mind], board: [{ cardId: fate }] },
          p2: { board: [{ cardId: vanguard, location: "battlefield:0" }] },
        },
        fields,
      ),
      before = game.playerOne.state.runeDeck;
    attack(game);
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.runeDeck).toEqual(before);
    expect(game.playerOne.state.deck).toHaveLength(19);
  });
  it("uses the rune actually on top when the attack trigger resolves", () => {
    const game = basic("mind", ["ogn-104-298"]);
    attack(game);
    // Returning a friendly unit channels the original top rune before the attack trigger resolves.
    const tf = game.id("p1", fate);
    play(game, "ogn-104-298", [[tf]]);
    game.settle({ triggerOrder: "listed" });
    const revealed = game.state.events.filter((e) => e.type === "revealed");
    expect(revealed).toEqual([expect.objectContaining({ cardId: runeIds.chaos })]);
    expect(game.playerOne.state.deck).toHaveLength(20);
    expect(game.card(tf).zone).toBe("hand");
  });
  it("Order still resolves after its source returns to hand", () => {
    const game = basic("order", ["ogn-104-298"]),
      tf = attack(game);
    game.settle({ triggerOrder: "listed" });
    const target = choose(game);
    play(game, "ogn-104-298", [[tf]]);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(tf).zone).toBe("hand");
    expect(game.card(target).stunned).toBe(true);
  });
  it("Fury revalidates here after the source moves away", () => {
    const game = basic("fury", ["ogs-011-024"]),
      tf = attack(game);
    game.settle({ triggerOrder: "listed" });
    choose(game);
    play(game, "ogs-011-024", [[tf]]);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(tf).location).toBe("p1:base");
    expect(game.state.events.filter((e) => e.type === "damage")).toEqual([]);
  });
  it("Fury cannot finalize without an enemy at the source's current location", () => {
    const game = basic("fury", ["ogs-011-024"]),
      tf = attack(game);
    play(game, "ogs-011-024", [[tf]]);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(tf).location).toBe("p1:base");
    expect(game.state.chain).toHaveLength(0);
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.events.filter((e) => e.type === "revealed")).toEqual([
      expect.objectContaining({ cardId: runeIds.fury }),
    ]);
  });
  it("removing Fury's primary target does not prevent damage to the remaining enemies here", () => {
    const game = basic("fury");
    attack(game);
    game.settle({ triggerOrder: "listed" });
    const primary = choose(game);
    game.pass();
    play(game, "ogn-104-298", [[primary]], "p2");
    game.settle({ triggerOrder: "listed" });
    expect(game.card(primary).zone).toBe("hand");
    expect(game.card(game.id("p2", braum)).damage).toBe(1);
    expect(game.state.events.filter((e) => e.type === "damage")).toHaveLength(1);
  });
  it("applies ability damage bonuses once per recipient, without doubling the primary's damage", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { runeDeck: [runeIds.fury], legend: "ogs-001-024", board: [{ cardId: fate }] },
        p2: {
          board: [
            { cardId: vanguard, location: "battlefield:0" },
            { cardId: braum, location: "battlefield:0" },
          ],
        },
      },
      ["ogn-296-298", fields[1]],
    );
    attack(game);
    game.settle({ triggerOrder: "listed" });
    choose(game);
    game.settle({ triggerOrder: "listed" });
    const damage = game.state.events.filter((e) => e.type === "damage");
    expect(damage.map((e) => e.amount)).toEqual([4, 3]); // Annie + Void Gate on each recipient
    expect(game.card(game.id("p2", vanguard, "trash")).zone).toBe("trash");
    expect(game.card(game.id("p2", braum)).damage).toBe(3);
  });
  it.each([true, false])(
    "pays Deflect only for the chosen unit and can decline that payment (%s)",
    (payCost) => {
      const game = new RiftboundTestEngine(
        {
          p1: { runeDeck: [runeIds.fury], board: [...resources(), { cardId: fate }] },
          p2: {
            board: [
              { cardId: "ogn-013-298", location: "battlefield:0" },
              { cardId: "ogn-013-298", location: "battlefield:0" },
            ],
          },
        },
        fields,
      );
      attack(game);
      game.settle({ triggerOrder: "listed" });
      const [primary, other] = game.ids("p2", "ogn-013-298");
      game.playerOne.expectFailure({ type: "chooseTargets", targets: [[primary]] });
      if (payCost) game.playerOne.power(runeIds.calm, 1);
      game.playerOne.chooseTargets([[primary]], { payCost });
      game.settle({ triggerOrder: "listed" });
      expect(game.card(primary).zone).toBe(payCost ? "trash" : "board");
      expect(game.card(other).damage).toBe(payCost ? 1 : 0);
      expect(game.playerOne.state.power.calm ?? 0).toBe(0);
    },
  );
  it("each attacking copy reveals the next rune and creates its own matching ability", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          runeDeck: [runeIds.mind, runeIds.order],
          board: [{ cardId: fate }, { cardId: fate }],
        },
        p2: { board: [{ cardId: vanguard, location: "battlefield:0" }] },
      },
      fields,
    );
    game.playerOne.move(game.ids("p1", fate), "battlefield:0");
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.deck).toHaveLength(19);
    expect(game.state.events.filter((e) => e.type === "revealed").map((e) => e.cardId)).toEqual([
      runeIds.mind,
      runeIds.order,
    ]);
    choose(game);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(game.id("p2", vanguard, "board")).stunned).toBe(true);
    expect(game.playerOne.state.runeDeck.map((id) => game.card(id).cardId)).toEqual([
      runeIds.mind,
      runeIds.order,
    ]);
  });
  it("continues the revealed Fury mode identically after JSON serialization", () => {
    const game = basic("fury");
    attack(game);
    game.settle({ triggerOrder: "listed" });
    const snapshot = JSON.parse(JSON.stringify(game.state));
    const action = {
      type: "chooseTargets" as const,
      targets: [[game.id("p2", vanguard, "board")]],
    };
    expect([...suggestedActions(game.state, "p1")]).toContainEqual(expect.objectContaining(action));
    game.act("p1", action);
    expect(JSON.parse(JSON.stringify(applyAction(snapshot, "p1", action)))).toEqual(
      JSON.parse(JSON.stringify({ ok: true, state: game.state })),
    );
    game.settle({ triggerOrder: "listed" });
    expect(game.card(game.id("p2", braum)).damage).toBe(1);
  });
});
