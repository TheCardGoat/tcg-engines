import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type { AcActionCard, AcClashCard } from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";
const blockade = getCard("ac-ac2-097");
const body: AcClashCard = {
  id: "blockade-body",
  name: "Body",
  cardType: "clash",
  colors: [],
  cost: { total: 0 },
  attack: 1,
  defense: 8,
};
const second: AcClashCard = { ...body, id: "blockade-second", name: "Second" };
const third: AcClashCard = { ...body, id: "blockade-third", name: "Third" };
const forcing: AcClashCard = {
  ...body,
  id: "blockade-forcing",
  name: "Forcing",
  abilities: [
    {
      kind: "activated",
      counter: "attack",
      text: "Force an opposing card to attack this.",
      effects: [
        {
          type: "forceAttack",
          target: {
            type: "card",
            cardTypes: ["clash"],
            zones: ["clash"],
            controller: "opponent",
            chosen: true,
          },
        },
      ],
    },
  ],
};
const resource: AcActionCard = {
  id: "blockade-resource",
  name: "Resource",
  cardType: "action",
  colors: ["blue"],
  cost: { total: 0 },
  subtype: "basic",
  effects: [],
};
const ready: AcActionCard = {
  ...resource,
  id: "blockade-ready",
  name: "Ready",
  effects: [
    {
      type: "ready",
      target: { type: "card", cardTypes: ["clash"], zones: ["clash"], controller: "friendly" },
    },
  ],
};
const cancel: AcActionCard = {
  ...resource,
  id: "blockade-cancel",
  name: "Cancel",
  subtype: "quick",
  counterTags: ["counter-attack"],
  effects: [{ type: "negateAttack" }],
};
const negate: AcActionCard = {
  ...cancel,
  id: "blockade-negate",
  name: "Negate",
  counterTags: ["counter-play"],
  effects: [{ type: "negate" }],
};
function settle(game: Spec) {
  for (let n = 0; n < 30 && game.state.responseWindow && !game.state.pendingChoices.length; n++)
    game.asPlayer(game.state.responseWindow.openFor).passRound();
}
function setup() {
  return Spec.fromFixture({
    definitions: [body, second, third, forcing, resource, ready, cancel, negate],
    playerOne: {
      clash: [body, second, third],
      hand: [ready, negate],
      deck: [resource, resource, resource],
    },
    playerTwo: {
      hand: [blockade, blockade, cancel],
      clash: [{ card: forcing, ready: false }],
      resource: [resource, resource, resource, resource],
      deck: [resource, resource, resource],
    },
  });
}
function restrict() {
  const game = setup();
  game.playerOne.attack(body, game.playerTwo.contender());
  game.playerTwo.respond(game.playerTwo.hand(blockade));
  settle(game);
  game.clashToDamage();
  return game;
}
it("Streak Blockade allows exactly one further attack, then rejects declarations atomically", () => {
  const game = restrict();
  expect(game.state.attacksDeclaredByPlayer["player-one"]).toBe(1);
  game.playerOne.attack(second, game.playerTwo.contender());
  game.clashToDamage();
  const before = structuredClone(game.state);
  expect(game.playerOne.attackFail(third, game.playerTwo.contender())).toContain("further attacks");
  expect(game.state).toEqual(before);
  expect(game.playerOne.at(third, "clash").ready).toBe(true);
});
it("an invalid target does not consume the one remaining attack", () => {
  const game = restrict();
  const before = structuredClone(game.state);
  expect(game.playerOne.attackFail(second, game.playerOne.contender())).toBeTruthy();
  expect(game.state).toEqual(before);
  game.playerOne.attack(second, game.playerTwo.contender());
  game.clashToDamage();
  expect(game.playerOne.attackFail(third, game.playerTwo.contender())).toContain("further attacks");
});
it("a further attack still counts when it is negated", () => {
  const game = restrict();
  game.playerOne.attack(second, game.playerTwo.contender());
  game.playerTwo.respond(cancel);
  settle(game);
  expect(game.state.clash).toBeNull();
  expect(game.playerOne.attackFail(third, game.playerTwo.contender())).toContain("further attacks");
});
it("another Blockade cannot renew an existing exhausted allowance", () => {
  const game = restrict();
  game.playerOne.attack(second, game.playerTwo.contender());
  game.playerTwo.respond(game.playerTwo.hand(blockade));
  settle(game);
  game.clashToDamage();
  expect(game.playerOne.attackFail(third, game.playerTwo.contender())).toContain("further attacks");
  expect(game.state.attackDeclarationLimitByPlayer["player-one"]).toBe(2);
});
it("readied repeat attacks count against the same player's allowance", () => {
  const game = restrict();
  game.playerOne.play(ready);
  settle(game);
  game.playerOne.attack(body, game.playerTwo.contender());
  game.clashToDamage();
  expect(game.playerOne.attackFail(second, game.playerTwo.contender())).toContain(
    "further attacks",
  );
});
it("a copied match retains the remaining declaration allowance", () => {
  const original = restrict();
  const copy = Spec.fromState(structuredClone(original.state));
  copy.playerOne.attack(second, copy.playerTwo.contender());
  copy.clashToDamage();
  expect(copy.playerOne.attackFail(third, copy.playerTwo.contender())).toContain("further attacks");
  original.playerOne.attack(third, original.playerTwo.contender());
  expect(original.state.clash).toBeTruthy();
});
it("the declaration limit expires for the next turn and does not restrict the caster", () => {
  const game = restrict();
  game.playerOne.attack(second, game.playerTwo.contender());
  game.clashToDamage();
  game.playerOne.endTurn();
  game.playerTwo.passRound();
  expect(game.state.attackDeclarationLimitByPlayer).toEqual({});
  game.playerTwo.attack(forcing, game.playerOne.contender());
  game.clashToDamage();
  game.playerTwo.endTurn();
  game.playerOne.passRound();
  game.playerOne.attack(third, game.playerTwo.contender());
  expect(game.state.clash).toBeTruthy();
});
it("a negated Blockade installs no attack restriction", () => {
  const game = setup();
  game.playerOne.attack(body, game.playerTwo.contender());
  game.playerTwo.respond(game.playerTwo.hand(blockade));
  game.playerOne.respond(negate);
  settle(game);
  game.clashToDamage();
  game.playerOne.attack(second, game.playerTwo.contender());
  game.clashToDamage();
  game.playerOne.attack(third, game.playerTwo.contender());
  expect(game.state.clash).toBeTruthy();
});
it("an exhausted allowance makes a forced attack unable and permits ending the turn", () => {
  const game = restrict();
  game.playerOne.attack(second, game.playerTwo.contender());
  game.playerTwo.activate(forcing, 0, game.playerOne.at(second, "clash"));
  settle(game);
  game.clashToDamage();
  game.playerOne.play(ready);
  settle(game);
  expect(game.playerOne.at(second, "clash").temporaryMods.some((mod) => mod.forcedAttack)).toBe(
    true,
  );
  expect(game.playerOne.attackFail(second, game.playerTwo.at(forcing, "clash"))).toContain(
    "further attacks",
  );
  game.playerOne.endTurn();
  expect(game.state.activePlayer).toBe("player-two");
});
