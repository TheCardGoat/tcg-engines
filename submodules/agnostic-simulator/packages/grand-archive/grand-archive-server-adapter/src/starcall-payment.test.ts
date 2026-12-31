import { grandArchivePreviewView } from "./interaction-preview.ts";
import { expect, it } from "vitest";
import { INTERACTION_PROTOCOL_VERSION, buildInteractionSubmission } from "@tcg/protocol";
import {
  arisannaAstralZenith,
  scryTheStars,
  stellarBloom,
  constellationsBlessing,
  seekersAetherwing,
  woodlandSquirrels,
  spiritOfWind,
} from "@tcg/grand-archive-cards";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import { GrandArchiveMatchRuntime } from "@tcg/grand-archive-engine/simulator";
import { GrandArchiveServerEngine } from "./server-engine.ts";

it.each(
  ["p1", "p2"].flatMap((actor) =>
    [4, 30].flatMap((handSize) => [false, true].map((load) => ({ actor, handSize, load }))),
  ),
)(
  "allows paid Starcall for $actor from $handSize cards with load=$load",
  ({ actor, handSize, load }) => {
    if (arisannaAstralZenith.layout.kind !== "single-faced") throw new Error("Expected face");
    // Keep Arisanna's printed elements/classes but remove her free-Starcall ability.
    const champion = {
      ...arisannaAstralZenith,
      canonicalId: "starcallPaymentChampion",
      slug: "starcall-payment-champion",
      layout: {
        kind: "single-faced" as const,
        face: {
          ...arisannaAstralZenith.layout.face,
          id: "starcallPaymentChampion:face:default" as const,
          stats: { ...arisannaAstralZenith.layout.face.stats, level: 0 },
          abilities: [],
        },
      },
    };
    const owner = {
      champion,
      zones: {
        hand: [scryTheStars, ...Array.from({ length: handSize + 3 }, () => woodlandSquirrels)],
        "main-deck": [stellarBloom, constellationsBlessing, woodlandSquirrels],
        field: [seekersAetherwing],
      },
    };
    const opponent = { champion: spiritOfWind };
    const engine = GrandArchiveTestEngine.startFixture({
      firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
      playerOne: { id: "p1", ...(actor === "p1" ? owner : opponent) },
      playerTwo: { id: "p2", ...(actor === "p2" ? owner : opponent) },
    });
    const p = engine.player(actor);
    p.activate(scryTheStars, {
      reservePayment: p
        .cards(woodlandSquirrels, { zone: "hand" })
        .slice(0, 3)
        .map((c) => ({ kind: "card" as const, cardId: c.objectId })),
    });
    expect(engine.resolveStackUntilChoice()).toBe("decision");
    const server = new GrandArchiveServerEngine(
      engine.program,
      new GrandArchiveMatchRuntime(engine.program, engine.state),
    );
    const view = server.getInteractionView(actor);
    const action = view.actions.find((a) => a.inputs.some((i) => i.id === "glimpse-action"));
    if (!action) throw new Error("Missing Glimpse action");
    const source = p.card(stellarBloom, { zone: "main-deck" });
    const decision = engine.state.decision;
    if (decision?.kind !== "resolve-glimpse") throw new Error("Expected Glimpse");
    const payment = p
      .cards(woodlandSquirrels, { zone: "hand" })
      .slice(-2)
      .map((c) => c.objectId);
    const loadedCard = p.card(constellationsBlessing, { zone: "main-deck" }).objectId;
    const weaponId = p.card(seekersAetherwing).objectId;
    const bottom = decision.cardIds.filter(
      (id) => id !== source.objectId && (!load || id !== loadedCard),
    );
    const before = structuredClone(server.runtime.state);
    const direct = GrandArchiveTestEngine.fromState(engine.program, engine.state);
    direct.player(actor).execute({
      move: "answer-decision",
      decisionId: decision.id,
      stateVersion: decision.stateVersion,
      answer: {
        kind: "starcall",
        cardId: source.objectId,
        bottom,
        loads: load ? [{ cardId: loadedCard, weaponId }] : [],
        reservePayment: payment.map((cardId) => ({ kind: "card", cardId })),
      },
    });
    const ready = server.previewInteraction(actor, {
      protocolVersion: INTERACTION_PROTOCOL_VERSION,
      stateVersion: view.stateVersion,
      actionId: action.id,
      values: {
        ...(load ? { [`glimpse-load:${loadedCard}`]: [weaponId] } : {}),
        "glimpse-action": ["starcall"],
        cardId: [source.objectId],
        "payment:reserve:0": payment.map((id) => `card:${id}`),
        [`starcall-order:${source.objectId}`]: {
          starcall: [source.objectId],
          bottom,
        },
      },
    });
    expect(server.runtime.state).toEqual(before);
    expect(ready.status, JSON.stringify(ready)).toBe("ready");
    if (ready.status !== "ready") throw new Error("Expected ready");
    const result = server.submitInteraction(
      actor,
      buildInteractionSubmission({
        view: grandArchivePreviewView(actor, ready),
        action: ready.action,
        values: ready.values,
      }),
      { gameId: "starcall-payment", sourceAuthority: "server" },
    );
    expect(result.success, JSON.stringify(result)).toBe(true);
    expect(server.runtime.state.zones[p.id].memory).toEqual(expect.arrayContaining(payment));
    if (load) expect(server.runtime.state.objects[loadedCard]?.zone).toBe("loaded");
    const after = structuredClone(server.runtime.state);
    expect(
      server.submitInteraction(
        actor,
        buildInteractionSubmission({
          view: grandArchivePreviewView(actor, ready),
          action: ready.action,
          values: ready.values,
        }),
        { gameId: "starcall-payment", sourceAuthority: "server" },
      ).success,
    ).toBe(false);
    expect(server.runtime.state).toEqual(after);
  },
);
