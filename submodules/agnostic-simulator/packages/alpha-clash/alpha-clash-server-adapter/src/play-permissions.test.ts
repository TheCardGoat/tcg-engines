import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import { stagedCardData } from "@tcg/alpha-clash-cards/review";
import { Spec } from "@tcg/alpha-clash-engine/testing";
import { buildInteractionSubmission } from "@tcg/protocol";
import { AlphaClashServerEngine } from "./alpha-clash-server-engine";

it("shows only the granted Contender Weapon as playable and keeps the normal attach price separate", () => {
  const hero = stagedCardData.find((c) => c.id === "ac-ac4-033");
  if (!hero) throw Error("Missing staged Khagan");
  const helm = getCard("ac-ac4-156"),
    mace = getCard("ac-ac4-054");
  const g = Spec.fromFixture({
    definitions: stagedCardData,
    playerOne: { contender: hero, health: 15, oblivion: [helm, mace] },
  });
  const a = g.playerOne,
    selected = a.at(helm, "oblivion"),
    other = a.at(mace, "oblivion");
  a.activate(a.contender(), 3, selected);
  while (g.state.responseWindow) g.asPlayer(g.state.responseWindow.openFor).passRound();
  const engine = new AlphaClashServerEngine(JSON.parse(JSON.stringify(g.state)), {
    p1: "player-one",
    p2: "player-two",
  });
  const view = engine.getInteractionView("p1");
  const action = view.actions.find((a) => a.id === `playCard:${selected.instanceId}`);
  if (!action) throw Error("Missing Weapon permission");
  expect(action.enabled).toBe(true);
  expect(action.inputs.map((i) => i.id)).not.toContain("resourcePayment");
  expect(view.actions.some((a) => a.id === `playCard:${other.instanceId}`)).toBe(false);
  const result = engine.submitInteraction(
    "p1",
    buildInteractionSubmission({ view, action, values: {} }),
    { gameId: "khagan", sourceAuthority: "server" },
  );
  expect(result.success, JSON.stringify(result)).toBe(true);
  expect(engine.state.cards[other.instanceId].zone).toBe("oblivion");
  expect(engine.state.cards[selected.instanceId].attachedTo).toBeUndefined();
});
