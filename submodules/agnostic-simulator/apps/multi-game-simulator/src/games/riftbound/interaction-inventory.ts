import { suggestedCombatDamageOrder } from "@tcg/riftbound-engine";
import { applyAction, type Action, type GameState, type Prompt } from "@tcg/riftbound-engine";

type InteractionEntry = { input: string; finish: string; feedback: string };
const direct = (input: string, feedback: string): InteractionEntry => ({
  input,
  finish: "Last choice submits",
  feedback,
});
const composed = (input: string, feedback: string): InteractionEntry => ({
  input,
  finish: "One finish control",
  feedback,
});

/** Exhaustive native inventory. A new engine command or prompt must have a player interaction. */
export const riftboundMoveInventory = {
  manualCorrection: composed(
    "Board context menu: enable manual mode, then apply an agreed correction",
    "Play pauses; accepted corrections are recorded and the board updates",
  ),
  setPriority: direct(
    "Priority controls: Auto, Full Control, Hold next window",
    "Private mode or hold updates; Auto settles empty windows",
  ),
  mulligan: composed("Opening hand: select up to two cards", "Replacement cards fly from the deck"),
  rune: direct(
    "On a phone, drag a rune to Energy or Power. You can also select a rune and choose its use.",
    "Rune turns or returns to the rune deck; pool updates",
  ),
  play: direct(
    "Drag from hand, Champion or face down to a legal destination or target. Choose any extra costs or modes.",
    "Automatic rune payment, card flight, response window",
  ),
  activate: direct(
    "Drag to a legal target or select a card and choose an ability and its targets.",
    "Source exhausts; chain and target arrows appear",
  ),
  hide: direct(
    "Drag to a legal battlefield. If both actions are available on a phone, drop on Hide here.",
    "Face-down card flies to its hiding place",
  ),
  move: direct(
    "Drag a unit to a destination. If others can join, drag more units and confirm the group. Ctrl/Cmd also selects a group.",
    "Units fly together; showdown opens",
  ),
  pass: direct(
    "Pass Focus in an open showdown or pass Priority on the chain, including on the opponent’s turn.",
    "Focus or Priority changes, the showdown closes or the top item resolves.",
  ),
  endTurn: direct("End turn on the turn control", "Turn change, ready, channel and draw motion"),
  chooseLocation: direct(
    "Click a highlighted base or battlefield",
    "Unit or token arrives at that location",
  ),
  chooseOption: direct(
    "Choose an effect in the shared choice control",
    "Effect resolves on the board",
  ),
  chooseTargets: composed(
    "Click highlighted cards; fixed selections submit when complete",
    "Gold target selection, then native effect feedback",
  ),
  chooseCards: composed(
    "Select cards on the board or shared card picker; order when required",
    "Chosen cards move to their native destination",
  ),
  orderTriggers: composed(
    "Shared ordering control with card previews",
    "Abilities enter the chain in the selected order",
  ),
  assignDamage: composed(
    "Check the combat preview, adjust eligible recipients and confirm the damage.",
    "Combat impact and damage markers",
  ),
  assignSplitDamage: composed(
    "Shared allocation control on target cards",
    "Damage lands on the selected recipients",
  ),
  payEffect: direct(
    "Pay or decline the optional cost",
    "Resources change, then the chosen effect resolves",
  ),
  payEquip: direct("Choose an equip payment or decline", "Gear attaches to the chosen unit"),
  payDeathReplacement: direct(
    "Pay or decline the replacement",
    "Unit survives or leaves the board",
  ),
  chooseHarmReplacement: direct(
    "Choose a replacement source",
    "Selected replacement changes the unit",
  ),
  chooseDamageReplacement: direct(
    "Choose a damage replacement source",
    "Damage prevention and counters update",
  ),
  chooseDeathReplacement: direct(
    "Choose a death replacement source",
    "Unit survives or leaves the board",
  ),
  keepChoices: direct("Keep the current spell choices", "Spell continues on the chain"),
  remakeChoices: direct("Choose a complete new target/mode variant", "Chain target arrows update"),
  payPower: composed(
    "Choose an amount in the shared number control",
    "Power pool updates; effect continues",
  ),
  payEnergy: composed(
    "Choose an amount in the shared number control",
    "Energy pool updates; effect continues",
  ),
  inspectReplacement: direct(
    "Choose an inspected card and Keep, Banish or Play",
    "Card moves or returns face down",
  ),
  chooseTargetSubset: composed(
    "Select which existing targets to keep",
    "Removed target arrows disappear",
  ),
  cancelPlay: direct(
    "Cancel only when the native pending play allows it",
    "Pending card returns to its native zone",
  ),
  concede: composed("Match menu: concede", "Game result appears after the native transition"),
} satisfies Record<Action["type"], InteractionEntry>;

