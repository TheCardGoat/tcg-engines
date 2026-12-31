import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import type {
  Action,
  GameState,
  Location,
  MoveLogDetail,
  MoveLogEntry,
  PlayerId,
  ResourcePool,
} from "./types.ts";

const poolLabel: Record<ResourcePool, string> = {
  general: "",
  spell: " (spells only)",
  unit: " (units only)",
  showdown: " (showdowns only)",
  gear: " (gear only)",
  permanentPlay: " (unit or gear plays only)",
};
const HIDDEN_ZONES = new Set(["deck", "runeDeck", "hand", "hidden", "removed"]);

/** Record an accepted decision once, including decisions that pause for the next prompt.
 * The reducer may replay a checkpoint internally. The prior visible history is authoritative. */
export function recordMoveLog(
  after: GameState,
  before: GameState,
  player: PlayerId,
  action: Action,
  legacy = false,
): void {
  if (before.suspendedAction) after.moveLog = structuredClone(before.moveLog ?? []);
  after.moveLog ??= [];
  const row = entry(after, before, player, action, legacy);
  after.moveLog.push(row);
  if ("modes" in action && action.modes?.length) {
    row.private.text += `. Chose mode ${action.modes.map((index) => index + 1).join(", ")}`;
  }
  if (action.type === "play") {
    if (action.accelerate) row.private.text += ". Used Accelerate";
    if (action.alternateCost) row.private.text += ". Used the alternate cost";
    if (action.payAdditional) row.private.text += ". Paid the additional cost";
    if (action.chosenTag) row.private.text += `. Chose ${action.chosenTag}`;
  }
  const outcomes: string[] = [];
  for (const event of after.events.slice(before.events.length)) {
    if (event.type === "resourcesSpent" && event.payment?.length) {
      const amounts = event.payment.map(
        ({ amount, resource, pool }) =>
          `${amount} ${resource === "energy" ? "energy" : resource + " power"}${poolLabel[pool]}`,
      );
      outcomes.push(
        `${event.player === player ? "Spent" : "Opponent spent"} ${amounts.join(" and ")}`,
      );
      continue;
    }
    if (event.amount === undefined) continue;
    const label =
      event.type === "combatDamage"
        ? "combat damage dealt"
        : event.type === "damagePrevented"
          ? "damage prevented"
          : event.type === "damageDoubled"
            ? "damage after doubling"
            : undefined;
    if (!label) continue;
    const unit = event.card && isPublic(after, event.card) ? nameOf(after, event.card) : "Unit";
    outcomes.push(`${unit}: ${event.amount} ${label}`);
  }
  if (outcomes.length) {
    for (const detail of [row.public, row.private]) detail.text += ". " + outcomes.join(". ");
  }
}

function entry(
  after: GameState,
  before: GameState,
  player: PlayerId,
  action: Action,
  legacy: boolean,
): MoveLogEntry {
  const [privateDetail, publicDetail] = describe(after, before, player, action, legacy);
  return {
    sequence: after.moveLog.length + 1,
    turn: before.turn,
    player,
    action: action.type,
    private: privateDetail,
    public: publicDetail,
  };
}

