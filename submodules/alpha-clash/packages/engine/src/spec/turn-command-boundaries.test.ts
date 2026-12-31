import { expect, it } from "vite-plus/test";
import { clashCard, getCard } from "@tcg/alpha-clash-cards";
import { Spec } from "../testing/index.ts";
const body = getCard("ac-ac1-027"),
  discard = clashCard({
    id: "ordinary-portal-activation",
    name: "Ordinary Portal activation",
    colors: [],
    affiliation: "alpha",
    cost: { total: 0 },
    attack: 1,
    defense: 1,
    abilities: [
      {
        kind: "activated",
        text: "Discard this card from your hand: activate the Portal.",
        cost: { kind: "discardSelf" },
        effects: [{ type: "activatePortal" }],
      },
    ],
  });
// Rules 503.1d / 504.1 and 602.2: ordinary actions belong to the active seat.
it.each(
  (["player-one", "player-two"] as const).flatMap((actor) =>
    (["initiateClash", "activateAbility"] as const).map((move) => ({ actor, move })),
  ),
)("$actor cannot use $move on the opponent's turn, but can on its own", ({ actor, move }) => {
  const other = actor === "player-one" ? "player-two" : "player-one";
  for (const activePlayer of [other, actor] as const) {
    const g = Spec.fromFixture({
      definitions: [discard],
      activePlayer,
      playerOne: { clash: [body], hand: [discard] },
      playerTwo: { clash: [body], hand: [discard] },
    });
    const own = g.asPlayer(actor),
      opponent = g.asPlayer(other);
    const command =
      move === "initiateClash"
        ? {
            type: move,
            playerId: actor,
            attackerId: own.at(body, "clash").instanceId,
            targetId: opponent.contender().instanceId,
          }
        : {
            type: move,
            playerId: actor,
            cardId: own.at(discard, "hand").instanceId,
            abilityIndex: 0,
          };
    const before = structuredClone(g.state);
    if (activePlayer === other) {
      expect(g.fail(command)).toMatch(/active player|turn|Primary/);
      expect(g.state).toEqual(before);
    } else {
      g.run(command);
      if (move === "initiateClash") expect(g.state.phase.name).toBe("clash");
      else {
        expect(g.state.portalOpen).toBe(true);
        expect(g.state.cards[own.instances(discard)[0].instanceId].zone).toBe("oblivion");
      }
    }
  }
});
it("unknown play sources reject without throwing or changing the game", () => {
  const g = Spec.fromFixture();
  const before = structuredClone(g.state);
  expect(g.fail({ type: "playCard", playerId: "player-one", cardId: "missing" })).toContain(
    "Unknown card",
  );
  expect(g.state).toEqual(before);
});