export const riftboundPromptInventory = {
  playOrder: composed("Shared ordered card picker", "Pending cards play in order"),
  recycleOrder: composed("Shared ordered rune picker", "Runes return in order"),
  orderTriggers: composed("Shared ordered ability picker", "Triggers enter the chain"),
  damage: composed("Shared combat ordering picker", "Combat impact"),
  splitDamage: composed("Shared card allocation control", "Damage markers and impact"),
  targets: composed(
    "Direct board targets; shared picker for off-board cards",
    "Selected targets and effect feedback",
  ),
  cards: composed(
    "Direct visible cards or shared viewer-safe picker",
    "Cards move to the effect destination",
  ),
  selectCards: composed(
    "Direct visible cards or shared viewer-safe picker",
    "Native selection resolves",
  ),
  triggerSubject: direct("Click a highlighted card", "Triggered ability continues"),
  inspectDeck: composed(
    "Shared private card picker and remainder ordering",
    "Selected cards leave the deck; remainder stays hidden",
  ),
  inspectReplacement: direct(
    "Card picker then Keep, Banish or Play",
    "Selected replacement resolves",
  ),
  targetSubset: composed("Select retained targets", "Target arrows update"),
  payPower: composed("Shared number control", "Power pool changes"),
  payEnergy: composed("Shared number control", "Energy pool changes"),
  effectPayment: direct("Pay or decline", "Cost and effect feedback"),
  equipPayment: direct("Choose a complete payment or decline", "Gear attachment motion"),
  replacementPayment: direct("Pay or decline", "Replacement and zone-change feedback"),
  harmReplacement: direct("Choose a replacement source", "Unit state changes"),
  damageReplacement: direct("Choose a replacement source", "Damage/prevention markers"),
  deathReplacement: direct("Choose a replacement source", "Unit survives or leaves"),
  spellChoices: direct("Keep choices or choose a complete alternative", "Chain arrows update"),
  finalizePlay: direct(
    "A sole free continuation runs automatically; otherwise choose costs, modes, targets and destination",
    "Card play and rune payment motion",
  ),
  choice: direct("Shared effect choices", "Effect feedback"),
  showdown: direct("Click a legal battlefield", "Showdown focus"),
  token: direct("Click a legal base or battlefield", "Token arrival motion"),
} satisfies Record<Prompt["type"], InteractionEntry>;

export function initialPromptDraft(state: GameState, first: Action | undefined): Action | null {
  const p = state.prompt;
  if (!p) return null;
  switch (p.type) {
    case "targets":
      return { type: "chooseTargets", targets: p.candidates.map(() => []) };
    case "targetSubset":
      return { type: "chooseTargetSubset", targets: p.targets.map(() => []) };
    case "cards":
    case "selectCards":
    case "triggerSubject":
      return { type: "chooseCards", cards: [] };
    case "inspectDeck":
      return {
        type: "chooseCards",
        cards: [],
        ...(p.orderRemainder ? { order: [...p.cards] } : {}),
      };
    case "splitDamage":
      return {
        type: "assignSplitDamage",
        allocations:
          p.targets.length === 2
            ? Object.fromEntries(
                p.targets.map((id, i) => [
                  id,
                  i === 0 ? Math.ceil(p.amount / 2) : Math.floor(p.amount / 2),
                ]),
              )
            : p.amount >= p.targets.length
              ? Object.fromEntries(p.targets.map((id) => [id, 1]))
              : {},
      };
    case "payPower":
      return { type: "payPower", amount: 0 };
    case "payEnergy":
      return { type: "payEnergy", amount: 0 };
    case "damage":
      return { type: "assignDamage", order: suggestedCombatDamageOrder(state, p.player) };
    case "playOrder":
    case "recycleOrder":
    case "orderTriggers":
      return first ?? null;
    default:
      return null;
  }
}

/** A complete fixed selection is the player's final gesture. Variable sets keep a finish control. */
export function immediatePromptChoice(state: GameState, action: Action): boolean {
  const p = state.prompt;
  if (!p) return false;
  if (p.type === "targets" && action.type === "chooseTargets") {
    if (
      !p.candidates.every((_, i) => {
        const target = p.trigger.ability.targets?.[i];
        const max = target?.max ?? 1;
        return (
          target &&
          typeof max === "number" &&
          (max === 1 || (target.min ?? 1) === max) &&
          (action.targets[i]?.length ?? 0) === max
        );
      })
    )
      return false;
  } else if (action.type === "chooseCards") {
    const fixed =
      p.type === "triggerSubject"
        ? 1
        : p.type === "cards" || p.type === "selectCards"
          ? p.max === 1 || p.min === p.max
            ? p.max
            : undefined
          : p.type === "inspectDeck" &&
              (!p.orderRemainder || p.cards.length - action.cards.length <= 1) &&
              (p.max === 1 || p.options.length === 1)
            ? 1
            : undefined;
    if (!fixed || action.cards.length !== fixed) return false;
  } else if (action.type !== "chooseLocation") return false;
  return applyAction(state, p.player, action).ok;
}

export function promptUsesDirectSelection(state: GameState): boolean {
  const p = state.prompt;
  if (p?.type === "triggerSubject") return true;
  if (p?.type === "cards" || p?.type === "selectCards") return p.max === 1 || p.min === p.max;
  if (p?.type === "inspectDeck") return p.max === 1 && !p.orderRemainder;
  return (
    p?.type === "targets" &&
    p.candidates.every((_, i) => {
      const spec = p.trigger.ability.targets?.[i];
      const max = spec?.max ?? 1;
      return !!spec && typeof max === "number" && (max === 1 || (spec.min ?? 1) === max);
    })
  );
}
