import { entryConditionResponse } from "./entry-condition-response.ts";
import { scenarioHandles } from "./card-scenario.ts";
import type {
  GrandArchiveAbilityDefinition,
  GrandArchiveAnyCard,
  GrandArchiveCard,
} from "@tcg/grand-archive-types";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import { expect } from "vitest";
import { lineageTestChampion } from "./champion-lineage.ts";
import {
  enableAllTestElements,
  requireSingleFace,
  grandArchiveAbilityId,
} from "./class-bonus-test-champion.ts";
import { answerDecision, passEffectsStack } from "./decisions.ts";
import { advanceToMain } from "./shifting-currents.ts";
import { shiftingCurrents } from "../cards/P24/masteries/shifting-currents.ts";
import { woodlandSquirrels } from "../cards/DOA/allies/woodland-squirrels.ts";
import { usurpTheWinds } from "../cards/HVN/actions/usurp-the-winds.ts";

type Card = GrandArchiveAnyCard<GrandArchiveAbilityDefinition>;
type Zones = Partial<
  Record<
    "hand" | "memory" | "material-deck" | "main-deck" | "field" | "graveyard" | "banishment",
    readonly Card[]
  >
>;
/** Blank all-element champions isolate direction permissions; actual On Enter gains the mastery. */
export function currentsCardFixture(actor = "p1", zones: Zones = {}, bonus = true) {
  const base = enableAllTestElements(lineageTestChampion(bonus ? "Kongming" : "Other", 0));
  const champion: GrandArchiveCard<GrandArchiveAbilityDefinition, "card"> = {
    ...base,
    layout: {
      kind: "single-faced",
      face: {
        ...requireSingleFace(base),
        abilities: [
          ...requireSingleFace(base).abilities,
          {
            id: grandArchiveAbilityId(
              base.canonicalId,
              requireSingleFace(base).abilities.length + 1,
            ),
            kind: "triggered",
            text: "On Enter: You gain the Shifting Currents mastery.",
            trigger: {
              kind: "event",
              event: { name: "object-entered-field", subject: { kind: "source" } },
            },
            effect: { kind: "gain-mastery", player: "controller", mastery: "Shifting Currents" },
          },
        ],
      },
    },
  };
  const player = (id: string) => ({
    id,
    champion,
    zones: {
      "main-deck": Array.from({ length: 20 }, () => woodlandSquirrels),
      ...zones,
      hand: [
        ...(zones.hand ?? []),
        usurpTheWinds,
        usurpTheWinds,
        usurpTheWinds,
        ...Array.from({ length: 18 }, () => woodlandSquirrels),
      ],
    },
  });
  const game = GrandArchiveTestEngine.startFixture({
    pregame: "resolve",
    definitions: [shiftingCurrents],
    firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
    playerOne: player("p1"),
    playerTwo: player("p2"),
  });
  advanceToMain(game, actor);
  const p = game.player(actor),
    q = game.player(actor === "p1" ? "p2" : "p1");
  expect(game.state.players[p.id]?.states["shifting-currents"]).toBe("north");
  return { ...scenarioHandles(game, p.id, q.id), champion };
}
export function currentsPayment(game: GrandArchiveTestEngine, actor: string, count: number) {
  return game
    .player(actor)
    .cards(woodlandSquirrels, { zone: "hand" })
    .slice(0, count)
    .map((c) => ({ kind: "card" as const, cardId: c.objectId }));
}
/** Resolve only the direction-changing activation, leaving its possible reflexive trigger pending. */
export function chooseCurrents(
  game: GrandArchiveTestEngine,
  actor: string,
  direction: "north" | "east" | "south" | "west",
) {
  const p = game.player(actor),
    card = p.cards(usurpTheWinds, { zone: "hand" })[0]!;
  p.activate(card, {
    reservePayment: currentsPayment(game, actor, 1),
    targets: { "target-1": [] },
  });
  passEffectsStack(game);
  expect(game.state.decision?.kind).toBe("resolve-optional-effect");
  answerDecision(game, "resolve-optional-effect", true);
  expect(game.state.decision?.kind).toBe("resolve-direction-choice");
  answerDecision(game, "resolve-direction-choice", direction);
  expect(game.state.players[p.id]?.states["shifting-currents"]).toBe(direction);
}

/** Explicit synthetic response control, independent of catalog targeting restrictions. */
export const currentsNegateTrigger: GrandArchiveCard<GrandArchiveAbilityDefinition, "card"> = {
  canonicalId: "currents-negate-trigger-control",
  slug: "currents-negate-trigger-control",
  definitionKind: "card",
  layout: {
    kind: "single-faced",
    face: {
      id: "currents-negate-trigger-control:face:default",
      catalogId: "currents-negate-trigger-control",
      name: "Currents Negate Trigger Control",
      cost: { kind: "reserve", amount: 0 },
      typeLine: { supertypes: [], types: ["ACTION"], classes: ["MAGE"], subtypes: ["SPELL"] },
      elements: ["NORM"],
      speed: "fast",
      stats: {},
      rulesText: "Negate target triggered ability.",
      abilities: [
        {
          id: "currents-negate-trigger-control-a1",
          kind: "card-resolution",
          text: "Negate target triggered ability.",
          targets: [
            {
              id: "trigger",
              kind: "target",
              declared: "announcement",
              chooser: "controller",
              count: { kind: "exactly", amount: 1 },
              unique: true,
              candidates: {
                kind: "stack-item",
                itemTypes: ["ability"],
                abilityKinds: ["triggered"],
              },
            },
          ],
          effect: { kind: "negate", subject: { kind: "bound", binding: "trigger" } },
        },
      ],
    },
  },
};

/** Isolate a direction trigger's name check from Usurp the Winds' own Kongming restriction. */
export function directionTriggerFixture(zones: Zones, kongming: boolean) {
  const change = entryConditionResponse("choose-current", {
    kind: "choose-direction",
    player: "controller",
    state: "shifting-currents",
    directions: ["north", "east", "south", "west"],
    differentFromCurrent: true,
  });
  const fixture = currentsCardFixture(
    "p1",
    {
      ...zones,
      hand: [...(zones.hand ?? []), change, change, change],
    },
    kongming,
  );
  const { p, game } = fixture;
  function changeDirection(direction: "north" | "east" | "south" | "west") {
    p.activate(p.cards(change, { zone: "hand" })[0]!);
    passEffectsStack(game);
    answerDecision(game, "resolve-direction-choice", direction);
    passEffectsStack(game);
    expect(game.state.players[p.id]!.states["shifting-currents"]).toBe(direction);
  }
  return { ...fixture, changeDirection };
}