function describe(
  after: GameState,
  before: GameState,
  player: PlayerId,
  action: Action,
  legacy: boolean,
): [MoveLogDetail, MoveLogDetail] {
  switch (action.type) {
    case "mulligan": {
      if (!action.cards.length)
        return [{ text: "Kept their opening hand" }, { text: "Kept their opening hand" }];
      const names = action.cards.map((id) => nameOf(after, id)).join(", ");
      return [
        { text: `Mulliganed ${names}`, cardIds: [...action.cards] },
        { text: `Mulliganed ${action.cards.length} card${action.cards.length === 1 ? "" : "s"}` },
      ];
    }
    case "rune": {
      const publicName = isPublic(after, action.card);
      const name = nameOf(after, action.card);
      const gain = action.mode === "energy" ? "+1 energy" : "+1 power";
      return [
        { text: `Channeled ${name} (${gain})`, cardIds: [action.card], amount: 1 },
        {
          text: publicName ? `Channeled ${name} (${gain})` : `Channeled a rune (${gain})`,
          cardIds: publicName ? [action.card] : undefined,
          amount: 1,
        },
      ];
    }
    case "hide": {
      const at = locationLabel(after, action.location);
      return [
        {
          text: `Hid ${nameOf(after, action.card)} at ${at}`,
          cardIds: [action.card],
          location: action.location,
        },
        { text: `Hid a card at ${at}`, location: action.location },
      ];
    }
    case "play": {
      const instance = after.cards[action.card];
      const tookBack = instance && instance.zone === "hand";
      if (tookBack && after.suspendedAction)
        return [
          { text: `Started playing ${nameOf(after, action.card)}` },
          { text: "Started a play" },
        ];
      if (tookBack)
        return [
          { text: `Took back ${nameOf(after, action.card)}`, cardIds: [action.card] },
          { text: "Took back a play" },
        ];
      const name = instance ? nameOf(after, action.card) : "a card";
      const at = playLocationLabel(after, player, action);
      const costText = legacy ? legacyEnergyCost(before, after, player) : "";
      const targets = completedTargets(after, action);
      const targetText = targetsText(after, targets);
      const ids = [action.card, ...(targets ?? []).flat()];
      return [
        {
          text: `Played ${name} at ${at}${costText}${targetText}`,
          cardIds: ids,
          location: action.location,
        },
        {
          text: `Played ${isPublic(after, action.card) ? name : "a card"} at ${at}${targetText}`,
          cardIds: ids.filter((id) => isPublic(after, id)),
          location: action.location,
        },
      ];
    }
    case "activate": {
      const name = nameOf(after, action.card);
      const costText = legacy ? legacyEnergyCost(before, after, player) : "";
      const targets = completedTargets(after, action);
      const targetText = targetsText(after, targets);
      const ids = [action.card, ...(targets ?? []).flat()];
      return [
        {
          text: `Activated ${name} [${action.ability}]${costText}${targetText}`,
          cardIds: ids,
        },
        {
          text: `Activated ${isPublic(after, action.card) ? name : "a card"}${targetText}`,
          cardIds: ids.filter((id) => isPublic(after, id)),
        },
      ];
    }
    case "move": {
      const moved = visibleNames(after, action.cards);
      const at = locationLabel(after, action.destination);
      const ids = [...action.cards];
      return [
        {
          text: `Moved ${namesText(nameAll(after, action.cards))} to ${at}`,
          cardIds: ids,
          location: action.destination,
        },
        {
          text: `Moved ${namesText(moved.named, moved.hidden)} to ${at}`,
          cardIds: moved.named.length ? ids.filter((id) => isPublic(after, id)) : undefined,
          location: action.destination,
        },
      ];
    }
    case "pass":
      return [{ text: focusText(after, "Passed") }, { text: focusText(after, "Passed") }];
    case "endTurn":
      return [
        { text: `Ended their turn (turn ${before.turn})` },
        { text: `Ended their turn (turn ${before.turn})` },
      ];
    case "chooseLocation":
      return [
        { text: `Chose ${locationLabel(after, action.location)}`, location: action.location },
        { text: `Chose ${locationLabel(after, action.location)}`, location: action.location },
      ];
    case "chooseOption": {
      const prompt = before.prompt?.type === "choice" ? before.prompt : undefined;
      const label = prompt?.options[action.option]?.label;
      return [
        {
          text: label ? `Chose ${label}` : `Chose option ${action.option + 1}`,
          amount: action.option,
        },
        { text: !legacy && prompt?.publicChoice && label ? `Chose ${label}` : "Made a choice" },
      ];
    }
    case "chooseTargets":
    case "chooseTargetSubset": {
      const ids = action.targets.flat();
      if (!ids.length) return [{ text: "Declined targets" }, { text: "Declined targets" }];
      const visible = visibleNames(after, ids);
      return [
        { text: `Chose targets: ${namesText(nameAll(after, ids))}`, cardIds: [...ids] },
        {
          text: `Chose targets: ${namesText(visible.named, visible.hidden)}`,
          cardIds: visible.named.length ? ids.filter((id) => isPublic(after, id)) : undefined,
        },
      ];
    }
    case "chooseCards": {
      const prompt = before.prompt;
      if (
        !legacy &&
        prompt?.type === "inspectDeck" &&
        prompt.revealSelection &&
        prompt.destination === "draw" &&
        prompt.max === 1
      ) {
        const events = after.events.slice(before.events.length);
        // Only a draw carrying the public definition is eligible. Ordinary draw events have no face.
        const draw = events.find(
          (event) =>
            event.type === "draw" &&
            event.player === player &&
            !!event.cardId &&
            !!event.card &&
            action.cards.includes(event.card),
        );
        const recycled = events.find(
          (event) =>
            event.type === "inspectionRecycle" &&
            event.player === player &&
            event.inspectionDrawSequence === draw?.sequence,
        );
        if (draw?.cardId || (!action.cards.length && recycled)) {
          const cardId = draw?.cardId;
          const count = recycled?.amount ?? 0;
          const selection = cardId
            ? `Revealed ${getGameplayCard(cardId).name} and drew it into hand`
            : "Drew no card";
          const text = count
            ? `${selection}. Moved ${count} ${count === 1 ? "card" : "cards"} to the bottom of the deck`
            : selection;
          const detail: MoveLogDetail = cardId ? { text, revealedCardId: cardId } : { text };
          return [{ ...detail }, detail];
        }
      }
      const ids = [...action.cards];
      const visible = visibleNames(after, ids);
      return [
        {
          text:
            `Selected ${namesText(nameAll(after, ids))}` +
            (action.order?.length ? `. Ordered: ${nameAll(after, action.order).join(", ")}` : ""),
          cardIds: ids,
        },
        {
          text: visible.named.length
            ? `Selected ${visible.named.join(", ")}`
            : "Completed a card selection",
          cardIds: visible.named.length ? ids.filter((id) => isPublic(after, id)) : undefined,
        },
      ];
    }
    case "orderTriggers":
      return [
        {
          text: `Ordered ${action.ids.length} trigger${action.ids.length === 1 ? "" : "s"}`,
          amount: action.ids.length,
        },
        {
          text: `Ordered ${action.ids.length} trigger${action.ids.length === 1 ? "" : "s"}`,
          amount: action.ids.length,
        },
      ];
    case "assignDamage":
      return [
        {
          text: `Assigned damage: ${nameAll(after, action.order).join(", ")}`,
          cardIds: [...action.order],
        },
        {
          text: `Assigned damage: ${namesText(visibleNames(after, action.order).named, visibleNames(after, action.order).hidden)}`,
          cardIds: action.order.filter((id) => isPublic(after, id)),
        },
      ];
    case "assignSplitDamage": {
      const parts = Object.entries(action.allocations).map(
        ([id, amount]) => `${nameOf(after, id)} ×${amount}`,
      );
      return [
        { text: `Split damage: ${parts.join(", ")}`, cardIds: Object.keys(action.allocations) },
        {
          text: `Split damage: ${Object.entries(action.allocations)
            .map(
              ([id, amount]) => `${isPublic(after, id) ? nameOf(after, id) : "a unit"} ×${amount}`,
            )
            .join(", ")}`,
          cardIds: Object.keys(action.allocations).filter((id) => isPublic(after, id)),
        },
      ];
    }
    case "cancelPlay":
      return [{ text: "Took back their play" }, { text: "Took back a play" }];
    case "concede":
      return [{ text: "Conceded" }, { text: "Conceded" }];
    case "keepChoices":
      return [{ text: "Kept their choices" }, { text: "Kept their choices" }];
    case "remakeChoices": {
      const ids = action.targets.flat();
      return [
        { text: `Remade choices: ${namesText(nameAll(after, ids))}`, cardIds: [...ids] },
        { text: "Remade choices" },
      ];
    }
    case "payEnergy":
      return [
        { text: `Paid ${action.amount} energy`, amount: action.amount },
        { text: `Paid ${action.amount} energy`, amount: action.amount },
      ];
    case "payPower": {
      const domains = (action.power ?? []).join(", ");
      const domainText = domains ? ` (${domains})` : "";
      return [
        { text: `Paid ${action.amount} power${domainText}`, amount: action.amount },
        { text: `Paid ${action.amount} power`, amount: action.amount },
      ];
    }
    case "payEffect":
      return [
        { text: action.pay ? "Paid the effect cost" : "Declined the effect cost" },
        { text: action.pay ? "Paid the effect cost" : "Declined the effect cost" },
      ];
    case "payEquip":
      return [
        { text: action.pay ? "Paid the equip cost" : "Declined the equip cost" },
        { text: action.pay ? "Paid the equip cost" : "Declined the equip cost" },
      ];
    case "payDeathReplacement":
      return [
        { text: action.pay ? "Paid for a death replacement" : "Declined the death replacement" },
        { text: action.pay ? "Paid for a death replacement" : "Declined the death replacement" },
      ];
    case "inspectReplacement": {
      const publicName = isPublic(after, action.card);
      return [
        {
          text: `Inspected ${nameOf(after, action.card)} — ${action.decision}`,
          cardIds: [action.card],
        },
        {
          text: `Inspected a card — ${action.decision}`,
          cardIds: publicName ? [action.card] : undefined,
        },
      ];
    }
    case "chooseHarmReplacement":
      return replacement(after, "harm replacement", action.replacement);
    case "chooseDamageReplacement":
      return replacement(after, "damage replacement", action.replacement);
    case "chooseDeathReplacement":
      return [
        {
          text: `Chose ${nameOf(after, action.replacement)} for ${nameOf(after, action.unit)}`,
          cardIds: [action.unit, action.replacement],
        },
        {
          text: `Chose a death replacement for ${isPublic(after, action.unit) ? nameOf(after, action.unit) : "a unit"}`,
          cardIds: isPublic(after, action.unit) ? [action.unit] : undefined,
        },
      ];
    case "manualCorrection": {
      const kind = action.command.kind.replace(/([A-Z])/g, " $1").toLowerCase();
      return [
        { text: `Applied a manual correction (${kind})` },
        { text: `Applied a manual correction (${kind})` },
      ];
    }
    case "setPriority":
      // Changing a preference is private and does not create a game decision.
      throw new Error("Priority preferences do not enter the move log");
  }
}

