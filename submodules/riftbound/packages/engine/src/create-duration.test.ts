import { afterEach, expect, it, vi } from "vitest";
import * as definitions from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine } from "./index.ts";

afterEach(() => vi.restoreAllMocks());
const maker = "sfd-095-221",
  unit = "ogn-075-298",
  rune = "ogn-007-298";
function installMaker() {
  const original = definitions.getGameplayCard;
  vi.spyOn(definitions, "getGameplayCard").mockImplementation((id) =>
    id === maker
      ? {
          ...original(id),
          behavior: {
            effects: [],
            activated: [
              { effects: [{ type: "createUnit", cardId: unit, duration: "turn" }] },
              { effects: [{ type: "createRune", cardId: rune, ready: true, duration: "turn" }] },
              {
                targets: [{ kind: "unit", relation: "friendly" }],
                effects: [{ type: "return", to: { target: 0 } }],
              },
              { effects: [{ type: "skipNextExpirationStep" }] },
              {
                timing: "reaction",
                effects: [{ type: "createRune", cardId: rune, ready: true, duration: "combat" }],
              },
            ],
          },
        }
      : original(id),
  );
}
function setup() {
  installMaker();
  return new RiftboundTestEngine({
    p1: {
      board: [{ cardId: maker }, { cardId: unit, location: "battlefield:0" }],
      deck: [unit, unit],
      runeDeck: [rune, rune],
    },
    p2: { deck: [unit, unit] },
  });
}
function activate(g: RiftboundTestEngine, ability: number) {
  g.playerOne.activate(g.id("p1", maker), ability);
  g.settle({ triggerOrder: "listed" });
  if (g.state.prompt?.type === "token") {
    g.act("p1", { type: "chooseLocation", location: "p1:base" });
    g.settle({ triggerOrder: "listed" });
  }
}
function end(g: RiftboundTestEngine) {
  g.asPlayer(g.state.turnPlayer).endTurn();
  g.settle({ triggerOrder: "listed" });
}
it("a temporary Tasty Faefolk survives skipped Expiration and then ceases without its Deathknell", () => {
  const g = setup(),
    original = g.id("p1", unit, "board");
  activate(g, 0);
  const temporary = g.ids("p1", unit, "board").find((id) => id !== original)!;
  activate(g, 3);
  end(g);
  expect(g.card(temporary).zone).toBe("board");
  end(g);
  expect(g.card(temporary).zone).toBe("removed");
  expect(g.card(original).zone).toBe("board");
  expect(g.state.events.filter((e) => e.card === temporary).map((e) => e.type)).toEqual([
    "unitCreated",
    "ceased",
  ]);
  expect(g.state.players.p1.trash).not.toContain(temporary);
});
it("expiration removes only the created copies from hand and rune deck after return and recycling", () => {
  const g = setup(),
    original = g.id("p1", unit, "board"),
    startingRunes = g.state.players.p1.runeDeck;
  activate(g, 0);
  const temporary = g.ids("p1", unit, "board").find((id) => id !== original)!;
  g.act("p1", { type: "activate", card: g.id("p1", maker), ability: 2, targets: [[temporary]] });
  g.settle({ triggerOrder: "listed" });
  activate(g, 1);
  const resource = g.id("p1", rune, "board");
  g.power("p1", rune);
  expect(g.state.players.p1.hand).toContain(temporary);
  expect(g.state.players.p1.runeDeck).toContain(resource);
  end(g);
  expect(g.state.players.p1.hand).not.toContain(temporary);
  expect(g.state.players.p1.runeDeck).toEqual(startingRunes);
  for (const id of [temporary, resource]) expect(g.card(id).zone).toBe("removed");
});

it("a combat-created rune lasts through Zaun Warrens and expires before Rengar attacks in the next combat", () => {
  installMaker();
  const attackerCard = "ogn-219-298",
    defenderCard = "ogn-044-298",
    rengar = "unl-120-219",
    body = "ogn-126-298";
  const game = new RiftboundTestEngine(
    {
      p1: { hand: [unit], board: [{ cardId: maker }, { cardId: attackerCard }] },
      p2: {
        hand: [rengar],
        board: [
          { cardId: defenderCard, location: "battlefield:0" },
          ...Array.from({ length: 5 }, () => ({ cardId: body })),
        ],
      },
    },
    ["ogn-298-298", "ogn-297-298"],
  );
  activate(game, 4);
  expect(game.ids("p1", rune, "board")).toHaveLength(0);
  const attacker = game.id("p1", attackerCard),
    defender = game.id("p2", defenderCard),
    hunter = game.id("p2", rengar);
  game.playerOne.move([attacker], "battlefield:0");
  game.pass();
  game.pass();
  game.playerOne.assignDamage([defender]);
  game.playerTwo.assignDamage([attacker]);
  expect(game.state.chain.at(-1)?.source.id).toBe("battlefield:0");
  game.playerOne.activate(game.id("p1", maker), 4);
  game.pass();
  game.pass();
  const temporary = game.id("p1", rune, "board");
  expect(game.state.chain.at(-1)?.source.id).toBe("battlefield:0");
  game.pass();
  game.energy("p2", 5);
  game.power("p2", body);
  game.act("p2", { type: "play", card: hunter, location: "battlefield:0" });
  game.resolveChain();
  expect(game.state.prompt).toMatchObject({ type: "cards", reason: "discard" });
  expect(game.card(temporary).zone).toBe("board");
  game.act("p1", { type: "chooseCards", cards: [game.id("p1", unit, "hand")] });
  expect(game.state.showdown).toMatchObject({ attacker: "p2", defender: "p1", combat: true });
  expect(game.card(temporary).zone).toBe("removed");
  expect(game.state.events.filter((e) => e.type === "ceased" && e.card === temporary)).toHaveLength(
    1,
  );
});
