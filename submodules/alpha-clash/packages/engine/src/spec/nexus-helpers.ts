import { getCard } from "@tcg/alpha-clash-cards";
import { stagedCardData } from "@tcg/alpha-clash-cards/review";
import { Spec } from "../testing/index.ts";

export function staged(id: number | string) {
  const full = typeof id === "number" ? "ac-ac8-" + String(id).padStart(3, "0") : id;
  const definition = stagedCardData.find((card) => card.id === full);
  if (!definition) throw new Error("Missing definition " + full);
  return definition;
}
export const red = getCard("ac-ac1-099"),
  blue = getCard("ac-ac1-074"),
  black = getCard("ac-ac1-003"),
  green = getCard("ac-ac1-027"),
  white = getCard("ac-ac1-050");
export function settle(g: Spec) {
  for (let i = 0; i < 60 && g.state.responseWindow && !g.state.pendingChoices.length; i++)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
  if (g.state.responseWindow && !g.state.pendingChoices.length)
    throw new Error("Response window did not close");
}
export function resolve(g: Spec, optionId: string) {
  const choice = g.state.pendingChoices[0];
  if (!choice) throw new Error("Expected a pending choice");
  g.run({ type: "resolveChoice", playerId: choice.playerId, choiceId: choice.id, optionId });
  settle(g);
}
export function select(g: Spec, label: string) {
  const choice = g.state.pendingChoices[0];
  if (!choice || choice.kind !== "modal")
    throw new Error("Expected a modal choice, got " + JSON.stringify(choice));
  const option = choice.options.find((o) => o.label.includes(label));
  if (!option)
    throw new Error("Missing " + label + " from " + choice.options.map((o) => o.label).join(" / "));
  resolve(g, option.id);
}
export function roundTrip(g: Spec) {
  return Spec.fromState(JSON.parse(JSON.stringify(g.state)));
}
export function spent(g: Spec) {
  return Object.values(g.state.cards)
    .filter((card) => card.controller === "player-one" && card.zone === "resource" && !card.ready)
    .map((card) => card.definitionId);
}

/** Resolve public choices with deterministic defaults only for ordering,
 * and only use the first legal target when the test supplies one. */
export function triggers(g: Spec) {
  for (let i = 0; i < 60; i++) {
    g.resolveOblivionOrder();
    g.resolveTriggerOrder();
    g.resolveTriggerTargets();
    settle(g);
    const p = g.state.pendingChoices[0];
    if (
      !p ||
      !(
        (p.kind === "ordering" && p.purpose === "oblivion") ||
        (p.kind === "modal" && p.triggerOrder) ||
        (p.kind === "target" && p.triggerTarget)
      )
    )
      return;
  }
  throw new Error("Unresolved triggers");
}

export function tokens(g: Spec, name: string, player = "player-one") {
  return Object.values(g.state.cards).filter(
    (card) =>
      card.controller === player &&
      card.isToken &&
      !card.tokenLeftPlay &&
      g.state.definitions[card.definitionId].name === name,
  );
}

export function gallery(code: string) {
  return staged("ac-" + code.toLowerCase());
}
