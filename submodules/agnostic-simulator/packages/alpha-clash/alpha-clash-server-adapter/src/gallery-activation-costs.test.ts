import { expect, it } from "vite-plus/test";
import { getCard, accessory, clashCard, action } from "@tcg/alpha-clash-cards";
import { stagedCardData } from "@tcg/alpha-clash-cards/review";
import { Spec } from "@tcg/alpha-clash-engine/testing";
import { alphaClashSearchActor, alphaClashExpertCandidates } from "@tcg/alpha-clash-engine";
import {
  buildInteractionSubmission,
  EngineInteractionView,
  type InteractionSubmission,
} from "@tcg/protocol";
import { AlphaClashServerEngine } from "./alpha-clash-server-engine";

function gallery(card: string) {
  const face = stagedCardData.find((c) => c.id === "ac-" + card);
  if (!face) throw Error("Missing " + card);
  return face;
}
const haven = gallery("ac2-074"),
  paul = gallery("ac5-119"),
  prince = gallery("ac2-024"),
  conquest = gallery("ac2-049");
const relic = accessory({
  id: "relic",
  name: "Cheap Relic",
  subtype: "relic",
  cost: { total: 1 },
  colors: [],
  abilities: [],
});
const small = getCard("ac-ac2-056"),
  target = gallery("ac5-131"),
  other = getCard("ac-ac1-099");
