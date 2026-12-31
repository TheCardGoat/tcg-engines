import { expect, it } from "vite-plus/test";
import { action, clashCard, getCard } from "@tcg/alpha-clash-cards";
import { Spec } from "../testing/index.ts";
const overseer = getCard("ac-ac4-008"),
  filler = getCard("ac-ac2-025");
const body = clashCard({
  id: "overseer-body",
  name: "Body",
  affiliation: "alpha",
  colors: [],
  cost: { total: 0 },
  attack: 2,
  defense: 8,
});
const protect = action({
  id: "overseer-protect",
  name: "Protect",
  colors: [],
  cost: { total: 0 },
  subtype: "basic",
  effects: [
    {
      type: "preventSendingToOblivion",
      target: { type: "card", zones: ["clash"], chosen: true },
      duration: "endOfTurn",
    },
  ],
});
const negate = action({
  id: "overseer-negate",
  name: "Negate ability",
  colors: [],
  cost: { total: 0 },
  subtype: "quick",
  counterTags: ["counter-play"],
  effects: [{ type: "negate" }],
});
function settle(g: Spec) {
  for (let i = 0; i < 60 && g.state.responseWindow && !g.state.pendingChoices.length; i++)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
function fixture(open = false) {
  return Spec.fromFixture({
    definitions: [body, protect, negate],
    portalOpen: open,
    playerOne: {
      clash: [overseer, body, body],
      hand: [protect],
      oblivion: [filler],
      deck: [filler, filler],
    },
    playerTwo: { hand: [negate], oblivion: [body, body], deck: [filler, filler] },
  });
}
function activation(
  g: Spec,
  ids = g.playerTwo
    .instances(body)
    .filter((c) => c.zone === "oblivion")
    .slice(0, g.state.portalOpen ? 2 : 1)
    .map((c) => c.instanceId),
  sendIds = [g.playerOne.at(body, "clash").instanceId],
) {
  return {
    type: "activateAbility" as const,
    playerId: "player-one" as const,
    cardId: g.playerOne.at(overseer, "clash").instanceId,
    abilityIndex: 0,
    targetId: ids[0],
    targetIds: ids.slice(1),
    sendCostCardIds: sendIds,
  };
}
it.each([false, true])(
  "Overseer requires the send declaration and banishes only the declared cards, preserving usage through JSON (Portal %s)",
  (open) => {
    const g = fixture(open);
    const command = activation(g),
      targets = [command.targetId, ...command.targetIds],
      sent = command.sendCostCardIds[0];
    g.run(command);
    expect(g.state.cards[sent].zone).toBe("oblivion");
    for (const id of targets) expect(g.state.cards[id].zone).toBe("banished");
    expect(g.state.pendingChoices).toHaveLength(0);
    const saved = Spec.fromState(JSON.parse(JSON.stringify(g.state)));
    settle(saved);
    for (const id of targets) expect(saved.state.cards[id].zone).toBe("banished");
    expect(saved.state.cards[sent].zone).toBe("oblivion");
    expect(saved.playerOne.instances(body).filter((c) => c.zone === "clash")).toHaveLength(1);
    const before = structuredClone(saved.state);
    expect(
      saved.fail({
        ...command,
        targetId: saved.playerOne.at(filler, "oblivion").instanceId,
        targetIds: [],
      }),
    ).toContain("already been activated");
    expect(saved.state).toEqual(before);
  },
);
it.each([
  "missing-cost",
  "opponent-cost",
  "duplicate-cost",
  "split-oblivion",
  "duplicate-target",
  "too-few-targets",
])("Overseer rejects %s before paying or consuming its once-per-turn activation", (reason) => {
  const g = fixture(true);
  let command = activation(g);
  const own = g.playerOne.at(filler, "oblivion").instanceId;
  if (reason === "missing-cost") command = { ...command, sendCostCardIds: [] };
  if (reason === "opponent-cost") command = { ...command, sendCostCardIds: [command.targetId] };
  if (reason === "duplicate-cost")
    command = {
      ...command,
      sendCostCardIds: [...command.sendCostCardIds, ...command.sendCostCardIds],
    };
  if (reason === "split-oblivion") command = { ...command, targetIds: [own] };
  if (reason === "duplicate-target") command = { ...command, targetIds: [command.targetId] };
  if (reason === "too-few-targets") command = { ...command, targetIds: [] };
  const before = structuredClone(g.state);
  expect(g.fail(command)).toBeTruthy();
  expect(g.state).toEqual(before);
});
it("Overseer cannot pay with a Clash protected from sending", () => {
  const g = fixture();
  const sent = g.playerOne.at(body, "clash");
  g.playerOne.play(protect, sent);
  settle(g);
  const before = structuredClone(g.state);
  expect(g.fail(activation(g, undefined, [sent.instanceId]))).toContain("activation cost");
  expect(g.state).toEqual(before);
});
it("Overseer can send itself as the activation cost without losing the banish effect", () => {
  const g = fixture();
  const id = g.playerOne.at(overseer, "clash").instanceId,
    command = activation(g, undefined, [id]);
  g.run(command);
  expect(g.state.cards[id].zone).toBe("oblivion");
  settle(g);
  expect(g.state.cards[command.targetId].zone).toBe("banished");
});
it("Overseer can activate again on its next turn", () => {
  const g = fixture();
  const command = activation(g);
  g.run(command);
  settle(g);
  g.playerOne.endTurn();
  settle(g);
  g.playerTwo.turn("skip");
  g.playerTwo.endTurn();
  settle(g);
  g.playerOne.turn("skip");
  g.run(activation(g));
  settle(g);
  expect(g.playerTwo.instances(body).every((c) => c.zone === "banished")).toBe(true);
});

it("Overseer may target its controller's Oblivion", () => {
  const g = fixture();
  const target = g.playerOne.at(filler, "oblivion").instanceId;
  g.run(activation(g, [target]));
  expect(g.state.cards[target].zone).toBe("banished");
  expect(g.playerTwo.instances(body).every((card) => card.zone === "oblivion")).toBe(true);
});
it.each(["opponent-turn", "before-damage", "wrong-zone", "no-target"])(
  "Overseer rejects %s without paying or consuming its activation",
  (reason) => {
    const g = fixture();
    let command = activation(g);
    if (reason === "opponent-turn") {
      g.playerOne.endTurn();
      g.playerTwo.turn("skip");
    }
    if (reason === "before-damage") {
      g.playerOne.attack(g.playerOne.at(body, "clash"), g.playerTwo.contender());
      g.playerTwo.pass();
      g.playerTwo.pass();
      g.playerOne.pass();
      g.playerTwo.pass();
      expect(g.state.clash?.step).toBe("beforeDamage");
    }
    if (reason === "wrong-zone") command = { ...command, targetId: command.sendCostCardIds[0] };
    if (reason === "no-target") command = { ...command, targetId: "", targetIds: [] };
    const before = structuredClone(g.state);
    expect(g.fail(command)).toBeTruthy();
    expect(g.state).toEqual(before);
  },
);
it.each([false, true])(
  "Overseer keeps its declared target count when a payment trigger toggles the Portal (initially %s)",
  (open) => {
    const toggle = clashCard({
      ...body,
      id: "overseer-portal-donor",
      name: "Portal donor",
      affiliation: "alpha",
      abilities: [
        {
          kind: "triggered",
          text: "When sent, activate the Portal",
          trigger: { event: "sentToOblivion" },
          optional: true,
          effects: [{ type: "activatePortal" }],
        },
      ],
    });
    const g = Spec.fromFixture({
      definitions: [body, toggle],
      portalOpen: open,
      playerOne: { clash: [overseer, toggle] },
      playerTwo: { oblivion: [body, body] },
    });
    const command = activation(g, undefined, [g.playerOne.at(toggle, "clash").instanceId]);
    g.run(command);
    expect(g.state.standby).toHaveLength(1);
    expect(g.playerTwo.instances(body).every((card) => card.zone === "oblivion")).toBe(true);
    const saved = Spec.fromState(JSON.parse(JSON.stringify(g.state)));
    const choice = saved.state.pendingChoices[0];
    saved.run({
      type: "resolveChoice",
      playerId: choice.playerId,
      choiceId: choice.id,
      optionId: "yes",
    });
    expect(saved.state.portalOpen).toBe(!open);
    expect(saved.playerTwo.instances(body).filter((card) => card.zone === "banished")).toHaveLength(
      open ? 2 : 1,
    );
    expect(saved.state.standby).toHaveLength(0);
    expect(saved.state.responseWindow).toBeNull();
  },
);
