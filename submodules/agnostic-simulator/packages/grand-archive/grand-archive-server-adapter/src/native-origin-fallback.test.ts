import { expect, it } from "vitest";
import { fireball, spiritOfFire } from "@tcg/grand-archive-cards";
import type { GrandArchiveCard, GrandArchiveExecutableAbility } from "@tcg/grand-archive-types";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import { GrandArchiveMatchRuntime } from "@tcg/grand-archive-engine/simulator";
import { buildInteractionSubmission, INTERACTION_PROTOCOL_VERSION } from "@tcg/protocol";
import { grandArchiveCardActionId, grandArchivePreviewView } from "./interaction-preview.ts";
import { GrandArchiveServerEngine } from "./server-engine.ts";

it("previews and submits repeated mode counts after choosing a variable", () => {
  if (fireball.layout.kind !== "single-faced") throw new Error("Expected face");
  const card: GrandArchiveCard<GrandArchiveExecutableAbility> = {
    ...fireball,
    canonicalId: "late-repeated-modes",
    slug: "late-repeated-modes",
    layout: {
      kind: "single-faced",
      face: {
        ...fireball.layout.face,
        id: "late-repeated-modes:face:default",
        catalogId: "late-repeated-modes",
        cost: { kind: "reserve", amount: 0 },
        abilities: [
          {
            id: "late-repeated-modes-a1",
            kind: "card-resolution",
            text: "Choose X, then choose two modes, repeating allowed.",
            variables: [{ kind: "chosen", symbol: "X", minimum: 0, maximum: 2 }],
            modes: {
              declared: "announcement",
              choose: { kind: "exactly", amount: 2 },
              allowRepeat: true,
              modes: [
                { id: "one", text: "First mode", effect: { kind: "no-op" } },
                { id: "two", text: "Second mode", effect: { kind: "no-op" } },
              ],
            },
            effect: { kind: "no-op" },
          },
        ],
      },
    },
  };
  const game = GrandArchiveTestEngine.startFixture({
    playerOne: { id: "p1", champion: spiritOfFire, zones: { hand: [card] } },
    playerTwo: { id: "p2", champion: spiritOfFire },
  });
  const server = new GrandArchiveServerEngine(
    game.program,
    new GrandArchiveMatchRuntime(game.program, game.state),
  );
  const cardId = game.player("p1").card(card).objectId;
  const request = {
    protocolVersion: INTERACTION_PROTOCOL_VERSION,
    stateVersion: server.getStateID(),
    actionId: grandArchiveCardActionId({ move: "activate-card", cardId }),
  } as const;
  expect(server.previewInteraction("p1", { ...request, values: {} }).status).toBe("incomplete");
  const prefix = server.previewInteraction("p1", { ...request, values: { "variable:X": 1 } });
  expect(prefix.status).toBe("incomplete");
  if (prefix.status === "unavailable") throw new Error(prefix.message);
  expect(prefix.action.inputs.find((input) => input.id === "modes")).toMatchObject({
    kind: "entity-allocation",
    totalMin: 2,
    totalMax: 2,
  });
  const values = { "variable:X": 1, modes: { one: 2 } };
  const ready = server.previewInteraction("p1", { ...request, values });
  expect(ready.status).toBe("ready");
  if (ready.status === "unavailable") throw new Error(ready.message);
  const result = server.submitInteraction(
    "p1",
    buildInteractionSubmission({
      view: grandArchivePreviewView("p1", ready),
      action: ready.action,
      values,
    }),
    { gameId: "late-native-repeated-modes", sourceAuthority: "server" },
  );
  expect(result.success, JSON.stringify(result)).toBe(true);
  expect(server.runtime.state.stack.at(-1)?.selectedModeIds).toEqual(["one", "one"]);
});
