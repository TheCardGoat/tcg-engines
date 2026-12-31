import { expect, it, vi } from "vitest";
import {
  arisannaHerbalistProdigy,
  fastCure,
  gaiasBlessing,
  grayWolf,
  giantTortoise,
  polarisTwinklingCauldron,
  spiritOfFire,
  woodlandSquirrels,
} from "@tcg/grand-archive-cards";
import { GrandArchiveTestEngine } from "../testing/test-engine.ts";
import {
  restoreGrandArchiveMatchSnapshot,
  serializeGrandArchiveMatchSnapshot,
} from "../snapshot/snapshot.ts";
import { previewGrandArchiveCardActivation } from "./card-activation-preview.ts";
import * as random from "../game/random.ts";
import type { GrandArchiveCard, GrandArchiveAbilityDefinition } from "@tcg/grand-archive-types";

it.each([false, true])(
  "previews Polaris activation without sampling memory, Floating Memory=%s",
  (floating) => {
    const game = GrandArchiveTestEngine.startFixture({
      playerOne: {
        id: "p1",
        champion: spiritOfFire,
        lineage: [arisannaHerbalistProdigy],
        zones: {
          "material-deck": [polarisTwinklingCauldron],
          graveyard: [fastCure],
          memory: [woodlandSquirrels, grayWolf, giantTortoise],
        },
      },
      playerTwo: { id: "p2", champion: spiritOfFire },
    });
    const p = game.player("p1");
    const sourceId = p.card(polarisTwinklingCauldron).objectId;
    const floatingId = p.card(fastCure).objectId;
    const command = {
      move: "activate-card",
      cardId: sourceId,
      floatingMemoryCardIds: floating ? [floatingId] : [],
    } as const;
    const request = { playerId: p.id, expectedStateVersion: game.state.stateVersion, command };
    const before = structuredClone(game.state);
    const shuffle = vi.spyOn(random, "shuffleGrandArchiveObjects");
    let ready;
    try {
      const initial = previewGrandArchiveCardActivation(game.program, game.state, request);
      expect(initial.status).toBe(floating ? "ready" : "incomplete");
      if (!floating) {
        expect(initial.paymentSteps.at(-1)).toMatchObject({
          kind: "memory-payment",
          amount: 1,
          status: "missing",
        });
        expect(
          previewGrandArchiveCardActivation(game.program, game.state, {
            ...request,
            confirmedMemoryAmount: 2,
          }).status,
        ).toBe("invalid");
      }
      ready = previewGrandArchiveCardActivation(game.program, game.state, {
        ...request,
        confirmedMemoryAmount: floating ? undefined : 1,
      });
      expect(ready.status, JSON.stringify(ready)).toBe("ready");
      expect(
        previewGrandArchiveCardActivation(
          game.program,
          {
            ...game.state,
            random: { ...game.state.random, seed: 987654, cursor: 31 },
          },
          { ...request, confirmedMemoryAmount: floating ? undefined : 1 },
        ),
      ).toEqual(ready);
      for (const id of game.state.zones[p.id].memory)
        expect(JSON.stringify(ready)).not.toContain(id);
      expect(shuffle).not.toHaveBeenCalled();
      expect(game.state).toEqual(before);
      expect(
        previewGrandArchiveCardActivation(game.program, game.state, {
          ...request,
          playerId: game.player("p2").id,
        }).status,
      ).toBe("unavailable");
      expect(
        previewGrandArchiveCardActivation(game.program, game.state, {
          ...request,
          expectedStateVersion: game.state.stateVersion + 1,
        }).status,
      ).toBe("unavailable");
    } finally {
      shuffle.mockRestore();
    }
    if (ready.status !== "ready") throw new Error("Expected final command");
    const restored = GrandArchiveTestEngine.fromState(
      game.program,
      restoreGrandArchiveMatchSnapshot(
        game.program,
        JSON.parse(JSON.stringify(serializeGrandArchiveMatchSnapshot(game.state))),
      ),
    );
    for (const branch of [game, restored]) {
      branch.player("p1").execute(ready.command);
      expect(branch.state.zones[p.id].memory).toHaveLength(floating ? 3 : 2);
      expect(branch.state.objects[floatingId]?.zone).toBe(floating ? "banishment" : "graveyard");
      expect(branch.state.stack.at(-1)?.kind).toBe("card-activation");
      if (floating) expect(branch.state.random).toEqual(before.random);
      else expect(branch.state.random).not.toEqual(before.random);
      expect(branch.resolveStackUntilChoice()).toBe("stack-empty");
      expect(branch.state.objects[sourceId]?.zone).toBe("field");
      expect(branch.state.objects[sourceId]?.states.has("rested")).toBe(true);
    }
    expect(game.state).toEqual(restored.state);
  },
);

