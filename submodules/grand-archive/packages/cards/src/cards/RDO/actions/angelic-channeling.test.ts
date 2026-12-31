import { enableAllTestElements } from "../../../testing/class-bonus-test-champion.ts";
import { entryConditionResponse } from "../../../testing/entry-condition-response.ts";
import { lineageTestChampion } from "../../../testing/champion-lineage.ts";
import {
  answerDecision,
  currentDecision,
  advanceToMain,
  passEffectsStack,
} from "../../../testing/decisions.ts";
import { cardScenario, copies, resumeScenario } from "../../../testing/card-scenario.ts";
import { deflectingAdvantage } from "./deflecting-advantage.ts";
import { reclaim } from "../../DOA/actions/reclaim.ts";
import { stargazersPortent } from "../../MRC/actions/stargazers-portent.ts";
import { dwarfStarsGlow } from "./dwarf-stars-glow.ts";
import { angelicChanneling } from "./angelic-channeling.ts";
import { it, expect } from "vitest";

/** @covers o3M5ZWSL6E-a1 */
for (const branch of ["none", "one", "split", "multiple", "other player"])
  it(`tracks the banished group across saves through the next base level three, ${branch}`, () => {
    const raise = entryConditionResponse("channel-level", {
      kind: "level-up",
      subject: { kind: "champion", player: "controller" },
    });
    const levels = [1, 2, 3].map((n) => enableAllTestElements(lineageTestChampion("Rai", n)));
    const { p, q, game, activateFor, object } = cardScenario(angelicChanneling, {
      name: "Rai",
      lineage: [levels[0]!],
      reserve: 5,
      zones: {
        hand: [
          angelicChanneling,
          angelicChanneling,
          raise,
          raise,
          dwarfStarsGlow,
          stargazersPortent,
          reclaim,
        ],
        memory: [deflectingAdvantage, dwarfStarsGlow],
        banishment: [stargazersPortent],
        "material-deck": levels.slice(1),
        "main-deck": copies(10),
      },
      opponent: { hand: [raise, raise, raise], "material-deck": levels, "main-deck": copies(8) },
    });
    const eligible = [
      p.card(dwarfStarsGlow, { zone: "hand" }),
      p.card(deflectingAdvantage),
      p.card(stargazersPortent, { zone: "hand" }),
      p.card(dwarfStarsGlow, { zone: "memory" }),
    ];
    const initial = p.zone("banishment")[0]!,
      count = branch === "none" ? 0 : branch === "one" ? 1 : 3;
    const groups = [eligible.slice(0, count)];
    if (branch === "multiple") groups.push(eligible.slice(3));
    for (const [index, group] of groups.entries()) {
      const top = p.zone("main-deck").slice(0, group.length),
        n = p.zone("memory").length;
      activateFor(p.cards(angelicChanneling, { zone: "hand" })[0]!, 2);
      passEffectsStack(game);
      if (!index)
        for (const bad of [[p.card(reclaim)], [initial], eligible, [eligible[0]!, eligible[0]!]])
          expect(() =>
            answerDecision(
              game,
              "resolve-effect-choice",
              bad.map((r) => r.objectId),
            ),
          ).toThrow();
      const fromMemory = group.filter((c) => object(c).zone === "memory").length;
      answerDecision(
        game,
        "resolve-effect-choice",
        group.map((r) => r.objectId),
      );
      passEffectsStack(game);
      for (const c of group) expect(object(c).zone).toBe("banishment");
      for (const c of top) expect(object(c).zone).toBe("memory");
      expect(p.zone("memory")).toHaveLength(n + 2 + group.length - fromMemory);
    }
    if (branch === "other player") {
      advanceToMain(game, q.id);
      for (let i = 0; i < 3; i++) {
        q.activate(q.cards(raise, { zone: "hand" })[0]!);
        passEffectsStack(game);
      }
      expect(currentDecision(game)).toBeFalsy();
      expect(p.zone("banishment")).toHaveLength(4);
      advanceToMain(game, p.id);
    }
    p.activate(p.cards(raise, { zone: "hand" })[0]!);
    passEffectsStack(game);
    expect(currentDecision(game)).toBeFalsy();
    expect(p.zone("banishment")).toHaveLength(count + groups.length);
    const { p: restored, game: g, object: read } = resumeScenario(game);
    restored.activate(restored.card(raise, { zone: "hand" }));
    passEffectsStack(g);
    const decision = currentDecision(g);
    if (decision?.kind === "order-triggered-abilities")
      answerDecision(g, decision.kind, decision.pendingTriggerIds);
    const remaining = groups
      .filter((group) => group.length)
      .map((group) => group.map((c) => c.objectId));
    let deck = restored.zone("main-deck").map((c) => c.objectId);
    while (remaining.length) {
      passEffectsStack(g);
      const split = currentDecision(g);
      if (split?.kind !== "resolve-move-partition")
        throw new Error(`Expected partition, got ${split?.kind}`);
      const pos = remaining.findIndex((ids) => ids.includes(split.objectIds[0]!));
      expect(pos).toBeGreaterThanOrEqual(0);
      const group = remaining.splice(pos, 1)[0]!;
      expect(new Set(split.objectIds)).toEqual(new Set(group));
      expect(() =>
        answerDecision(g, split.kind, { partitions: [group, [initial.objectId]] }),
      ).toThrow();
      const top = group.slice(1).reverse(),
        bottom = group.slice(0, 1);
      answerDecision(g, split.kind, { partitions: [top, bottom] });
      deck = [...top, ...deck, ...bottom];
    }
    passEffectsStack(g);
    expect(currentDecision(g)).toBeFalsy();
    expect(restored.zone("main-deck").map((c) => c.objectId)).toEqual(deck);
    expect(restored.zone("banishment")).toEqual([initial]);
    expect(read(initial).zone).toBe("banishment");
    expect(g.state.delayedTriggers).toHaveLength(0);
  });
