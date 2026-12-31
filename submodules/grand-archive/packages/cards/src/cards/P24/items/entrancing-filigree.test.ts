import { entryConditionResponse, removeAllies } from "../../../testing/entry-condition-response.ts";
import { announceTrigger } from "../../../testing/announce-trigger.ts";
import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies, resumeScenario } from "../../../testing/card-scenario.ts";
import { atmosArmorTypeHermes } from "../../PRD/allies/atmos-armor-type-hermes.ts";
import { trainingSword } from "../../AMB/weapons/training-sword.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { entrancingFiligree } from "./entrancing-filigree.ts";
import { it, expect } from "vitest";

/** @covers vrf9n24b5a-a1 */
/** @covers vrf9n24b5a-a2 */
for (const branch of ["ally", "weapon", "source leaves first", "target leaves first"])
  it(`ties the tracked object to Filigree and returns it rested to its owner, ${branch}`, () => {
    const destroy = entryConditionResponse("destroy-my-items", {
      kind: "destroy",
      subject: {
        kind: "each",
        collection: {
          zones: ["field"],
          player: "controller",
          filter: { kind: "type", oneOf: ["ITEM"] },
        },
      },
    });
    const remove = removeAllies("opponent");
    const { game, p, q, object } = cardScenario(entrancingFiligree, {
      phase: "materialize",
      zones: {
        "material-deck": [entrancingFiligree],
        memory: copies(2),
        hand: [destroy, remove],
        field: [blitzMage],
        "main-deck": copies(3),
      },
      opponent: {
        field: [giantTortoise, atmosArmorTypeHermes, trainingSword],
        banishment: [blitzMage],
      },
    });
    const selected = branch === "weapon" ? q.card(trainingSword) : q.card(giantTortoise),
      filigree = p.card(entrancingFiligree),
      unrelated = q.card(blitzMage);
    p.materialize(entrancingFiligree);
    passEffectsStack(game);
    announceTrigger(
      game,
      [selected],
      [[p.card(blitzMage)], [q.zone("field")[0]!], [q.card(atmosArmorTypeHermes)], [unrelated]],
    );
    if (branch === "source leaves first") p.activate(destroy);
    if (branch === "target leaves first") p.activate(remove);
    passEffectsStack(game);
    expect(object(selected).zone).toBe(
      branch === "target leaves first" ? "graveyard" : "banishment",
    );
    advanceToMain(game, p.id);
    if (branch !== "source leaves first") p.activate(destroy);
    const copy = resumeScenario(game);
    passEffectsStack(copy.game);
    expect(copy.object(filigree).zone).not.toBe("field");
    expect(copy.object(unrelated).zone).toBe("banishment");
    if (branch === "source leaves first" || branch === "target leaves first") {
      expect(copy.object(selected).zone).toBe(
        branch === "source leaves first" ? "banishment" : "graveyard",
      );
      return;
    }
    expect(copy.object(selected).zone).toBe("field");
    expect(copy.object(selected).controllerId).toBe(q.id);
    expect(copy.object(selected).states.has("rested")).toBe(true);
    expect(
      copy.game.state.eventHistory.some(
        (event) =>
          event.type === "object-moved" &&
          event.objectId === selected.objectId &&
          event.to === "field" &&
          event.from === "banishment" &&
          event.entryStates?.includes("rested"),
      ),
    ).toBe(true);
  });
