import { afterEach, expect, it, vi } from "vitest";
import * as definitions from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, might } from "./index.ts";

afterEach(() => vi.restoreAllMocks());
const maker = "sfd-095-221",
  enemy = "ogn-219-298";

function setup(cardId: string) {
  const original = definitions.getGameplayCard;
  vi.spyOn(definitions, "getGameplayCard").mockImplementation((id) =>
    id === maker
      ? {
          ...original(id),
          behavior: {
            effects: [],
            activated: [
              { effects: [{ type: "createUnit", cardId }] },
              {
                targets: [{ kind: "unit", relation: "friendly" }],
                effects: [{ type: "return", to: { target: 0 } }],
              },
            ],
          },
        }
      : original(id),
  );
  return new RiftboundTestEngine({
    p1: { board: [{ cardId: maker }] },
    p2: { board: [{ cardId: enemy, ready: false }] },
  });
}
function activate(game: RiftboundTestEngine) {
  game.playerOne.activate(game.id("p1", maker), 0);
  game.settle({ triggerOrder: "listed" });
}

it("created Firebrand Raider enters ready without readying enemy units and can return to hand", () => {
  const raider = "rad-019-167",
    game = setup(raider);
  activate(game);
  const id = game.id("p1", raider, "board");
  expect(game.card(id)).toMatchObject({ version: 0, ready: true, location: "p1:base" });
  expect(game.card(game.id("p2", enemy)).ready).toBe(false);
  game.act("p1", { type: "activate", card: game.id("p1", maker), ability: 1, targets: [[id]] });
  game.settle({ triggerOrder: "listed" });
  expect(game.state.players.p1.hand).toContain(id);
});
it("creating Entrenched Boar offers its ready entry replacement and enforces the chosen movement restriction", () => {
  const boar = "rad-026-167",
    game = setup(boar);
  for (const accept of [false, true]) {
    activate(game);
    const prompt = game.state.prompt;
    if (prompt?.type !== "cards" || prompt.reason !== "readyEntry")
      throw new Error("Expected Boar entry choice");
    const [id] = prompt.options;
    game.act("p1", { type: "chooseCards", cards: accept ? [id] : [] });
    game.settle({ triggerOrder: "listed" });
    expect(game.card(id).ready).toBe(accept);
    expect(!!game.card(id).cannotMoveThisTurn).toBe(accept);
    if (accept)
      game.playerOne.expectFailure({ type: "move", cards: [id], destination: "battlefield:0" });
  }
  expect(game.ids("p1", boar, "board")).toHaveLength(2);
});
it("creating Baron Nashor keeps the available battlefields and applies his Might aura", () => {
  const baron = "unl-147-219",
    game = setup(baron);
  activate(game);
  activate(game);
  expect(game.state.battlefields).toHaveLength(2);
  const ids = game.ids("p1", baron, "board");
  expect(ids).toHaveLength(2);
  for (const id of ids) {
    expect(game.card(id).location).toBe("p1:base");
    expect(might(game.state, game.card(id))).toBe(definitions.getGameplayCard(baron).might! + 2);
  }
});