const definitions = [...stagedCardData, relic];
const context = { sourceAuthority: "server" as const, gameId: "staged" };
function server(g: Spec) {
  return new AlphaClashServerEngine(JSON.parse(JSON.stringify(g.state)), {
    p1: "player-one",
    p2: "player-two",
  });
}
function submit(
  e: AlphaClashServerEngine,
  actor: string,
  id: string,
  values: InteractionSubmission["values"],
) {
  const view = e.getInteractionView(actor);
  EngineInteractionView.parse(view);
  const action = view.actions.find((a) => a.id === id);
  if (!action) throw Error("Missing " + id);
  const result = e.submitInteraction(
    actor,
    buildInteractionSubmission({ view, action, values }),
    context,
  );
  expect(result.success, result.error).toBe(true);
}
it("prioritizes both private Haven searches over mulligan prompts and resumes with the first player", () => {
  const seat = { contender: haven, deck: [relic, ...Array(12).fill(other)] };
  const g = Spec.fromFixture({
    definitions,
    playerOne: seat,
    playerTwo: seat,
    phase: { name: "setup" },
    turnNumber: 1,
    prepareOpeningHands: true,
    activePlayer: "player-two",
  });
  const e = server(g);
  for (const [actor, waiting] of [
    ["p2", "p1"],
    ["p1", "p2"],
  ]) {
    const choice = e.state.pendingChoices[0];
    if (choice?.kind !== "modal") throw Error("Missing search");
    expect(e.getActivePlayerId()).toBe(actor);
    expect(alphaClashSearchActor(e.state)).toBe(choice.playerId);
    const hidden = e.getInteractionView(waiting);
    expect(hidden.status).toBe("waiting");
    expect(JSON.stringify(hidden)).not.toContain(relic.name);
    const view = e.getInteractionView(actor);
    expect(view.status).toBe("choosing");
    expect(view.actions.some((a) => a.id.includes("Mulligan"))).toBe(false);
    const option = choice.options.find((o) => o.label === "Done");
    if (!option) throw Error("Missing decline option");
    submit(e, actor, "resolveChoice:" + choice.id, { selection: [option.id] });
  }
  expect(e.getActivePlayerId()).toBe("p2");
  expect(e.getInteractionView("p2").actions.some((a) => a.id === "declareMulligan:keep")).toBe(
    true,
  );
});
it("offers Paul as an obstructor for an engaged ally in both the server action and the native search", () => {
  const g = Spec.fromFixture({
    definitions,
    playerOne: { clash: [small] },
    playerTwo: { contender: paul, clash: [{ card: target, ready: false }] },
  });
  g.playerOne.attack(small, target);
  g.playerTwo.passRound();
  const id = g.playerTwo.contender().instanceId;
  expect(
    alphaClashExpertCandidates(g.state, "player-two").some(
      (c) => c.type === "declareObstructors" && c.obstructorIds.includes(id),
    ),
  ).toBe(true);
  const e = server(g);
  const input = e.getInteractionView("p2").actions.find((a) => a.id === "declareObstructors")
    ?.inputs[0];
  if (input?.kind !== "entity-selection") throw Error("Missing obstruction");
  expect(input.candidates.map((c) => c.entity.instanceId)).toEqual([id]);
  submit(e, "p2", "declareObstructors", { obstructorIds: [id] });
  // Server can pass forced intermediate steps and finish the clash.
  expect(e.state.cards[id].ready).toBe(false);
  expect(e.state.moveLog.some((entry) => entry.type === "effect.reveal" && entry.public)).toBe(
    true,
  );
});
it("submits a payment card independently of the opposing target", () => {
  const g = Spec.fromFixture({
    definitions,
    playerOne: { contender: conquest, health: 10, clash: [small] },
    playerTwo: { clash: [target] },
  });
  const e = server(g),
    id = "activateAbility:" + g.playerOne.contender().instanceId + ":2";
  const own = g.playerOne.at(small, "clash").instanceId,
    foe = g.playerTwo.at(target, "clash").instanceId;
  expect(
    e
      .getInteractionView("p1")
      .actions.find((a) => a.id === id)
      ?.inputs.map((i) => i.id),
  ).toEqual(["targetId", "targetIds"]);
  submit(e, "p1", id, { targetId: [own], targetIds: [foe] });
  expect(e.state.cards[own].ready).toBe(false);
  expect(e.state.cards[foe].ready).toBe(false);
});
it("submits selected discards for the Prince and never asks for X separately", () => {
  const g = Spec.fromFixture({
    definitions,
    playerOne: { contender: prince, health: 12, hand: [other, small] },
    playerTwo: { clash: [target] },
  });
  const e = server(g),
    id = "activateAbility:" + g.playerOne.contender().instanceId + ":1";
  const hand = [other, small].map((c) => g.playerOne.hand(c).instanceId),
    foe = g.playerTwo.at(target, "clash").instanceId;
  expect(
    e
      .getInteractionView("p1")
      .actions.find((a) => a.id === id)
      ?.inputs.map((i) => i.id),
  ).toEqual(["targetId", "discardCostIds"]);
  expect(
    alphaClashExpertCandidates(g.state, "player-one").some(
      (c) => c.type === "activateAbility" && c.discardCostIds?.length === 2,
    ),
  ).toBe(true);
  submit(e, "p1", id, { targetId: [foe], discardCostIds: hand });
  expect(hand.map((h) => e.state.cards[h].zone)).toEqual(["oblivion", "oblivion"]);
  expect(Spec.fromState(e.state).playerTwo.dfn(target)).toBe(1);
});

it("304.10 shows a revealed Abysmal Doom in a legal window and keeps the set-turn gate", () => {
  const cao = gallery("ac3-056"),
    doom = gallery("ac2-015"),
    black = getCard("ac-ac1-003");
  for (const turn of [1, 3]) {
    const g = Spec.fromFixture({
      definitions,
      turnNumber: 3,
      playerOne: { contender: cao, hand: [small], resource: [getCard("ac-ac1-050")] },
      playerTwo: {
        accessory: [{ card: doom, faceDown: true, setOnTurn: turn }],
        resource: [black],
      },
    });
    g.playerOne.activate(g.playerOne.contender(), 0, doom);
    expect(g.playerTwo.faceDown(doom)).toBe(false);
    g.playerOne.play(small);
    const e = server(g);
    const id = "respond:" + g.playerTwo.at(doom, "accessory").instanceId;
    expect(e.getInteractionView("p2").actions.some((a) => a.id === id)).toBe(turn === 1);
    if (turn === 1) submit(e, "p2", id, { xValue: 1 });
  }
});
it("400.11 exposes the correct response line before Ambush from hand", () => {
  const plan = gallery("ac4-p01"),
    ambush = getCard("ac-ac3-007"),
    white = getCard("ac-ac1-050");
  const g = Spec.fromFixture({
    definitions,
    portalOpen: true,
    playerOne: { hand: [small, small], resource: [white, white] },
    playerTwo: { accessory: [{ card: plan, faceDown: true }], hand: [ambush], resource: [other] },
  });
  const id = "respond:" + g.playerTwo.hand(ambush).instanceId;
  g.playerOne.play(small);
  const first = server(g).getInteractionView("p2");
  expect(first.actions.some((a) => a.id === id)).toBe(false);
  const trap = first.actions.find(
    (a) => a.id === "respond:" + g.playerTwo.at(plan, "accessory").instanceId,
  );
  expect(trap).toBeDefined();
  expect(trap?.inputs.map((i) => i.id)).not.toContain("targetId");
  g.playerTwo.respond(plan);
  while (g.state.responseWindow) g.asPlayer(g.state.responseWindow.openFor).passRound();
  g.playerOne.play(small);
  const e = server(g);
  expect(e.getInteractionView("p2").actions.find((a) => a.id === id)?.enabled).toBe(true);
  submit(e, "p2", id, {});
});

