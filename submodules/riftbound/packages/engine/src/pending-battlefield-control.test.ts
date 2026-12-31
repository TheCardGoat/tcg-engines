import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, applyAction } from "./index.ts";
import type { PlayerFixture, PlayerId } from "./index.ts";

const patron = "ogn-208-298",
  recruit = "ogn-271-298",
  guard = "ogn-219-298",
  hook = "ogn-242-298",
  shift = "sfd-200-221",
  watcher = "ogn-116-298",
  mixologist = "sfd-165-221",
  eligible = "ogn-068-298",
  vengeance = "ogn-229-298";
const runes = {
  fury: "ogn-007-298",
  calm: "ogn-042-298",
  mind: "ogn-089-298",
  body: "ogn-126-298",
  chaos: "ogn-166-298",
  order: "ogn-214-298",
};
function settle(game: RiftboundTestEngine) {
  for (let i = 0; i < 100; i++) {
    const state = game.state;
    if (state.prompt || !state.chain.length) return;
    game.pass();
  }
  throw new Error("Unsettled chain");
}
function setup(player: PlayerId, fixture: PlayerFixture, opposing: PlayerFixture = {}) {
  const resources = () =>
    Object.values(runes).flatMap((cardId) => Array.from({ length: 6 }, () => ({ cardId })));
  const own = { ...fixture, board: [...resources(), ...(fixture.board ?? [])] },
    enemy = { ...opposing, board: [...resources(), ...(opposing.board ?? [])] },
    game = new RiftboundTestEngine(
      player === "p1" ? { p1: own, p2: enemy } : { p1: enemy, p2: own },
      ["ogn-297-298", "ogn-297-298"],
    );
  if (player === "p2") game.act("p1", { type: "endTurn" });
  expect(game.state.battlefields[0].controller).toBe(player);
  return game;
}
function fund(game: RiftboundTestEngine, player: PlayerId, cardId: string) {
  const cost = getGameplayCard(cardId).cost;
  game.energy(player, cost.energy);
  for (const domain of cost.domains.slice(0, cost.power)) game.power(player, runes[domain]);
  if (cost.power > cost.domains.length)
    game.power(player, runes.order, cost.power - cost.domains.length);
}
function resumeAtBattlefield(game: RiftboundTestEngine, player: PlayerId, card: string) {
  expect(game.state.battlefields[0].controller).toBe(player);
  expect(game.state.showdown).toBeUndefined();
  expect(game.state.prompt).toMatchObject({ type: "finalizePlay", player });
  const action = { type: "play" as const, card, location: "battlefield:0" as const };
  const resumed = applyAction(JSON.parse(JSON.stringify(game.state)), player, action);
  expect(resumed.ok).toBe(true);
  game.act(player, action);
  expect(resumed.state).toEqual(game.state);
  settle(game);
  expect(game.state.cards[card]).toMatchObject({
    zone: "board",
    controller: player,
    location: "battlefield:0",
    ready: false,
  });
  expect(game.state.battlefields[0].controller).toBe(player);
  expect(game.state.showdown).toBeUndefined();
}

