import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import { effectiveKeywords } from "../../index.ts";
import { Spec } from "../../testing/index.ts";
import {
  drainChoices,
  planSweep,
  playFromP1,
  resolveTargetChoice,
  startSweep,
  VANILLA_CLASH,
} from "./helpers.ts";

it("Mean-Streak, Swift Sentry: Portal changes keywords and a Streak Counter adds +1/+1", () => {
  const sentry = getCard("ac-ac4-103");
  const unstoppable = getCard("ac-st2-003");
  if (sentry.cardType !== "clash" || unstoppable.cardType !== "clash")
    throw new Error("Missing Clash cards");
  const sweep = startSweep(planSweep([sentry, unstoppable], { attachPips: { white: 4 } }));
  const { p1, game } = sweep;
  const source = playFromP1(sweep, sentry);
  expect(effectiveKeywords(game.state, source.instanceId)).toContain("interception");
  expect(effectiveKeywords(game.state, source.instanceId)).not.toContain("superspeed");
  playFromP1(sweep, unstoppable);
  resolveTargetChoice(sweep, source);
  expect(p1.atk(source)).toBe(sentry.attack + 1);
  expect(p1.dfn(source)).toBe(sentry.defense + 1);
  p1.activatePortal();
  expect(effectiveKeywords(game.state, source.instanceId)).toContain("superspeed");
  expect(effectiveKeywords(game.state, source.instanceId)).not.toContain("interception");
  p1.activatePortal();
  expect(effectiveKeywords(game.state, source.instanceId)).toContain("interception");
  expect(effectiveKeywords(game.state, source.instanceId)).not.toContain("superspeed");
});

it("Magnate, Full of Rage: only friendly Magnate cards get the green pip discount", () => {
  const rage = getCard("ac-ac3-038");
  const magnate = getCard("ac-ac1-028");
  const sonoro = getCard("ac-ac1-027");
  const game = Spec.fromFixture({
    playerOne: { clash: [rage], hand: [magnate, sonoro] },
    playerTwo: { hand: [magnate] },
  });
  const { playerOne: p1, playerTwo: p2 } = game;
  // No resources: the Magnate's G becomes zero; Sonoro's G stays payable.
  expect(p1.playFail(sonoro)).toContain("resources");
  const played = p1.play(magnate);
  p2.passRound();
  expect(game.zone(played)).toBe("clash");
  p1.endTurn();
  p2.turn("skip");
  expect(p2.playFail(magnate)).toContain("resources");
});

it("Clarity, Omniscient Duelist: attacks Foretell only while a Weapon is attached", () => {
  const clarity = getCard("ac-ac3-065");
  const binoculars = getCard("ac-ac1-016");
  const game = Spec.fromFixture({
    playerOne: { clash: [clarity], accessory: [binoculars], resource: [binoculars] },
    playerTwo: { contender: getCard("ac-ac1-096") },
  });
  const { playerOne: p1, playerTwo: p2 } = game;
  const source = p1.at(clarity, "clash");
  p1.attack(source, p2.contender());
  game.resolveTriggerOrder();
  expect(game.state.pendingChoices).toHaveLength(0);
  p2.passRound();
  game.clashToDamage();
  game.resolveTriggerOrder();
  p1.endTurn();
  p2.turn("skip");
  p2.endTurn();
  p1.turn("skip");
  p1.attach(binoculars, source);
  const deckBefore = [...game.state.deckOrder[p1.playerId]];
  p1.attack(source, p2.contender());
  game.resolveTriggerOrder();
  // Decline the Binoculars' separate optional Attack trigger first.
  const weaponChoice = game.state.pendingChoices[0];
  if (weaponChoice?.kind === "option")
    game.run({
      type: "resolveChoice",
      playerId: weaponChoice.playerId,
      choiceId: weaponChoice.id,
      optionId: "no",
    });
  const choice = game.state.pendingChoices[0];
  expect(choice?.kind).toBe("modal");
  if (!choice || choice.kind !== "modal") throw new Error("Missing Foretell choice");
  // Top/bottom options are private choices owned by Clarity's controller.
  expect(choice.playerId).toBe(p1.playerId);
  game.run({ type: "resolveChoice", playerId: p1.playerId, choiceId: choice.id, optionId: "1" });
  expect(game.state.deckOrder[p1.playerId]).toEqual([...deckBefore.slice(1), deckBefore[0]]);
});

it.each(["ac-ac1-016", "ac-ac1-113"])(
  "Siberia: either player attaches and detaches %s without its black/red pip",
  (weaponId) => {
    const siberia = getCard("ac-st2-007");
    const weapon = getCard(weaponId);
    const game = Spec.fromFixture({
      activePlayer: "player-two",
      playerOne: { clashground: [siberia] },
      playerTwo: { clash: [VANILLA_CLASH], accessory: [weapon] },
    });
    const p2 = game.playerTwo;
    const source = p2.at(weapon, "accessory");
    p2.attach(source, VANILLA_CLASH);
    expect(source.attachedTo).toBe(p2.at(VANILLA_CLASH, "clash").instanceId);
    p2.detach(source);
    expect(game.zone(source)).toBe("accessory");
  },
);

it("Siberia: removes printed and Portal-granted Superspeed from either side", () => {
  const siberia = getCard("ac-st2-007");
  const swift = getCard("ac-ac4-103");
  const speedster = getCard("ac-ac1-079");
  const game = Spec.fromFixture({
    portalOpen: true,
    playerOne: { clashground: [siberia], clash: [swift] },
    playerTwo: { clash: [speedster] },
  });
  expect(effectiveKeywords(game.state, game.playerOne.at(swift, "clash").instanceId)).not.toContain(
    "superspeed",
  );
  expect(
    effectiveKeywords(game.state, game.playerTwo.at(speedster, "clash").instanceId),
  ).not.toContain("superspeed");
  game.playerOne.endTurn();
  drainChoices(game, "no");
});
