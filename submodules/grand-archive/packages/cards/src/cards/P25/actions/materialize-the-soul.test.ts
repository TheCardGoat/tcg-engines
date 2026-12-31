import { entryConditionResponse } from "../../../testing/entry-condition-response.ts";
import { fracturedMemories } from "../masteries/fractured-memories.ts";
import { trainingSword } from "../../AMB/weapons/training-sword.ts";
import { radiantVega } from "../../DTR/weapons/radiant-vega.ts";
import { raiSpellcrafter } from "../../DOA/champions/rai-spellcrafter.ts";
import { gateOfAlterity } from "../../P23/items/gate-of-alterity.ts";
import { deriveGrandArchiveCharacteristics } from "@tcg/grand-archive-engine/runtime";
import {
  restoreGrandArchiveMatchSnapshot,
  serializeGrandArchiveMatchSnapshot,
} from "@tcg/grand-archive-engine/simulator";
import { answerDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { compileGrandArchiveAbilities } from "../../../../scripts/compile-card-abilities.ts";
import { expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import { materializeTheSoul } from "./materialize-the-soul.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { lineageTestChampion } from "../../../testing/champion-lineage.ts";
import { requireSingleFace } from "../../../testing/class-bonus-test-champion.ts";

/** @covers 1wqqUKG6pD-a2 */
it.each(["p1", "p2"])("targets the opponent's champion rather than the player for %s", (actor) => {
  const base = lineageTestChampion("Merlin", 0);
  const champion = {
    ...base,
    layout: {
      kind: "single-faced" as const,
      face: { ...requireSingleFace(base), elements: ["CRUX" as const] },
    },
  };
  const owner = {
    champion,
    zones: { hand: [materializeTheSoul, ...Array.from({ length: 6 }, () => woodlandSquirrels)] },
  };
  const opponentBase = lineageTestChampion("Opponent", 0);
  const opponent = {
    zones: { field: [gateOfAlterity] },
    champion: {
      ...opponentBase,
      layout: {
        kind: "single-faced" as const,
        face: {
          ...requireSingleFace(opponentBase),
          typeLine: {
            ...requireSingleFace(opponentBase).typeLine,
            classes: ["WARRIOR"] as const,
            subtypes: ["WARRIOR"],
          },
        },
      },
    },
  };
  let game = GrandArchiveTestEngine.startFixture({
    definitions: [raiSpellcrafter],
    firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
    playerOne: { id: "p1", ...(actor === "p1" ? owner : opponent) },
    playerTwo: { id: "p2", ...(actor === "p2" ? owner : opponent) },
  });
  const player = game.player(actor),
    other = game.player(actor === "p1" ? "p2" : "p1");
  const source = player.card(materializeTheSoul, { zone: "hand" });
  const target = other.card(opponent.champion, { zone: "field" });
  const reservePayment = player
    .cards(woodlandSquirrels, { zone: "hand" })
    .map((card) => ({ kind: "card" as const, cardId: card.objectId }));
  const before = structuredClone(game.state);
  expect(() =>
    player.execute({
      move: "activate-card",
      cardId: source.objectId,
      targets: { "target-opponent": [other.id] },
      reservePayment,
    }),
  ).toThrow();
  expect(game.state).toEqual(before);
  player.activate(materializeTheSoul, {
    targets: { "target-opponent": [target.objectId] },
    reservePayment,
  });
  expect(game.state.objects[source.objectId]?.zone).toBe("effects-stack");
  passEffectsStack(game);
  if (game.state.decision?.kind === "resolve-optional-effect") {
    answerDecision(game, "resolve-optional-effect", false);
    passEffectsStack(game);
  }
  const hostId = player.card(champion, { zone: "field" }).objectId;
  const classes = () =>
    deriveGrandArchiveCharacteristics(game.state.objects[hostId]!, {
      program: game.program,
      state: game.state,
      controllerId: player.id,
      bindings: {},
    }).classes;
  expect(classes()).toEqual(expect.arrayContaining(["SPIRIT", "WARRIOR"]));
  game = GrandArchiveTestEngine.fromState(
    game.program,
    restoreGrandArchiveMatchSnapshot(game.program, serializeGrandArchiveMatchSnapshot(game.state)),
  );
  expect(classes()).toEqual(expect.arrayContaining(["SPIRIT", "WARRIOR"]));
  expect(game.state.objects[source.objectId]?.zone).toBe("graveyard");
  game.player(actor).pass();
  const changedOpponent = game.player(other.id);
  changedOpponent.activateAbility(gateOfAlterity, "j9s7xQdpf1-a1");
  passEffectsStack(game);
  answerDecision(game, "resolve-effect-choice", ["MAGE"]);
  passEffectsStack(game);
  const opponentClasses = deriveGrandArchiveCharacteristics(game.state.objects[target.objectId]!, {
    program: game.program,
    state: game.state,
    controllerId: other.id,
    bindings: {},
  }).classes;
  expect(opponentClasses).toContain("MAGE");
  expect(classes()).not.toContain("MAGE");
  expect(classes()).toEqual(expect.arrayContaining(["SPIRIT", "WARRIOR"]));
});

it("keeps the maintained target declaration reproducible", () => {
  const face = requireSingleFace(materializeTheSoul);
  const compiled = compileGrandArchiveAbilities({
    canonicalId: materializeTheSoul.canonicalId,
    name: face.name,
    rulesText: face.rulesText,
    types: face.typeLine.types,
  });
  expect(compiled.unparsedParagraphs).toBe(0);
  expect(compiled.abilities).toEqual(face.abilities);
});

for (const actor of ["p1", "p2"])
  for (const accept of [false, true])
    for (const regalia of [trainingSword, radiantVega])
      it(`${actor} ${accept ? "materializes" : "declines"} opponent's ${regalia.slug} after restoring its private choice`, () => {
        const base = lineageTestChampion("Merlin", 0);
        const champion = {
          ...base,
          layout: {
            kind: "single-faced" as const,
            face: { ...requireSingleFace(base), elements: ["CRUX"] as const },
          },
        };
        const owner = {
          champion,
          zones: {
            hand: [materializeTheSoul, ...Array.from({ length: 6 }, () => woodlandSquirrels)],
            "material-deck": [trainingSword],
          },
        };
        const opponent = {
          champion: lineageTestChampion("Opponent", 0),
          zones: { "material-deck": [regalia, raiSpellcrafter], memory: [woodlandSquirrels] },
        };
        let game = GrandArchiveTestEngine.startFixture({
          firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
          playerOne: { id: "p1", ...(actor === "p1" ? owner : opponent) },
          playerTwo: { id: "p2", ...(actor === "p2" ? owner : opponent) },
        });
        const p = game.player(actor),
          q = game.player(actor === "p1" ? "p2" : "p1");
        const selected = q.card(regalia, { zone: "material-deck" }).objectId;
        const nonRegalia = q.card(raiSpellcrafter, { zone: "material-deck" }).objectId;
        const ownRegalia = p.card(trainingSword, { zone: "material-deck" }).objectId;
        p.activate(materializeTheSoul, {
          targets: { "target-opponent": [q.card(opponent.champion).objectId] },
          reservePayment: p
            .cards(woodlandSquirrels, { zone: "hand" })
            .map((card) => ({ kind: "card", cardId: card.objectId })),
        });
        passEffectsStack(game);
        expect(game.state.decision?.kind).toBe("resolve-optional-effect");
        game = GrandArchiveTestEngine.fromState(
          game.program,
          restoreGrandArchiveMatchSnapshot(
            game.program,
            serializeGrandArchiveMatchSnapshot(game.state),
          ),
        );
        answerDecision(game, "resolve-optional-effect", accept);
        passEffectsStack(game);
        if (accept) {
          expect(game.state.decision?.kind).toBe("resolve-effect-choice");
          const before = structuredClone(game.state);
          for (const invalid of [ownRegalia, nonRegalia]) {
            expect(() => answerDecision(game, "resolve-effect-choice", [invalid])).toThrow();
            expect(game.state).toEqual(before);
          }
          answerDecision(game, "resolve-effect-choice", [selected]);
          expect(game.state.decision).toMatchObject({
            kind: "announce-effect-materialization",
            playerId: p.id,
            payCosts: true,
            ignoreElementRequirements: true,
          });
          const pendingZone = game.view(p.id).players.find((player) => player.id === q.id)!.zones[
            "material-deck"
          ];
          expect(pendingZone.visibility).toBe("hidden");
          if (pendingZone.visibility !== "hidden")
            throw new Error("Expected private opponent deck");
          expect(pendingZone.revealedObjects.map((object) => object.id)).toEqual([selected]);
          game = GrandArchiveTestEngine.fromState(
            game.program,
            restoreGrandArchiveMatchSnapshot(
              game.program,
              serializeGrandArchiveMatchSnapshot(game.state),
            ),
          );
          answerDecision(game, "announce-effect-materialization", {});
          expect(game.state.objects[selected]?.zone).toBe("effects-stack");
          passEffectsStack(game);
          expect(game.state.objects[selected]).toMatchObject({
            zone: "field",
            ownerId: q.id,
            controllerId: p.id,
          });
        } else expect(game.state.objects[selected]?.zone).toBe("material-deck");
        expect(game.state.zones[p.id].memory).toHaveLength(
          accept && regalia === radiantVega ? 5 : 6,
        );
        expect(game.state.zones[q.id].memory).toHaveLength(1);
        expect(game.state.objects[ownRegalia]?.zone).toBe("material-deck");
        expect(game.state.objects[nonRegalia]?.zone).toBe("material-deck");
        expect(game.state.decision).toBeNull();
        expect(game.state.stack).toHaveLength(0);
      });

/** @covers 1wqqUKG6pD-a1 */
for (const actor of ["p1", "p2"])
  for (const merlin of [false, true])
    for (const sheen of [0, 14, 15, 16])
      it(`${actor}: Merlin=${merlin}, Sheen=${sheen} checks the three-reserve discount boundary`, () => {
        const base = lineageTestChampion(merlin ? "Merlin" : "Other", 0);
        const champion = {
          ...base,
          layout: {
            kind: "single-faced" as const,
            face: { ...requireSingleFace(base), elements: ["CRUX"] as const },
          },
        };
        const setup = entryConditionResponse(`soul-sheen-${sheen}`, {
          kind: "sequence",
          effects: [
            { kind: "gain-mastery", player: "controller", mastery: "Fractured Memories" },
            {
              kind: "add-counter",
              subject: { kind: "mastery", player: "controller", name: "Fractured Memories" },
              counter: { named: "sheen" },
              amount: sheen,
            },
          ],
        });
        const owner = {
          champion,
          zones: {
            hand: [
              setup,
              materializeTheSoul,
              ...Array.from({ length: 6 }, () => woodlandSquirrels),
            ],
          },
        };
        const opponent = { champion: lineageTestChampion("Opponent", 0) };
        const game = GrandArchiveTestEngine.startFixture({
          definitions: [fracturedMemories],
          firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
          playerOne: { id: "p1", ...(actor === "p1" ? owner : opponent) },
          playerTwo: { id: "p2", ...(actor === "p2" ? owner : opponent) },
        });
        const p = game.player(actor),
          q = game.player(actor === "p1" ? "p2" : "p1");
        p.activate(setup);
        passEffectsStack(game);
        const payment = p
          .cards(woodlandSquirrels, { zone: "hand" })
          .map((card) => ({ kind: "card" as const, cardId: card.objectId }));
        const amount = merlin && sheen >= 15 ? 3 : 6;
        const declarations = merlin
          ? { targets: { "target-opponent": [q.card(opponent.champion).objectId] } }
          : {};
        const before = structuredClone(game.state);
        expect(() =>
          p.activate(materializeTheSoul, {
            ...declarations,
            reservePayment: payment.slice(0, amount - 1),
          }),
        ).toThrow();
        expect(game.state).toEqual(before);
        p.activate(materializeTheSoul, {
          ...declarations,
          reservePayment: payment.slice(0, amount),
        });
        passEffectsStack(game);
        if (game.state.decision?.kind === "resolve-optional-effect") {
          answerDecision(game, "resolve-optional-effect", false);
          passEffectsStack(game);
        }
        expect(game.state.zones[p.id].memory).toHaveLength(amount);
        expect(game.state.players[p.id]?.mastery?.counters["named:sheen"] ?? 0).toBe(sheen);
        expect(game.state.decision).toBeNull();
        expect(game.state.stack).toHaveLength(0);
      });