// Unleashed FAQ: "open state" examples; current Core Rules take precedence.
// https://playriftbound.com/en-us/news/rules-and-releases/unleashed-rules-faq-and-clarifications/
describe("battlefield control during pending plays", () => {
  it.each(["p1", "p2"] as const)(
    "%s can sacrifice the last Recruit to finalize Cruel Patron at that battlefield",
    (player) => {
      const game = setup(player, {
          hand: [patron],
          board: [{ cardId: recruit, location: "battlefield:0" }],
        }),
        victim = game.id(player, recruit, "board"),
        card = game.id(player, patron, "hand");
      fund(game, player, patron);
      const action = {
        type: "play" as const,
        card,
        location: "battlefield:0" as const,
        costs: [[victim]],
      };
      const resumed = applyAction(JSON.parse(JSON.stringify(game.state)), player, action);
      game.act(player, action);
      expect(resumed.state).toEqual(game.state);
      expect(game.state.cards[victim].zone).toBe("removed"); // Recruit tokens cease to exist.
      expect(game.state.cards[card]).toMatchObject({ zone: "board", location: "battlefield:0" });
      expect(game.state.battlefields[0].controller).toBe(player);
      expect(game.state.showdown).toBeUndefined();
    },
  );
  it.each(["p1", "p2"] as const)(
    "%s retains control while Baited Hook kills the last unit, inspects, and queues its replacement",
    (player) => {
      const game = setup(player, {
          board: [{ cardId: hook }, { cardId: guard, location: "battlefield:0" }],
        }),
        victim = game.id(player, guard, "board");
      game.energy(player, 1);
      game.power(player, runes.order);
      game.act(player, {
        type: "activate",
        card: game.id(player, hook, "board"),
        ability: 0,
        targets: [[victim]],
      });
      settle(game);
      expect(game.state.cards[victim].zone).toBe("trash");
      expect(game.state.prompt).toMatchObject({ type: "inspectDeck", player });
      expect(game.state.battlefields[0].controller).toBe(player);
      const selected = game.state.players[player].deck[0];
      game.act(player, { type: "chooseCards", cards: [selected] });
      resumeAtBattlefield(game, player, selected);
    },
  );
  it.each(["p1", "p2"] as const)(
    "%s retains control while Arcane Shift banishes and queues the last Thousand-Tailed Watcher",
    (player) => {
      const opponent = player === "p1" ? "p2" : "p1",
        game = setup(
          player,
          { hand: [shift], board: [{ cardId: watcher, location: "battlefield:0" }] },
          { board: [{ cardId: guard, location: "battlefield:1" }] },
        ),
        card = game.id(player, watcher, "board"),
        version = game.state.cards[card].version;
      fund(game, player, shift);
      game.act(player, {
        type: "play",
        card: game.id(player, shift, "hand"),
        targets: [[card], [game.id(opponent, guard, "board")]],
      });
      settle(game);
      expect(game.state.cards[card]).toMatchObject({ zone: "chain" });
      expect(game.state.cards[card].version).toBeGreaterThan(version);
      expect(game.state.cards[game.id(player, shift, "banished")].zone).toBe("banished");
      resumeAtBattlefield(game, player, card);
    },
  );
  it.each(["p1", "p2"] as const)(
    "%s can revive to the battlefield where its last Glasc Mixologist died outside combat",
    (player) => {
      const game = setup(player, {
          hand: [vengeance],
          trash: [eligible],
          board: [{ cardId: mixologist, location: "battlefield:0" }],
        }),
        source = game.id(player, mixologist, "board"),
        selected = game.id(player, eligible, "trash");
      fund(game, player, vengeance);
      game.act(player, {
        type: "play",
        card: game.id(player, vengeance, "hand"),
        targets: [[source]],
      });
      settle(game);
      expect(game.state.cards[source].zone).toBe("trash");
      expect(game.state.prompt).toMatchObject({ type: "targets", player });
      expect(game.state.battlefields[0].controller).toBe(player);
      game.act(player, { type: "chooseTargets", targets: [[selected]] });
      settle(game);
      resumeAtBattlefield(game, player, selected);
    },
  );
  for (const player of ["p1", "p2"] as const)
    it.each(["declined", "no legal target"])(
      `${player} loses empty battlefield control once the Deathknell has %s`,
      (reason) => {
        const game = setup(player, {
            hand: [vengeance],
            trash: reason === "declined" ? [eligible] : [],
            board: [{ cardId: mixologist, location: "battlefield:0" }],
          }),
          source = game.id(player, mixologist, "board");
        fund(game, player, vengeance);
        game.act(player, {
          type: "play",
          card: game.id(player, vengeance, "hand"),
          targets: [[source]],
        });
        settle(game);
        if (reason === "declined") {
          expect(game.state.battlefields[0].controller).toBe(player);
          game.act(player, { type: "chooseTargets", targets: [], payCost: false });
        }
        expect(game.state.prompt).toBeUndefined();
        expect(game.state.chain).toEqual([]);
        expect(game.state.pendingPlays ?? []).toEqual([]);
        expect(game.state.battlefields[0].controller).toBeUndefined();
      },
    );
  it.each(["p1", "p2"] as const)(
    "%s retains control through Glasc Mixologist's combat Deathknell and replacement defender",
    (player) => {
      const opponent = player === "p1" ? "p2" : "p1",
        game = setup(
          player,
          { trash: [eligible], board: [{ cardId: mixologist, location: "battlefield:0" }] },
          { board: [{ cardId: guard, buff: 2 }] },
        ),
        selected = game.id(player, eligible, "trash");
      game.act(player, { type: "endTurn" });
      game.act(opponent, {
        type: "move",
        cards: [game.id(opponent, guard, "board")],
        destination: "battlefield:0",
      });
      game.pass();
      game.pass();
      for (let i = 0; i < 2; i++) {
        const prompt = game.state.prompt;
        if (prompt?.type !== "damage") throw new Error("Missing combat damage assignment");
        game.act(prompt.player, { type: "assignDamage", order: prompt.targets });
      }
      expect(game.state.cards[game.id(player, mixologist, "trash")].zone).toBe("trash");
      expect(game.state.showdown).toMatchObject({ combat: true, defender: player });
      expect(game.state.battlefields[0].controller).toBe(player);
      game.act(player, { type: "chooseTargets", targets: [[selected]] });
      settle(game);
      expect(game.state.prompt).toMatchObject({ type: "finalizePlay", player });
      const resumed = applyAction(JSON.parse(JSON.stringify(game.state)), player, {
        type: "play",
        card: selected,
        location: "battlefield:0",
      });
      game.act(player, { type: "play", card: selected, location: "battlefield:0" });
      expect(resumed.state).toEqual(game.state);
      settle(game);
      expect(game.state.cards[selected]).toMatchObject({
        zone: "board",
        location: "battlefield:0",
      });
      expect(game.state.battlefields[0].controller).toBe(player);
      expect(game.state.players[opponent].points).toBe(0);
    },
  );
});