function legacyEnergyCost(before: GameState, after: GameState, player: PlayerId): string {
  const paid = before.players[player].energy - after.players[player].energy;
  return paid > 0 ? ` (${paid} energy)` : "";
}

function replacement(after: GameState, kind: string, id: string): [MoveLogDetail, MoveLogDetail] {
  const publicName = isPublic(after, id);
  return [
    { text: `Chose ${nameOf(after, id)} as the ${kind}`, cardIds: [id] },
    {
      text: `Chose ${publicName ? nameOf(after, id) : "a card"} as the ${kind}`,
      cardIds: publicName ? [id] : undefined,
    },
  ];
}

function focusText(after: GameState, text: string): string {
  return after.showdown ? `${text} focus` : text;
}

function completedTargets(
  after: GameState,
  action: Extract<Action, { type: "play" } | { type: "activate" }>,
): string[] | undefined {
  if (action.targets?.length) return action.targets.flat();
  return undefined;
}

function targetsText(after: GameState, targets: string[] | undefined): string {
  if (!targets?.length) return "";
  const visible = visibleNames(after, targets);
  return ` → ${namesText(visible.named, visible.hidden)}`;
}

function nameAll(state: GameState, ids: readonly string[]): string[] {
  return ids.map((id) => nameOf(state, id));
}