it.each([0, 1, 2])("submits a native attachment payment spending %i Temper Counters", (n) => {
  const fangyin = gallery("ac7-040"),
    dueling = gallery("ac7-201"),
    resource = getCard("ac-ac1-027");
  const g = Spec.fromFixture({
    definitions,
    playerOne: {
      contender: fangyin,
      health: 25,
      resource: [resource, resource],
      accessory: [{ card: dueling, counters: { temper: 2 } }],
    },
  });
  const e = server(g),
    weaponId = g.playerOne.at(dueling, "accessory").instanceId,
    targetId = g.playerOne.contender().instanceId;
  const id = "attachWeapon:" + weaponId,
    action = e.getInteractionView("p1").actions.find((a) => a.id === id);
  const option = action?.inputs.find(
    (i) => i.kind === "option-selection" && i.id === "attachmentPayment",
  );
  if (option?.kind !== "option-selection") throw Error("Missing attachment payments");
  expect(option.options).toHaveLength(3);
  expect(
    e.dispatch("attachWeapon", "p1", { weaponId, targetId, attachmentPayment: "99" }, context)
      .success,
  ).toBe(false);
  expect(
    e.dispatch(
      "attachWeapon",
      "p1",
      { weaponId, targetId, spendTemper: "green", spendTemperCount: 3 },
      context,
    ).success,
  ).toBe(false);
  submit(e, "p1", id, { targetId: [targetId], attachmentPayment: [option.options[n].id] });
  expect(e.state.cards[weaponId].attachedTo).toBe(targetId);
  expect(e.state.cards[weaponId].counters.temper).toBe(2 - n);
  expect(
    Object.values(e.state.cards).filter((c) => c.zone === "resource" && !c.ready),
  ).toHaveLength(2 - n);
});
it("the server can play the engine's chosen discount when the normal Weapon cost is unaffordable", () => {
  const fangyin = gallery("ac7-040"),
    dueling = gallery("ac7-201");
  const g = Spec.fromFixture({
    definitions,
    playerOne: {
      contender: fangyin,
      health: 25,
      accessory: [{ card: dueling, counters: { temper: 2 } }],
    },
  });
  const e = server(g),
    weaponId = g.playerOne.at(dueling, "accessory").instanceId;
  const action = e
    .getInteractionView("p1")
    .actions.find((a) => a.id === "attachWeapon:" + weaponId);
  expect(action?.enabled).toBe(true);
  const command = alphaClashExpertCandidates(e.state, "player-one").find(
    (c) => c.type === "attachWeapon" && c.weaponId === weaponId,
  );
  if (!command || command.type !== "attachWeapon") throw Error("No native attachment proposal");
  expect(command.spendTemperCount).toBe(2);
  expect(e.dispatch("attachWeapon", "p1", { ...command }, context).success).toBe(true);
  expect(e.state.cards[weaponId].attachedTo).toBe(g.playerOne.contender().instanceId);
  expect(e.state.cards[weaponId].counters.temper).toBe(0);
});

