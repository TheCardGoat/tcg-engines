import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import { Spec } from "../testing/index.ts";

const body = getCard("ac-ac1-027");
const cases = (["player-one", "player-two"] as const).flatMap((active) =>
  ["counter", "obstruct", "attackerBuff", "defenderBuff", "beforeDamage", "beforeDamage"].map(
    (step, passes) => ({ active, step, passes }),
  ),
);

// Rules 504.2b-f: C2/C3/C5 belong to the defender, C4 to the attacker,
// and C6.1 passes from the attacker to the defender before damage.
it.each(cases)(
  "$active: rejects the non-priority seat at $step ($passes passes)",
  ({ active, step, passes }) => {
    const defender = active === "player-one" ? "player-two" : "player-one";
    const game = Spec.fromFixture({
      activePlayer: active,
      turnNumber: 3,
      playerOne: { clash: [body] },
      playerTwo: { clash: [body] },
    });
    game.asPlayer(active).attack(body, game.asPlayer(defender).contender());
    const progression = [defender, defender, active, defender, active] as const;
    for (const seat of progression.slice(0, passes)) game.asPlayer(seat).passRound();
    expect(game.state.clash?.step).toBe(step);
    const decision = passes === 2 || passes === 4 ? active : defender;
    const waiting = decision === "player-one" ? "player-two" : "player-one";
    const before = structuredClone(game.state);
    expect(game.asPlayer(waiting).passFail()).toMatch(/other player|priority/);
    expect(game.state).toEqual(before);
    game.asPlayer(decision).passRound();
    if (passes === 5) expect(game.state.clash).toBeNull();
    else if (passes === 4) expect(game.state.clash?.attackerPassedBeforeDamage).toBe(true);
    else expect(game.state.clash?.step).not.toBe(step);
    if (game.state.clash) game.clashToDamage();
    expect(game.state.clash).toBeNull();
  },
);
