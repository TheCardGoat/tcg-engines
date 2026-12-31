import type { GrandArchiveAbilityDefinition, GrandArchiveAnyCard } from "@tcg/grand-archive-types";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import { expect, it } from "vitest";
import {
  restoreGrandArchiveMatchSnapshot,
  serializeGrandArchiveMatchSnapshot,
} from "@tcg/grand-archive-engine/simulator";

import { woodlandSquirrels } from "../cards/DOA/allies/woodland-squirrels.ts";
import { createClassBonusTestChampion } from "./class-bonus-test-champion.ts";
import { passEffectsStack } from "./decisions.ts";

/** Reach the next named player's recollection through public passes and materialization skips. */
export function advanceToRecollection(game: GrandArchiveTestEngine, playerId: string): void {
  const initialTurn = game.state.turn.number;
  for (let step = 0; step < 128; step++) {
    if (
      game.state.turn.number > initialTurn &&
      game.state.turn.playerId === playerId &&
      game.state.turn.phase === "recollection"
    )
      return;
    const wait = game.waitState();
    if (wait.kind === "materialization-choice") {
      game.player(wait.playerId).execute({ move: "skip-materialization" });
    } else if (wait.kind === "opportunity") {
      game.player(wait.playerId).pass();
    } else {
      throw new Error(`Unexpected ${wait.kind} while advancing to recollection`);
    }
  }
  throw new Error("Did not reach the next recollection in 128 steps");
}

export function proveAgingPotion({
  card,
  classBonus = false,
}: {
  readonly card: GrandArchiveAnyCard<GrandArchiveAbilityDefinition>;
  readonly classBonus?: boolean;
}): void {
  for (const actor of ["p1", "p2"])
    for (const matching of [false, true])
      for (const onField of [false, true])
        it(`${actor}: age at own recollection, class=${matching}, field=${onField}`, () => {
          const other = actor === "p1" ? "p2" : "p1";
          const champion = createClassBonusTestChampion(card, matching, "activation-discount");
          const zones = {
            field: onField ? [card] : [],
            graveyard: onField ? [] : [card],
            memory: [woodlandSquirrels],
            "main-deck": Array.from({ length: 8 }, () => woodlandSquirrels),
          };
          let game = GrandArchiveTestEngine.startFixture({
            playerOne: { id: actor, champion, zones },
            playerTwo: { id: other, champion, zones },
          });
          const source = game.player(actor).card(card).objectId;
          const opposing = game.player(other).card(card).objectId;
          const age = (id: typeof source) => game.state.objects[id]!.counters["named:age"] ?? 0;
          const enabled = onField && (!classBonus || matching);
          for (let cycle = 0; cycle < 2; cycle++) {
            advanceToRecollection(game, other);
            expect(age(source)).toBe(enabled ? cycle : 0);
            expect(age(opposing)).toBe(enabled ? cycle : 0);
            expect(game.state.stack).toHaveLength(enabled ? 1 : 0);
            if (cycle === 0) expect(game.player(other).zone("memory")).toHaveLength(1);
            passEffectsStack(game);
            expect(age(source)).toBe(enabled ? cycle : 0);
            expect(age(opposing)).toBe(enabled ? cycle + 1 : 0);
            advanceToRecollection(game, actor);
            expect(age(source)).toBe(enabled ? cycle : 0);
            expect(game.state.stack).toHaveLength(enabled ? 1 : 0);
            if (cycle === 0) expect(game.player(actor).zone("memory")).toHaveLength(1);
            game = GrandArchiveTestEngine.fromState(
              game.program,
              restoreGrandArchiveMatchSnapshot(
                game.program,
                JSON.parse(JSON.stringify(serializeGrandArchiveMatchSnapshot(game.state))),
              ),
            );
            passEffectsStack(game);
            expect(age(source)).toBe(enabled ? cycle + 1 : 0);
            expect(age(opposing)).toBe(enabled ? cycle + 1 : 0);
            if (cycle === 0) expect(game.player(actor).zone("memory")).toHaveLength(1);
          }
        });
}