it("AC7-174 shows only colorless payment options plus the exact health conversion on the server", () => {
  const entropy = gallery("ac7-174"),
    forces = gallery("ac7-113");
  const g = Spec.fromFixture({
    definitions,
    playerOne: { contender: entropy, health: 31, hand: [forces], resource: [other, small] },
  });
  const e = server(g);
  const id = "playCard:" + g.playerOne.hand(forces).instanceId;
  const a = e.getInteractionView("p1").actions.find((action) => action.id === id);
  const cost = a?.inputs.find((input) => input.id === "resourcePayment");
  if (cost?.kind !== "option-selection") throw Error("Missing resource choice");
  expect(cost.text?.key).toContain("lose 2 health");
  expect(cost.options.map((o) => JSON.parse(o.id)[1])).toEqual(["colorless", "colorless"]);
  expect(e.state.players["player-one"].health).toBe(31);
  submit(e, "p1", id, { resourcePayment: cost.options.map((o) => o.id) });
  expect(e.state.players["player-one"].health).toBe(29);
  expect(Object.values(e.state.cards).filter((c) => c.zone === "resource" && c.ready)).toHaveLength(
    0,
  );
});

it.each(["send", "diminish"])(
  "uses a printed attachment alternative with no ready resources (%s)",
  (mode) => {
    const weapon = getCard(mode === "send" ? "ac-ac6-031" : "ac-ac6-174");
    const contender = gallery(mode === "send" ? "ac6-002" : "ac6-001");
    const thragor = getCard("ac-ac6-019");
    const g = Spec.fromFixture({
      definitions,
      playerOne: {
        contender,
        clash: [thragor],
        accessory: [weapon],
        deck: [other, other, other, other],
      },
    });
    const e = server(g),
      weaponId = g.playerOne.at(weapon, "accessory").instanceId,
      targetId = g.playerOne.contender().instanceId,
      paymentId = g.playerOne.at(thragor, "clash").instanceId;
    const id = "attachWeapon:" + weaponId,
      action = e.getInteractionView("p1").actions.find((a) => a.id === id);
    const options = action?.inputs.find(
      (i) => i.kind === "option-selection" && i.id === "attachmentPayment",
    );
    if (options?.kind !== "option-selection") throw Error("Missing printed payment");
    expect(options.options).toHaveLength(1);
    expect(options.options[0].text?.key).toContain(mode === "send" ? thragor.name : "Diminish 3");
    const before = structuredClone(e.state);
    const invalid = mode === "send" ? { sendForAttachId: targetId } : { diminishForAttach: 2 };
    expect(
      e.dispatch("attachWeapon", "p1", { weaponId, targetId, ...invalid }, context).success,
    ).toBe(false);
    expect(e.state).toEqual(before);
    submit(e, "p1", id, { targetId: [targetId], attachmentPayment: [options.options[0].id] });
    expect(e.state.cards[weaponId].attachedTo).toBe(targetId);
    expect(e.state.cards[paymentId].zone).toBe(mode === "send" ? "oblivion" : "clash");
    expect(e.state.deckOrder["player-one"]).toHaveLength(mode === "diminish" ? 1 : 4);
  },
);