it("does not bypass an inactive resolution that memory payment can enable", () => {
  if (polarisTwinklingCauldron.layout.kind !== "single-faced") throw new Error("Expected face");
  const card: GrandArchiveCard<GrandArchiveAbilityDefinition> = {
    ...polarisTwinklingCauldron,
    layout: {
      kind: "single-faced",
      face: {
        ...polarisTwinklingCauldron.layout.face,
        abilities: [
          ...polarisTwinklingCauldron.layout.face.abilities,
          {
            id: "memoryObjectGuard-a1",
            kind: "card-resolution",
            text: "When memory is paid, require a new declaration.",
            restrictions: [
              {
                kind: "static",
                condition: {
                  kind: "compare",
                  comparison: {
                    left: {
                      kind: "count",
                      collection: { zones: ["banishment"], player: "controller" },
                    },
                    operator: "gte",
                    right: 1,
                  },
                },
              },
            ],
            variables: [{ kind: "chosen", symbol: "X", minimum: 1, maximum: 3 }],
            effect: { kind: "no-op" },
          },
        ],
      },
    },
  };
  const game = GrandArchiveTestEngine.startFixture({
    playerOne: {
      id: "p1",
      champion: spiritOfFire,
      lineage: [arisannaHerbalistProdigy],
      zones: {
        "material-deck": [card],
        memory: [woodlandSquirrels, grayWolf],
      },
    },
    playerTwo: { id: "p2", champion: spiritOfFire },
  });
  const before = structuredClone(game.state);
  const shuffle = vi.spyOn(random, "shuffleGrandArchiveObjects");
  try {
    expect(
      previewGrandArchiveCardActivation(game.program, game.state, {
        playerId: game.player("p1").id,
        expectedStateVersion: game.state.stateVersion,
        command: { move: "activate-card", cardId: game.player("p1").card(card).objectId },
        confirmedMemoryAmount: 1,
      }),
    ).toMatchObject({ status: "unavailable", message: expect.stringContaining("random memory") });
    expect(shuffle).not.toHaveBeenCalled();
    expect(game.state).toEqual(before);
  } finally {
    shuffle.mockRestore();
  }
});

it.each([
  ["p1", [0, 1]],
  ["p1", [1, 0]],
  ["p2", [0, 1]],
  ["p2", [1, 0]],
] as const)(
  "previews Gaia's replacement graveyard cost without charging printed memory for %s, order=%s",
  (actor, order) => {
    if (spiritOfFire.layout.kind !== "single-faced") throw new Error("Expected face");
    // Only the champion's enabled element is synthetic; Gaia and all payment cards are real.
    const champion: GrandArchiveCard<GrandArchiveAbilityDefinition> = {
      ...spiritOfFire,
      layout: {
        kind: "single-faced",
        face: { ...spiritOfFire.layout.face, elements: ["TERA"] },
      },
    };
    const zones = {
      "material-deck": [gaiasBlessing],
      graveyard: [woodlandSquirrels, woodlandSquirrels, grayWolf, grayWolf, fastCure],
      memory: [giantTortoise],
    };
    const game = GrandArchiveTestEngine.startFixture({
      playerOne: { id: "p1", champion, ...(actor === "p1" ? { zones } : {}) },
      playerTwo: { id: "p2", champion, ...(actor === "p2" ? { zones } : {}) },
      firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
    });
    const p = game.player(actor);
    const sourceId = p.card(gaiasBlessing).objectId;
    const selected = p
      .zone("graveyard")
      .slice(0, 4)
      .map((card) => card.objectId);
    const command = {
      move: "activate-card",
      cardId: sourceId,
      costPaymentOrders: [{ path: [], order }],
    } as const;
    const request = { playerId: p.id, expectedStateVersion: game.state.stateVersion, command };
    const before = structuredClone(game.state);
    const shuffle = vi.spyOn(random, "shuffleGrandArchiveObjects");
    let ready;
    try {
      expect(previewGrandArchiveCardActivation(game.program, game.state, request).status).toBe(
        "incomplete",
      );
      for (const bad of [
        selected.slice(1),
        [...selected.slice(1), p.card(fastCure).objectId],
        [selected[0]!, ...selected.slice(0, 3)],
      ]) {
        expect(
          previewGrandArchiveCardActivation(game.program, game.state, {
            ...request,
            command: { ...command, costSelections: [bad] },
          }).status,
        ).toBe("invalid");
      }
      ready = previewGrandArchiveCardActivation(game.program, game.state, {
        ...request,
        command: { ...command, costSelections: [selected] },
      });
      expect(ready.status, JSON.stringify(ready)).toBe("ready");
      expect(shuffle).not.toHaveBeenCalled();
      expect(game.state).toEqual(before);
    } finally {
      shuffle.mockRestore();
    }
    if (ready.status !== "ready") throw new Error("Expected final command");
    const restored = GrandArchiveTestEngine.fromState(
      game.program,
      restoreGrandArchiveMatchSnapshot(
        game.program,
        JSON.parse(JSON.stringify(serializeGrandArchiveMatchSnapshot(game.state))),
      ),
    );
    for (const branch of [game, restored]) {
      branch.player(actor).execute(ready.command);
      expect(branch.state.zones[p.id].memory).toEqual(before.zones[p.id].memory);
      expect(branch.state.random).toEqual(before.random);
      expect(branch.state.zones[p.id].banishment).toEqual(selected);
      expect(branch.resolveStackUntilChoice()).toBe("stack-empty");
      expect(branch.state.objects[sourceId]?.zone).toBe("field");
    }
    expect(restored.state).toEqual(game.state);
  },
);
