import { expect } from "vitest";
import {
  GrandArchiveTestEngine,
  type GrandArchiveTestCardDefinition as Card,
  type GrandArchiveTestPlayerFixture,
} from "@tcg/grand-archive-engine/testing";
import { type GrandArchiveCommand } from "@tcg/grand-archive-engine/runtime";
import { greaterBoonOfHorses } from "../cards/PP1/boons/greater-boon-of-horses.ts";
import { lesserBoonOfApollo } from "../cards/PP1/boons/lesser-boon-of-apollo.ts";
import { pantheonBarrier } from "../cards/PP1/tokens/pantheon-barrier.ts";
import {
  grandArchiveTestFace,
  enableAllTestElements,
  requireSingleFace,
} from "./class-bonus-test-champion.ts";
import { lineageTestChampion } from "./champion-lineage.ts";
import { copies, scenarioHandles } from "./card-scenario.ts";
import { answerDecision, passEffectsStack } from "./decisions.ts";

type Zones = NonNullable<GrandArchiveTestPlayerFixture["zones"]>;
type Bestow = Extract<GrandArchiveCommand, { move: "bestow-boon" }>;

export function pantheon(
  card: Card,
  {
    level = 0,
    reserve = 0,
    zones = {},
    second = {},
    third = {},
    fourth,
    definitions,
    randomSeed,
    firstPlayer = "playerOne",
    lesser = lesserBoonOfApollo,
    greater = greaterBoonOfHorses,
    championLine,
    enabled = true,
    matching = true,
  }: {
    level?: number;
    reserve?: number;
    zones?: Zones;
    second?: Zones;
    third?: Zones;
    fourth?: Zones;
    definitions?: readonly Card[];
    randomSeed?: number;
    firstPlayer?: "playerOne" | "playerTwo" | "playerThree" | "playerFour";
    lesser?: Card;
    greater?: Card;
    championLine?: readonly [Card, ...Card[]];
    enabled?: boolean;
    matching?: boolean;
  } = {},
) {
  const face = grandArchiveTestFace(card);
  function championAt(index: number) {
    const base = lineageTestChampion("Pantheon Fixture", index);
    const champion = enabled ? enableAllTestElements(base) : base;
    if (!matching) return champion;
    const hero = requireSingleFace(champion);
    return {
      ...champion,
      layout: {
        kind: "single-faced" as const,
        face: {
          ...hero,
          typeLine: {
            ...hero.typeLine,
            classes: face.typeLine.classes,
            subtypes: face.typeLine.classes,
          },
        },
      },
    };
  }
  const starter = championLine?.[0] ?? championAt(0);
  const lineage =
    championLine?.slice(1) ?? Array.from({ length: level }, (_, index) => championAt(index + 1));
  const other = lineageTestChampion("Pantheon Opponent", 0);
  const player = (champion: Card, arranged: Zones) => ({
    champion,
    barrier: pantheonBarrier,
    preserveMainDeckOrder: true,
    lesserBoon: face.typeLine.types.includes("LESSER BOON") ? card : lesser,
    greaterBoon: face.typeLine.types.includes("GREATER BOON") ? card : greater,
    zones: { "main-deck": copies(15), ...arranged },
  });
  const game = GrandArchiveTestEngine.startFixture({
    mode: "pantheon",
    randomSeed,
    firstPlayer,
    definitions,
    playerOne: {
      ...player(starter, { ...zones, hand: [...(zones.hand ?? []), ...copies(reserve)] }),
      lineage,
    },
    playerTwo: player(other, second),
    playerThree: player(other, third),
    ...(fourth ? { playerFour: player(other, fourth) } : {}),
  });
  const handles = scenarioHandles(game);
  const { p, q, object, pay } = handles;
  const r = game.player("player-three"),
    players = game.state.turnOrder.map((id) => game.player(id));
  const boonCard = face.typeLine.types.some(
    (type) => type === "LESSER BOON" || type === "GREATER BOON",
  )
    ? card
    : lesser;
  const hero = p.card(starter),
    boon = p.card(boonCard, { zone: "pantheon" });
  const pass = () => passEffectsStack(game);
  function answer(value: unknown) {
    const decision = game.state.decision;
    if (!decision) throw new Error("Missing Pantheon decision");
    answerDecision(game, decision.kind, value);
    pass();
  }
  function command(
    cost: number,
    options: Omit<Bestow, "move" | "cardId" | "reservePayment"> = {},
  ): Bestow {
    return { move: "bestow-boon", cardId: boon.objectId, reservePayment: pay(cost), ...options };
  }
  function bestow(cost: number, options: Omit<Bestow, "move" | "cardId" | "reservePayment"> = {}) {
    const before = game.state;
    expect(object(boon).facing).toBe("face-down");
    if (cost > 0) {
      expect(p.tryExecute(command(cost - 1, options)).ok).toBe(false);
      expect(game.state).toEqual(before);
    }
    p.execute(command(cost, options));
    pass();
    expect(object(boon).facing).toBe("face-up");
    expect(object(q.card(boonCard, { zone: "pantheon" })).facing).toBe("face-down");
  }
  function opportunity(who: typeof p) {
    for (let i = 0; i < players.length; i++) {
      const wait = game.waitState();
      if (wait.kind !== "opportunity") throw new Error("Expected opportunity, found " + wait.kind);
      if (wait.playerId === who.id) return;
      game.player(wait.playerId).pass();
    }
    throw new Error("Missing opportunity for " + who.id);
  }
  const hasFavor = (who = p) => game.state.players[who.id]!.states["crowds-favor"] === true;
  return {
    ...handles,
    hero,
    boon,
    other,
    players,
    r,
    pass,
    answer,
    bestow,
    command,
    opportunity,
    hasFavor,
  };
}
