import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import type { GrandArchivePantheonPlayerSetup } from "@tcg/grand-archive-engine/runtime";
import type { GrandArchiveCard, GrandArchiveAbilityDefinition } from "@tcg/grand-archive-types";
import { lesserBoonOfDistance } from "../cards/PP1/boons/lesser-boon-of-distance.ts";
import { greaterBoonOfDetachment } from "../cards/PP1/boons/greater-boon-of-detachment.ts";
import { pantheonBarrier } from "../cards/PP1/tokens/pantheon-barrier.ts";
import {
  createClassBonusTestChampion,
  enableAllTestElements,
  requireSingleFace,
} from "./class-bonus-test-champion.ts";
import { entryConditionResponse } from "./entry-condition-response.ts";
import { advanceToMain, passEffectsStack } from "./decisions.ts";

export function stackPriority(game: GrandArchiveTestEngine, playerId: string) {
  for (let i = 0; i < 3; i++) {
    const wait = game.waitState();
    if (wait.kind !== "opportunity") throw new Error(`Unexpected ${wait.kind}`);
    if (wait.playerId === playerId) return;
    game.player(wait.playerId).pass();
  }
  throw new Error("Priority did not arrive");
}
export function multiplayerStackFixture(
  source: GrandArchiveCard<GrandArchiveAbilityDefinition>,
  actor: string,
  combat = false,
) {
  const probe = entryConditionResponse("multiplayer-stack-probe", {
    kind: "add-counter",
    subject: { kind: "champion", player: "controller" },
    counter: { named: "resolved-probe" },
    amount: 1,
  });
  const base = enableAllTestElements(
    createClassBonusTestChampion(source, false, "activation-discount"),
  );
  const face = requireSingleFace(base);
  const champion: GrandArchiveCard<GrandArchiveAbilityDefinition> = {
    ...base,
    layout: {
      kind: "single-faced",
      face: {
        ...face,
        typeLine: { ...face.typeLine, classes: ["GUARDIAN"], subtypes: ["GUARDIAN"] },
        stats: { ...face.stats, power: 1 },
        abilities: [
          ...face.abilities,
          {
            id: "stack-pantheon-setup-a1",
            kind: "activated",
            activation: "ability",
            text: "Supply actual reaction and synthetic probe spells.",
            cost: { kind: "pay-reserve", amount: 0 },
            effect: {
              kind: "sequence",
              effects: [
                { kind: "draw", player: "each-player", amount: 12 },
                {
                  kind: "generate",
                  card: source.canonicalId,
                  player: "controller",
                  destination: { zone: "hand" },
                },
              ],
            },
          },
        ],
      },
    },
  };
  const setup = (id: string): GrandArchivePantheonPlayerSetup => ({
    id,
    name: id,
    startingChampionDefinitionId: champion.canonicalId,
    mainDeck: [{ definitionId: probe.canonicalId, count: 40 }],
    materialDeck: [{ definitionId: champion.canonicalId, count: 1 }],
    pantheon: {
      lesserBoonDefinitionId: lesserBoonOfDistance.canonicalId,
      greaterBoonDefinitionId: greaterBoonOfDetachment.canonicalId,
      barrierDefinitionId: pantheonBarrier.canonicalId,
    },
  });
  const game = GrandArchiveTestEngine.start(
    [champion, probe, source, lesserBoonOfDistance, greaterBoonOfDetachment, pantheonBarrier],
    {
      mode: "pantheon",
      firstPlayerId: actor,
      randomSeed: 83,
      players: [setup("p1"), setup("p2"), setup("p3")],
    },
    { validateDeckConstruction: false, skipPregameForTests: true },
  );
  advanceToMain(game, actor);
  game.player(actor).activateAbility(champion, "stack-pantheon-setup-a1");
  passEffectsStack(game);
  const opponents = ["p1", "p2", "p3"].filter((id) => id !== actor);
  if (combat) advanceToMain(game, actor, game.state.turn.number);
  if (combat)
    game
      .player(actor)
      .declareAttack(
        game.player(actor).card(champion),
        game.player(opponents[0]!).card(pantheonBarrier),
      );
  const pending = [actor, ...opponents].map((id) => {
    stackPriority(game, id);
    const card = game.player(id).cards(probe, { zone: "hand" })[0]!;
    game.player(id).activate(card);
    const stackId = game.state.stack.at(-1)!.id;
    return { playerId: id, cardId: card.objectId, stackId };
  });
  stackPriority(game, actor);
  return { game, champion, probe, pending, opponents };
}
