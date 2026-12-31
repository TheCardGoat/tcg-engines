import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import { stagedCardData } from "@tcg/alpha-clash-cards/review";
import { Spec } from "@tcg/alpha-clash-engine/testing";
import { buildInteractionSubmission, type InteractionSubmission } from "@tcg/protocol";
import { AlphaClashServerEngine } from "./alpha-clash-server-engine";
import { alphaClashHeuristicCommand, ALPHA_CLASH_HEURISTICS } from "./heuristic";

function staged(code: number) {
  const card = stagedCardData.find((row) => row.id === "ac-ac8-" + String(code).padStart(3, "0"));
  if (!card) throw Error("Missing staged card " + code);
  return card;
}
function saved(g: Spec, source: string) {
  const engine = new AlphaClashServerEngine(JSON.parse(JSON.stringify(g.state)), {
    p1: "player-one",
    p2: "player-two",
  });
  const view = engine.getInteractionView("p1");
  const action = view.actions.find((a) => a.id === `playCard:${source}`);
  if (!action) throw Error("No saved play");
  const route = action.inputs.find((i) => i.id === "manifestRoute");
  if (route?.kind !== "option-selection") throw Error("Missing Manifest route");
  const submit = (values: InteractionSubmission["values"]) =>
    engine.submitInteraction("p1", buildInteractionSubmission({ view, action, values }), {
      gameId: "manifest",
      sourceAuthority: "server",
    });
  return { engine, action, options: route.options, submit };
}
it.each([3, 4])(
  "Endless Cycle needs four cards to diminish, even on a saved match (deck %s)",
  (length) => {
    const card = getCard("ac-ac8-181"),
      body = getCard("ac-ac3-007");
    const g = Spec.fromFixture({
      playerOne: { deck: length, hand: [card], oblivion: [body, body, body, body] },
    });
    const source = g.playerOne.hand(card).instanceId;
    const { options } = saved(g, source);
    expect(options.find((o) => o.id === "manifest")?.enabled).toBe(length === 4);
    const choice = alphaClashHeuristicCommand(
      g.state,
      "player-one",
      ALPHA_CLASH_HEURISTICS["meta-v2"],
    );
    if (length === 4) {
      expect(choice).toMatchObject({ type: "playCard", cardId: source, manifest: true });
      if (choice) g.run(choice);
      expect(g.state.manifestedThisTurn["player-one"]).toBe(true);
    } else expect(choice).not.toMatchObject({ type: "playCard", cardId: source, manifest: true });
  },
);
it("the hand play and the bot quote the same Relic and never take an opponent's payment", () => {
  const member = staged(17),
    relic = staged(96);
  const g = Spec.fromFixture({
    definitions: stagedCardData,
    playerOne: { hand: [member], accessory: [relic] },
    playerTwo: { accessory: [relic] },
  });
  const source = g.playerOne.hand(member).instanceId,
    payment = g.playerOne.at(relic, "accessory").instanceId,
    foreign = g.playerTwo.at(relic, "accessory").instanceId;
  const { engine, action, submit, options } = saved(g, source);
  expect(options).toMatchObject([
    { id: "normal", enabled: false },
    { id: "manifest", enabled: true },
  ]);
  expect(action.inputs.find((i) => i.id === "manifestPayment:0:0")).toMatchObject({
    candidates: [{ entity: { instanceId: payment } }],
  });
  expect(
    alphaClashHeuristicCommand(g.state, "player-one", ALPHA_CLASH_HEURISTICS["meta-v2"]),
  ).toMatchObject({ type: "playCard", cardId: source, manifest: true, manifestCardIds: [payment] });
  const before = structuredClone(engine.state);
  expect(submit({ manifestRoute: ["manifest"], "manifestPayment:0:0": [foreign] }).success).toBe(
    false,
  );
  expect(engine.state).toEqual(before);
  const result = submit({ manifestRoute: ["manifest"], "manifestPayment:0:0": [payment] });
  expect(result.success, JSON.stringify(result)).toBe(true);
  expect(engine.state.cards[payment].zone).toBe("hand");
  expect(engine.state.cards[foreign].zone).toBe("accessory");
});
it.each([true, false])(
  "Clash Buff can spend two counters from one or two sources (split %s)",
  (split) => {
    const card = staged(4),
      valen = staged(89),
      path = staged(27),
      relic = staged(96);
    const g = Spec.fromFixture({
      definitions: stagedCardData,
      playerOne: {
        hand: [card],
        clash: [valen],
        accessory: [
          { card: path, counters: { collection: split ? 1 : 2 } },
          { card: relic, counters: { collection: split ? 1 : 0 } },
        ],
      },
    });
    g.playerOne.attack(valen, g.playerTwo.contender());
    g.playerTwo.passRound();
    g.playerTwo.passRound();
    const { engine, submit } = saved(g, g.playerOne.hand(card).instanceId);
    const a = g.playerOne.at(path, "accessory").instanceId,
      b = g.playerOne.at(relic, "accessory").instanceId;
    const values = {
      manifestRoute: ["manifest"],
      "manifestPayment:0:0": [a],
      targetId: [g.playerOne.at(valen, "clash").instanceId],
    };
    const before = structuredClone(engine.state);
    expect(submit(values).success).toBe(false);
    expect(engine.state).toEqual(before);
    const result = submit({ ...values, "manifestPayment:0:1": [split ? b : a] });
    expect(result.success, JSON.stringify(result)).toBe(true);
    expect(engine.state.cards[a].counters.collection ?? 0).toBe(0);
    expect(engine.state.cards[b].counters.collection ?? 0).toBe(0);
  },
);