function nameOf(state: GameState, id: string): string {
  const instance = state.cards[id];
  return instance ? getGameplayCard(instance.cardId).name : id;
}

function isPublic(state: GameState, id: string): boolean {
  const zone = state.cards[id]?.zone;
  return !!zone && !HIDDEN_ZONES.has(zone);
}

function visibleNames(
  state: GameState,
  ids: readonly string[],
): { named: string[]; hidden: number } {
  const named: string[] = [];
  let hidden = 0;
  for (const id of ids) {
    if (state.battlefields.some((field) => field.id === id) || id === "p1:base" || id === "p2:base")
      named.push(locationLabel(state, id));
    else if (isPublic(state, id)) named.push(nameOf(state, id));
    else hidden++;
  }
  return { named, hidden };
}

function namesText(named: readonly string[], hidden = 0): string {
  const parts = [...named];
  if (hidden) parts.push(`${hidden} hidden card${hidden === 1 ? "" : "s"}`);
  return parts.join(", ") || "no cards";
}

function locationLabel(state: GameState, location: string | undefined): string {
  if (!location) return "their base";
  const field = state.battlefields.find((candidate) => candidate.id === location);
  if (field) return getGameplayCard(field.cardId).name;
  if (location.endsWith(":base")) return `${location.slice(0, 2).toUpperCase()}'s base`;
  return location;
}

function playLocationLabel(
  state: GameState,
  player: PlayerId,
  action: Extract<Action, { type: "play" }>,
): string {
  if (action.destinations?.length)
    return action.destinations
      .map((destination) => locationLabel(state, destination))
      .join(" and ");
  return locationLabel(state, action.location ?? (`${player}:base` as Location));
}