it("AC5-027 offers the host's controller exactly one discard, including on resumed turns", () => {
  const unit = clashCard({
    id: "guard",
    name: "Guard",
    attack: 4,
    defense: 6,
    colors: [],
    affiliation: "alpha",
    cost: { total: 3 },
  });
  const smoke = getCard("ac-ac5-027"),
    launcher = getCard("ac-ac4-025"),
    black = getCard("ac-ac1-003");
  const g = Spec.fromFixture({
    definitions: [...definitions, unit],
    playerOne: { accessory: [launcher, smoke], resource: [black, black] },
    playerTwo: { clash: [unit], hand: [other, small], deck: [black] },
  });
  const host = g.playerTwo.at(unit, "clash").instanceId,
    grenade = g.playerOne.at(smoke, "accessory").instanceId;
  g.playerOne.attach(launcher, g.playerOne.contender());
  g.playerOne.activate(launcher);
  const p = g.state.pendingChoices[0];
  if (p?.kind !== "modal") throw new Error("Missing launcher choices");
  g.run({ type: "resolveChoice", playerId: p.playerId, choiceId: p.id, optionId: p.options[0].id });
  g.playerOne.endTurn();
  g.playerTwo.turn("skip");
  const e = server(g),
    id = "activateAbility:" + host + ":0",
    source = g.playerTwo.hand(other).instanceId;
  const input = e.getInteractionView("p2").actions.find((a) => a.id === id)?.inputs;
  expect(input).toMatchObject([{ id: "discardCostIds", min: 1, max: 1 }]);
  const candidates = alphaClashExpertCandidates(g.state, "player-two").flatMap((c) =>
    c.type === "activateAbility" && c.cardId === host ? [c.discardCostIds] : [],
  );
  expect(candidates.length).toBeGreaterThan(1);
  expect(candidates.every((ids) => ids?.length === 1)).toBe(true);
  submit(e, "p2", id, { discardCostIds: [source] });
  expect(e.state.cards[source].zone).toBe("oblivion");
  expect(e.state.cards[grenade].zone).toBe("oblivion");
  expect(Spec.fromState(e.state).playerTwo.atk(unit)).toBe(4);
});

it("AC7-191 confirms the single valid two-name payment, prevents spoofed pairs and disables unaffordable detach", () => {
  const weapon = getCard("ac-ac7-191");
  const resource = getCard("ac-ac1-027");
  const g = Spec.fromFixture({
    definitions,
    playerOne: { health: 20, accessory: [weapon], oblivion: [small, other], hand: [resource] },
  });
  const e = server(g),
    weaponId = g.playerOne.at(weapon, "accessory").instanceId,
    targetId = g.playerOne.contender().instanceId;
  const id = "attachWeapon:" + weaponId,
    first = g.playerOne.at(small, "oblivion").instanceId,
    second = g.playerOne.at(other, "oblivion").instanceId;
  const options = e
    .getInteractionView("p1")
    .actions.find((a) => a.id === id)
    ?.inputs.find((i) => i.id === "attachmentPayment");
  if (options?.kind !== "option-selection") throw Error("No banish payment");
  expect(options.options).toHaveLength(1);
  expect(options.options[0].text?.key).toContain(small.name);
  expect(options.options[0].text?.key).toContain(other.name);
  expect(
    alphaClashExpertCandidates(g.state, "player-one").some(
      (c) =>
        c.type === "attachWeapon" &&
        c.weaponId === weaponId &&
        c.banishForAttachIds?.includes(first),
    ),
  ).toBe(true);
  const before = structuredClone(e.state);
  for (const pair of [
    [],
    [first],
    [first, first],
    [first, g.playerOne.hand(resource).instanceId],
  ]) {
    expect(
      e.dispatch("attachWeapon", "p1", { weaponId, targetId, banishForAttachIds: pair }, context)
        .success,
    ).toBe(false);
    expect(e.state).toEqual(before);
  }
  submit(e, "p1", id, { targetId: [targetId], attachmentPayment: [options.options[0].id] });
  expect([e.state.cards[first].zone, e.state.cards[second].zone]).toEqual(["banished", "banished"]);
  expect(e.state.cards[weaponId].attachedTo).toBe(targetId);
  expect(e.state.players["player-one"].health).toBe(19);
  expect(
    e.getInteractionView("p1").actions.find((a) => a.id === "detachWeapon:" + weaponId)?.enabled,
  ).toBe(false);
});

