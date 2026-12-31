import { expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import { GrandArchiveMatchRuntime } from "@tcg/grand-archive-engine/simulator";
import { grandArchivePlayerId } from "@tcg/grand-archive-engine/runtime";
import { spiritOfWind, swordOfAdversity } from "@tcg/grand-archive-cards";
import type {
  GrandArchiveAbilityDefinition,
  GrandArchiveAnyCard,
  GrandArchiveSelectionCount,
} from "@tcg/grand-archive-types";
import { buildInteractionSubmission } from "@tcg/protocol";
import { GrandArchiveServerEngine } from "./server-engine.ts";
import { projectGrandArchiveSimulator, projectGrandArchiveViewerSimulator } from "./projection.ts";

// Engine-only contract fixture. This is not a playable card or browser evidence.
function generationCard(
  count: GrandArchiveSelectionCount,
): GrandArchiveAnyCard<GrandArchiveAbilityDefinition> {
  return {
    canonicalId: "adapter-repeat",
    slug: "adapter-repeat",
    definitionKind: "card",
    layout: {
      kind: "single-faced",
      face: {
        id: "adapter-repeat:face",
        catalogId: "adapter-repeat",
        name: "Repeated generation contract",
        cost: { kind: "reserve", amount: 0 },
        typeLine: { supertypes: [], types: ["ACTION"], classes: ["MAGE"], subtypes: [] },
        elements: ["NORM"],
        speed: "slow",
        stats: {},
        rulesText: "Generate selected swords.",
        abilities: [
          {
            id: "adapter-repeat-a1",
            kind: "card-resolution",
            text: "Generate selected swords.",
            effect: {
              kind: "generate-selected",
              player: "controller",
              selection: {
                id: "generated-swords",
                kind: "choice",
                declared: "resolution",
                chooser: "controller",
                count,
                allowRepeated: true,
                candidates: { kind: "catalog-card", filter: { kind: "subtype", oneOf: ["SWORD"] } },
              },
              destination: { zone: "field" },
            },
          },
        ],
      },
    },
  };
}

it.each([
  { kind: "exactly", amount: 2 },
  { kind: "any-number" },
] satisfies GrandArchiveSelectionCount[])(
  "represents native repeated catalog selection as counts ($kind)",
  (count) => {
    const card = generationCard(count);
    const engine = GrandArchiveTestEngine.startFixture({
      playerOne: { id: "p1", champion: spiritOfWind, zones: { hand: [card] } },
      playerTwo: { id: "p2", champion: spiritOfWind },
      definitions: [swordOfAdversity],
    });
    engine.player("p1").activate(card);
    expect(engine.resolveStackUntilChoice()).toBe("decision");
    const server = new GrandArchiveServerEngine(
      engine.program,
      new GrandArchiveMatchRuntime(engine.program, engine.state),
    );
    const view = server.getInteractionView("p1");
    const action = view.actions.find((action) =>
      action.inputs.some((input) => input.kind === "entity-allocation"),
    );
    if (!action) throw new Error("Expected repeated selection action");
    const input = action.inputs.find((input) => input.kind === "entity-allocation");
    if (!input || input.kind !== "entity-allocation") throw new Error("Expected counts");
    const id = swordOfAdversity.canonicalId;
    expect(input.candidates).toHaveLength(1);
    expect(input.candidates[0]?.text?.key).toBe("Sword of Adversity");
    expect(input.totalMin).toBe(count.kind === "exactly" ? 2 : 0);
    expect(input.totalMax).toBe(count.kind === "exactly" ? 2 : Number.MAX_SAFE_INTEGER);
    const resources = server.getViewerResources({ role: "player", actorId: "p1" });
    expect(
      "authorizedCardDefinitionIds" in resources && resources.authorizedCardDefinitionIds?.[id],
    ).toBe(id);
    expect("cardImageUrls" in resources && resources.cardImageUrls?.[id]).toBeTruthy();
    for (const projection of [
      projectGrandArchiveSimulator(engine.program, engine.state, grandArchivePlayerId("p1")),
      projectGrandArchiveViewerSimulator(server.getViewerState({ role: "player", actorId: "p1" }), {
        ...resources,
        interactionView: view,
      }),
    ])
      expect(projection.entities.find((entity) => entity.id === id)).toMatchObject({
        title: "Sword of Adversity",
        imageUrl: expect.any(String),
      });
    const observer = server.getViewerResources({ role: "player", actorId: "p2" });
    expect(
      "authorizedCardDefinitionIds" in observer && observer.authorizedCardDefinitionIds,
    ).toEqual({});
    const submit = (values: Record<string, number>) =>
      server.submitInteraction(
        "p1",
        buildInteractionSubmission({ view, action, values: { [input.id]: values } }),
        { gameId: "repeat", sourceAuthority: "server" },
      );
    expect(() => submit({ [id]: 1.5 })).toThrow();
    if (count.kind === "exactly") expect(submit({ [id]: 3 }).success).toBe(false);
    expect(submit({ [id]: 2 }).success).toBe(true);
    expect(server.runtime.state.decision).toBeNull();
    expect(
      server.runtime.state.zones[grandArchivePlayerId("p1")].field.filter(
        (objectId) => server.runtime.state.objects[objectId]?.definitionId === id,
      ),
    ).toHaveLength(2);
  },
);

import {
  lorraineAscendantWings,
  transcendentalRite,
  trainingSword,
} from "@tcg/grand-archive-cards";
import {
  restoreGrandArchiveMatchSnapshot,
  serializeGrandArchiveMatchSnapshot,
} from "@tcg/grand-archive-engine/simulator";

// Real 2,024-card payments are covered in the card package; isolate the player choice here.
function lorraineDiscount(): GrandArchiveAnyCard<GrandArchiveAbilityDefinition> {
  const base = generationCard({ kind: "any-number" });
  if (base.layout.kind !== "single-faced") throw new Error("Expected single face");
  return {
    ...base,
    layout: {
      kind: "single-faced",
      face: {
        ...base.layout.face,
        typeLine: { supertypes: [], types: ["ITEM"], classes: ["MAGE"], subtypes: [] },
        abilities: [
          {
            id: "adapter-repeat-a1",
            kind: "static",
            staticKind: "effects",
            text: "Test discount.",
            effects: [
              {
                kind: "rule-modification",
                mode: "modify-cost",
                action: "activate",
                activationKind: "ability",
                actor: "controller",
                subject: { kind: "champion", player: "controller" },
                costKind: "reserve",
                costOperation: "subtract",
                amount: 2024,
                duration: { kind: "while-source-in-functional-zone" },
              },
            ],
          },
        ],
      },
    },
  };
}
for (const actor of ["p1", "p2"])
  for (const count of [0, 37])
    it(`submits actual Lorraine's restored generation for ${actor}: ${count} copies`, () => {
      const other = actor === "p1" ? "p2" : "p1";
      const engine = GrandArchiveTestEngine.startFixture({
        definitions: [trainingSword, swordOfAdversity],
        playerOne: {
          id: actor,
          champion: spiritOfWind,
          lineage: [lorraineAscendantWings],
          zones: { field: [transcendentalRite, lorraineDiscount()] },
        },
        playerTwo: { id: other, champion: spiritOfWind },
      });
      engine.player(actor).activateAbility(transcendentalRite, "tAiiMGZJXp-a2");
      engine.resolveStackUntilChoice();
      engine
        .player(actor)
        .activateAbility(
          engine.player(actor).card(spiritOfWind, { zone: "field" }),
          "81gvGHkuVb-a2",
        );
      for (let step = 0; step < 16 && !engine.state.decision && engine.state.stack.length; step++) {
        const wait = engine.waitState();
        if (wait.kind !== "opportunity") throw new Error(`Unexpected ${wait.kind}`);
        engine.player(wait.playerId).pass();
      }
      expect(engine.state.decision?.kind).toBe("resolve-effect-choice");
      const restored = restoreGrandArchiveMatchSnapshot(
        engine.program,
        JSON.parse(JSON.stringify(serializeGrandArchiveMatchSnapshot(engine.state))),
      );
      const server = new GrandArchiveServerEngine(
        engine.program,
        new GrandArchiveMatchRuntime(engine.program, restored),
      );
      const view = server.getInteractionView(actor);
      const action = view.actions.find((candidate) =>
        candidate.inputs.some((input) => input.kind === "entity-allocation"),
      );
      if (!action) throw new Error("Missing native repeated generation");
      const input = action.inputs.find((input) => input.kind === "entity-allocation");
      if (input?.kind !== "entity-allocation") throw new Error("Missing count input");
      expect(input.totalMin).toBe(0);
      expect(input.totalMax).toBe(Number.MAX_SAFE_INTEGER);
      expect(input.candidates.map((candidate) => candidate.entity.instanceId).sort()).toEqual(
        [trainingSword.canonicalId, swordOfAdversity.canonicalId].sort(),
      );
      const before = serializeGrandArchiveMatchSnapshot(server.runtime.state);
      expect(() =>
        buildInteractionSubmission({
          view,
          action,
          values: { [input.id]: { [trainingSword.canonicalId]: 1.5 } },
        }),
      ).toThrow();
      expect(serializeGrandArchiveMatchSnapshot(server.runtime.state)).toEqual(before);
      const submission = buildInteractionSubmission({
        view,
        action,
        values: { [input.id]: count === 0 ? {} : { [trainingSword.canonicalId]: count } },
      });
      const result = server.submitInteraction(actor, submission, {
        gameId: "lorraine-repeat",
        sourceAuthority: "server",
      });
      expect(result.success, JSON.stringify(result)).toBe(true);
      expect(server.runtime.state.decision).toBeNull();
      const generated = Object.values(server.runtime.state.objects).filter(
        (object) => object.definitionId === trainingSword.canonicalId,
      );
      expect(generated).toHaveLength(count);
      for (const sword of generated) {
        expect(sword.zone).toBe("field");
        expect(sword.controllerId).toBe(grandArchivePlayerId(actor));
        expect(sword.ownerId).toBe(grandArchivePlayerId(actor));
      }
      const committed = serializeGrandArchiveMatchSnapshot(server.runtime.state);
      expect(
        server.submitInteraction(actor, submission, {
          gameId: "lorraine-repeat",
          sourceAuthority: "server",
        }).success,
      ).toBe(false);
      expect(serializeGrandArchiveMatchSnapshot(server.runtime.state)).toEqual(committed);
    });