it("AC7-191 confirms a second payment for a full-price detach", () => {
  const weapon = getCard("ac-ac7-191");
  const g = Spec.fromFixture({
    definitions,
    playerOne: { health: 20, accessory: [weapon], oblivion: [small, other, target, relic] },
  });
  const weaponId = g.playerOne.at(weapon, "accessory").instanceId;
  g.run({
    type: "attachWeapon",
    playerId: "player-one",
    weaponId,
    targetId: g.playerOne.contender().instanceId,
    banishForAttachIds: [small, other].map((c) => g.playerOne.at(c, "oblivion").instanceId),
  });
  const e = server(g),
    id = "detachWeapon:" + weaponId;
  const payment = e
    .getInteractionView("p1")
    .actions.find((a) => a.id === id)
    ?.inputs.find((i) => i.id === "attachmentPayment");
  if (payment?.kind !== "option-selection") throw Error("No detach payment");
  expect(payment.options).toHaveLength(1);
  expect(payment.options[0].text?.key).toContain(target.name);
  expect(payment.options[0].text?.key).toContain(relic.name);
  submit(e, "p1", id, { attachmentPayment: [payment.options[0].id] });
  expect(e.state.cards[weaponId].attachedTo).toBeUndefined();
  expect(e.state.players["player-one"].health).toBe(18);
  for (const c of [relic, target])
    expect(e.state.cards[g.playerOne.at(c, "oblivion").instanceId].zone).toBe("banished");
});

it.each(["all", "regular"])(
  "AC5-149 lets the player pay with one card, attack with the other and choose %s",
  (route) => {
    const weapon = getCard("ac-ac5-149"),
      rogue = clashCard({
        id: "rogue",
        name: "Rogue",
        colors: [],
        affiliation: "rogue",
        attack: 3,
        defense: 6,
        cost: { total: 1 },
      }),
      guard = clashCard({ ...rogue, id: "guard", name: "Guard", affiliation: "alpha" }),
      high = action({
        id: "high",
        name: "High",
        colors: [],
        cost: { total: 4 },
        subtype: "basic",
        effects: [{ type: "draw", controller: "friendly", amount: 1 }],
      });
    const g = Spec.fromFixture({
      definitions: [...definitions, rogue, guard, high],
      playerOne: {
        hand: [high],
        accessory: [weapon],
        resource: [small, small, small, small],
        clash: [rogue, guard],
        deck: [small],
      },
    });
    const e = server(g),
      weaponId = g.playerOne.at(weapon, "accessory").instanceId,
      targetId = g.playerOne.at(rogue, "clash").instanceId,
      pay = g.playerOne.at(guard, "clash").instanceId;
    const id = "attachWeapon:" + weaponId,
      inputs = e.getInteractionView("p1").actions.find((a) => a.id === id)?.inputs;
    const hosts = inputs?.find((i) => i.id === "targetId"),
      prices = inputs?.find((i) => i.id === "attachmentPayment");
    if (hosts?.kind !== "entity-selection" || prices?.kind !== "option-selection")
      throw Error("No Weapon choices");
    expect(hosts.candidates.filter((c) => c.enabled).map((c) => c.entity.instanceId)).toEqual([
      targetId,
    ]);
    const price = prices.options.find((o) => o.text?.key.includes(guard.name));
    if (!price) throw Error("No Guard payment");
    submit(e, "p1", id, { targetId: [targetId], attachmentPayment: [price.id] });
    expect(e.state.cards[pay].zone).toBe("oblivion");
    const hit = Spec.fromState(e.state);
    hit.playerOne.attack(rogue, hit.playerTwo.contender());
    hit.clashToDamage();
    hit.resolveTriggerOrder();
    const post = server(hit),
      play = "playCard:" + g.playerOne.hand(high).instanceId;
    const actionInputs = post.getInteractionView("p1").actions.find((a) => a.id === play)?.inputs;
    const zero = actionInputs?.find((i) => i.id === "optionalDiscounts");
    if (zero?.kind !== "option-selection") throw Error("Missing zero option");
    expect(zero.options.map((o) => o.id)).toEqual(["all", "regular"]);
    const payment = actionInputs?.find((i) => i.id === "discountResourcePayment:regular");
    if (payment?.kind !== "option-selection") throw Error("No full price");
    expect(payment.min).toBe(4);
    submit(post, "p1", play, {
      optionalDiscounts: [route],
      ...(route === "regular"
        ? { [payment.id]: payment.options.slice(0, 4).map((o) => o.id) }
        : {}),
    });
    expect(
      Object.values(post.state.cards).filter((c) => c.zone === "resource" && !c.ready),
    ).toHaveLength(route === "regular" ? 4 : 0);
    expect(post.state.nextReduction["player-one"]).toEqual([]);
  },
);
