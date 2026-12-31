import { z } from "zod";
import {
  INTERACTION_PROTOCOL_VERSION,
  validateInteractionSubmission,
  type EngineInteractionView,
  type InteractionAction,
  type InteractionInput,
  type InteractionPreviewRequest,
  type InteractionPreviewResult,
  type InteractionSubmission,
  type InteractionSubmissionValue,
} from "@tcg/protocol";
import { gameplayCards, getGameplayCardName } from "@tcg/riftbound-cards/gameplay";
import {
  applyAction,
  planRunePayment,
  projectGame,
  priorityPreferences,
  priorityPassLabel,
  type Action,
  type GameState,
  type PlayerId,
  type Prompt,
} from "@tcg/riftbound-engine";
import { automatedActionSchema } from "./automated-codecs";

type Schema = z.core.JSONSchema.JSONSchema;
type Values = Record<string, InteractionSubmissionValue>;
function priorityControls(state: GameState, player: PlayerId, actorId: string, version: number) {
  if (state.winner) return [];
  const preferences = priorityPreferences(state, player);
  const choices: { id: string; label: string; command: Action }[] = [
    { id: "priority:auto", label: "Auto", command: { type: "setPriority", mode: "auto" } },
    {
      id: "priority:full-control",
      label: "Full Control",
      command: { type: "setPriority", mode: "full-control" },
    },
    {
      id: "priority:hold",
      label: preferences.holdNext ? "Release priority hold" : "Hold next window",
      command: { type: "setPriority", holdNext: !preferences.holdNext },
    },
    {
      id: "priority:resources",
      label: "Change resource-only passing",
      command: { type: "setPriority", skipResourceOnly: !preferences.skipResourceOnly },
    },
  ];
  return choices.map(({ id, label, command }) => ({
    command,
    action: {
      id,
      requestId: `${actorId}:${version}:${id}`,
      intent: "custom",
      text: text(label),
      enabled: true,
      inputs: [],
    } satisfies InteractionAction,
  }));
}
const schemas = automatedActionSchema.options.map((schema) =>
  z.toJSONSchema(schema, { unrepresentable: "any" }),
);
const text = (label: string) => ({ key: "riftbound.decision", params: { label } });
const human = (value: string) => value.replace(/([a-z])([A-Z])/g, "$1 $2").replaceAll(".", " · ");
const promptActions = {
  playOrder: ["chooseCards"],
  recycleOrder: ["chooseCards"],
  damageReplacement: ["chooseDamageReplacement"],
  effectPayment: ["payEffect"],
  equipPayment: ["payEquip"],
  replacementPayment: ["payDeathReplacement"],
  harmReplacement: ["chooseHarmReplacement"],
  deathReplacement: ["chooseDeathReplacement"],
  spellChoices: ["keepChoices", "remakeChoices"],
  triggerSubject: ["chooseCards"],
  payPower: ["payPower"],
  payEnergy: ["payEnergy"],
  selectCards: ["chooseCards"],
  inspectReplacement: ["inspectReplacement"],
  inspectDeck: ["chooseCards"],
  targetSubset: ["chooseTargetSubset"],
  finalizePlay: ["play", "activate", "chooseTargets", "cancelPlay"],
  choice: ["chooseOption"],
  showdown: ["chooseLocation"],
  token: ["chooseLocation"],
  targets: ["chooseTargets"],
  orderTriggers: ["orderTriggers"],
  cards: ["chooseCards"],
  splitDamage: ["assignSplitDamage"],
  damage: ["assignDamage"],
} satisfies Record<Prompt["type"], readonly Action["type"][]>;

function actionType(schema: Schema): string {
  const type = schema.properties?.type;
  return type && typeof type === "object" && typeof type.const === "string" ? type.const : "";
}
function actionAllowed(state: GameState, player: PlayerId, type: string): boolean {
  if (state.winner) return false;
  if (type === "concede") return true;
  if ((state.prompt?.player ?? state.priority) !== player) return false;
  if (state.phase === "mulligan") return type === "mulligan";
  if (state.prompt)
    return [...promptActions[state.prompt.type], "rune", "activate"].some(
      (value) => value === type,
    );
  return ["play", "activate", "move", "hide", "rune", "pass", "endTurn"].includes(type);
}
function strings(value: unknown, result = new Set<string>()): Set<string> {
  if (typeof value === "string" && value) result.add(value);
  else if (Array.isArray(value)) value.forEach((child) => strings(child, result));
  else if (value && typeof value === "object")
    Object.values(value).forEach((child) => strings(child, result));
  return result;
}

/** All selectable references originate in this actor's allowlisted view, never the full card map. */
function context(state: GameState, player: PlayerId) {
  const view = projectGame(state, player);
  const cards = [
    ...view.cards,
    ...(view.players[player]?.hand ?? []),
    ...(view.choiceCards ?? []),
    ...view.hidden.filter((card) => "id" in card),
  ];
  const ids = [...new Set(cards.flatMap((card) => ("id" in card ? [card.id] : [])))];
  const visible = cards.filter((card) => "id" in card && "cardId" in card);
  const labels = new Map(
    visible.map((card) => {
      const copies = visible.filter(
        (other) =>
          other.cardId === card.cardId && other.owner === card.owner && other.zone === card.zone,
      );
      const copy =
        copies.length > 1 ? `, copy ${copies.findIndex((other) => other.id === card.id) + 1}` : "";
      return [
        card.id,
        `${getGameplayCardName(card.cardId)} (${card.owner === player ? "your" : "opponent's"} ${card.zone}${copy})`,
      ];
    }),
  );
  labels.set(`${player}:base`, "Your base");
  for (const field of view.battlefields) labels.set(field.id, getGameplayCardName(field.cardId));
  if (state.prompt?.type === "orderTriggers" && state.prompt.player === player)
    state.prompt.ids.forEach((id, index) => {
      const trigger = state.triggers.find((trigger) => trigger.id === id);
      labels.set(
        id,
        trigger && labels.has(trigger.source.id)
          ? `${labels.get(trigger.source.id)} trigger`
          : `Triggered effect ${index + 1}`,
      );
    });
  const locations = [`${player}:base`, ...view.battlefields.map((field) => field.id)];
  const safeStrings = [
    ...new Set([
      ...ids,
      ...locations,
      ...strings(view.prompt),
      ...strings(view.pendingPlays),
      ...strings(view.chain),
      ...strings(view.players[player].playAllowances),
    ]),
  ];
  return {
    view,
    ids,
    labels,
    locations,
    safeStrings,
    player,
    prompt: state.prompt?.player === player ? state.prompt : undefined,
  };
}
type Context = ReturnType<typeof context>;
function choiceLabel(id: string, ctx: Context): string {
  const named = ctx.labels.get(id);
  if (named) return named;
  return /[:]|^(?:ogn|sfd|ven|ogs|unl)-/.test(id)
    ? `Choice ${ctx.safeStrings.indexOf(id) + 1}`
    : human(id);
}
function choicesFor(path: string, ctx: Context): string[] {
  const field = path.split(".").find((part) => !/^\d+$/.test(part)) ?? path;
  if (["location", "destination", "destinations", "dragonRoost"].includes(field))
    return ctx.locations;
  if (field === "chosenTag") return [...new Set(gameplayCards.flatMap((card) => card.tags))].sort();
  if (["card", "cards", "order", "targets", "costs", "showOff"].includes(field)) return ctx.ids;
  return ctx.safeStrings;
}
const scalar = (
  value: InteractionSubmissionValue | undefined,
): string | number | boolean | undefined =>
  typeof value === "string" || typeof value === "number" || typeof value === "boolean"
    ? value
    : undefined;

/** Structural choices expand into typed protocol inputs. No JSON/text payload editor or local rules engine. */
function buildForm(
  schema: Schema,
  ctx: Context,
  values: Values,
  inputs: InteractionInput[],
  path = "",
): unknown {
  const prompt = ctx.prompt;
  if (path === "cards" && prompt?.type === "cards" && prompt.reason === "spendBuff") {
    const candidates = prompt.options.map((id) => ({
      entity: { kind: "card" as const, instanceId: id },
      text: text(choiceLabel(id, ctx)),
      enabled: true,
      min: 0,
      max: ctx.view.cards.find((card) => card.id === id)?.buff ?? 0,
    }));
    inputs.push({
      kind: "entity-allocation",
      id: path,
      text: text("Choose buffs to spend"),
      required: true,
      role: "cost",
      entityKinds: ["card"],
      totalMin: prompt.min,
      totalMax: Math.min(
        prompt.max,
        candidates.reduce((sum, card) => sum + card.max, 0),
      ),
      candidates,
    });
    const amounts = values[path];
    if (!amounts || typeof amounts !== "object" || Array.isArray(amounts)) return undefined;
    return Object.entries(amounts).flatMap(([id, amount]) =>
      typeof amount === "number" &&
      Number.isSafeInteger(amount) &&
      amount >= 0 &&
      amount <= prompt.max
        ? Array<string>(amount).fill(id)
        : [],
    );
  }
  if (path === "allocations" && prompt?.type === "splitDamage") {
    inputs.push({
      kind: "entity-allocation",
      id: path,
      text: text("Assign damage"),
      required: true,
      role: "target",
      entityKinds: ["card"],
      totalMin: 0,
      totalMax: prompt.amount,
      candidates: prompt.targets.map((id) => ({
        entity: { kind: "card", instanceId: id },
        text: text(choiceLabel(id, ctx)),
        enabled: true,
        min: 0,
        max: prompt.amount,
      })),
    });
    return values[path];
  }
  const ordered =
    path === "ids" && prompt?.type === "orderTriggers"
      ? prompt.ids
      : path === "order" && prompt?.type === "damage"
        ? prompt.targets
        : path === "cards" && (prompt?.type === "playOrder" || prompt?.type === "recycleOrder")
          ? prompt.cards
          : undefined;
  if (ordered?.length) {
    inputs.push({
      kind: "ordering",
      id: path,
      text: text("Choose resolution order"),
      required: true,
      entityKind: prompt?.type === "orderTriggers" ? "effect" : "card",
      min: ordered.length,
      max: ordered.length,
      candidates: ordered.map((id) => ({
        entity: { kind: prompt?.type === "orderTriggers" ? "effect" : "card", instanceId: id },
        text: text(choiceLabel(id, ctx)),
        enabled: true,
      })),
    });
    return values[path];
  }
  if (Object.hasOwn(schema, "const")) return schema.const;
  if (schema.anyOf) {
    const key = `${path}.$variant`;
    inputs.push({
      kind: "option-selection",
      id: key,
      text: text(`Choose ${human(path)} type`),
      required: true,
      min: 1,
      max: 1,
      options: schema.anyOf.map((child, index) => ({
        id: String(index),
        text: text(child.type ?? (Object.hasOwn(child, "const") ? String(child.const) : "Choice")),
        enabled: true,
      })),
    });
    const choice = values[key];
    const index =
      typeof choice === "string" ? Number(choice) : Array.isArray(choice) ? Number(choice[0]) : NaN;
    return Number.isSafeInteger(index) && schema.anyOf[index]
      ? buildForm(schema.anyOf[index], ctx, values, inputs, path)
      : undefined;
  }
  if (schema.type === "object" && schema.properties) {
    const result: Record<string, unknown> = {};
    const optional = Object.keys(schema.properties).filter(
      (key) => !(schema.required ?? []).includes(key),
    );
    const optionalKey = `${path}.$optional`;
    if (optional.length)
      inputs.push({
        kind: "option-selection",
        id: optionalKey,
        text: text(path ? `Additional ${human(path)} choices` : "Additional choices"),
        required: false,
        min: 0,
        max: optional.length,
        options: optional.map((key) => ({ id: key, text: text(human(key)), enabled: true })),
      });
    const enabled = values[optionalKey];
    for (const [key, child] of Object.entries(schema.properties)) {
      if (typeof child !== "object") continue;
      if (optional.includes(key) && !(Array.isArray(enabled) && enabled.includes(key))) continue;
      const value = buildForm(child, ctx, values, inputs, path ? `${path}.${key}` : key);
      if (value !== undefined) result[key] = value;
    }
    return result;
  }
  if (schema.type === "array") {
    const item = schema.items;
    if (!item || typeof item !== "object" || Array.isArray(item))
      throw new Error(`Unsupported action array ${path}`);
    // Identity lists support arbitrary subsets and order, without factorial suggestion enumeration.
    if (item.type === "string" && !item.enum && !item.anyOf) {
      const promptCards =
        path === "cards" &&
        prompt &&
        "options" in prompt &&
        (prompt.type === "cards" || prompt.type === "selectCards" || prompt.type === "inspectDeck")
          ? prompt.options
          : undefined;
      const options =
        promptCards ??
        (path === "cards" && ctx.view.phase === "mulligan"
          ? (ctx.view.players[ctx.player].hand ?? []).map((card) => card.id)
          : choicesFor(path, ctx));
      const min = promptCards && prompt && "min" in prompt ? prompt.min : 0;
      const max =
        promptCards && prompt && "max" in prompt
          ? prompt.max
          : path === "cards" && ctx.view.phase === "mulligan"
            ? 2
            : options.length;
      inputs.push({
        kind: "entity-selection",
        id: path,
        text: text(human(path)),
        required: true,
        role: "target",
        entityKinds: ["card"],
        min,
        max: Math.min(max, schema.maxItems ?? options.length, options.length),
        ordered: true,
        candidates: options.map((id) => ({
          entity: { kind: "card", instanceId: id },
          text: text(choiceLabel(id, ctx)),
          enabled: true,
        })),
      });
      return Array.isArray(values[path]) ? values[path] : undefined;
    }
    const key = `${path}.$count`;
    inputs.push({
      kind: "number",
      id: key,
      text: text(`Number of ${human(path)}`),
      required: true,
      min: schema.minItems ?? 0,
      max: schema.maxItems ?? 128,
      step: 1,
    });
    const count = values[key];
    if (
      typeof count !== "number" ||
      !Number.isSafeInteger(count) ||
      count < 0 ||
      count > (schema.maxItems ?? 128)
    )
      return undefined;
    return Array.from({ length: count }, (_, index) =>
      buildForm(item, ctx, values, inputs, `${path}.${index}`),
    );
  }
  if (
    schema.type === "object" &&
    schema.additionalProperties &&
    typeof schema.additionalProperties === "object"
  ) {
    const key = `${path}.$keys`;
    const options = choicesFor(path, ctx);
    inputs.push({
      kind: "option-selection",
      id: key,
      text: text(`Select ${human(path)}`),
      required: false,
      min: 0,
      max: options.length,
      options: options.map((id) => ({ id, text: text(choiceLabel(id, ctx)), enabled: true })),
    });
    const keys = values[key];
    const childSchema = schema.additionalProperties;
    return Object.fromEntries(
      (Array.isArray(keys) ? keys : [])
        .filter((key) => options.includes(key))
        .map((key) => [
          key,
          buildForm(childSchema, ctx, values, inputs, `${path}.${encodeURIComponent(key)}`),
        ]),
    );
  }
  if (schema.type === "boolean") {
    inputs.push({
      kind: "boolean",
      id: path,
      text: text(human(path)),
      required: true,
      trueText: text("Yes"),
      falseText: text("No"),
    });
    return scalar(values[path]);
  }
  if (schema.type === "number" || schema.type === "integer") {
    inputs.push({
      kind: "number",
      id: path,
      text: text(human(path)),
      required: true,
      min: schema.minimum ?? 0,
      max: schema.maximum ?? 1_000_000,
      step: 1,
    });
    return scalar(values[path]);
  }
  const options = schema.enum?.map(String) ?? choicesFor(path, ctx);
  if (!options.length) return undefined;
  inputs.push({
    kind: "option-selection",
    id: path,
    text: text(human(path)),
    required: true,
    min: 1,
    max: 1,
    options: options.map((id) => ({ id, text: text(choiceLabel(id, ctx)), enabled: true })),
  });
  const value = values[path];
  const selected = typeof value === "string" ? value : Array.isArray(value) ? value[0] : undefined;
  return selected;
}

function descriptor(
  state: GameState,
  player: PlayerId,
  actorId: string,
  version: number,
  index: number,
  values: Values,
) {
  const schema = schemas[index];
  if (!schema || !actionAllowed(state, player, actionType(schema))) return undefined;
  const ctx = context(state, player);
  const inputs: InteractionInput[] = [];
  const draft = buildForm(schema, ctx, values, inputs);
  const type = actionType(schema);
  if (type === "concede")
    inputs.unshift({
      kind: "boolean",
      id: "$confirmConcession",
      required: true,
      text: text("Concede this game?"),
      trueText: text("Concede game"),
      falseText: text("Keep playing"),
    });
  if (type === "play" || type === "activate")
    inputs.unshift(
      {
        kind: "boolean",
        id: "$holdPriority",
        required: false,
        text: text("Play and hold"),
        trueText: text("Keep priority"),
        falseText: text("Use priority mode"),
      },
      {
        kind: "boolean",
        id: "$autoPayment",
        required: true,
        text: text("Use automatic rune payment"),
        trueText: text("Plan payment"),
        falseText: text("Choose payment myself"),
      },
    );
  const action: InteractionAction = {
    id: `native:${index}`,
    requestId: `${actorId}:${version}:native:${index}`,
    intent:
      type === "concede"
        ? "concede"
        : type === "move"
          ? "move-card"
          : type === "play"
            ? "play-card"
            : "custom",
    text: text(type === "pass" ? priorityPassLabel(state) : human(type)),
    enabled: true,
    requiresPreview: true,
    inputs,
  };
  return { action, draft };
}
export function riftboundInteractionView(
  state: GameState,
  player: PlayerId,
  actorId: string,
  version: number,
): EngineInteractionView {
  return {
    protocolVersion: INTERACTION_PROTOCOL_VERSION,
    gameSlug: "riftbound",
    actorId,
    stateVersion: version,
    status: state.winner
      ? "game-over"
      : (state.prompt?.player ?? state.priority) !== player
        ? "waiting"
        : state.prompt
          ? "choosing"
          : "ready",
    actions: [
      ...priorityControls(state, player, actorId, version).map(({ action }) => action),
      ...schemas.flatMap((_, index) => {
        const form = descriptor(state, player, actorId, version, index, {});
        return form ? [form.action] : [];
      }),
    ],
  };
}
export function prepareRiftboundInteraction(
  state: GameState,
  player: PlayerId,
  actorId: string,
  version: number,
  request: InteractionPreviewRequest,
): { result: InteractionPreviewResult; actions?: Action[] } {
  const unavailable = (message: string): { result: InteractionPreviewResult } => ({
    result: { status: "unavailable", stateVersion: version, message },
  });
  if (request.protocolVersion !== INTERACTION_PROTOCOL_VERSION || request.stateVersion !== version)
    return unavailable("The match changed. Refresh the choice.");
  const priority = priorityControls(state, player, actorId, version).find(
    ({ action }) => action.id === request.actionId,
  );
  if (priority)
    return {
      result: {
        status: "ready",
        stateVersion: version,
        action: priority.action,
        values: {},
        ignoredInputIds: Object.keys(request.values),
      },
      actions: [priority.command],
    };
  const match = /^native:(\d+)$/.exec(request.actionId);
  if (!match) return unavailable("Unknown action.");
  const form = descriptor(state, player, actorId, version, Number(match[1]), request.values);
  if (!form) return unavailable("This action is not available now.");
  const allowed = new Set(form.action.inputs.map((input) => input.id));
  const values = Object.fromEntries(
    Object.entries(request.values).filter(([id]) => allowed.has(id)),
  );
  const ignoredInputIds = Object.keys(request.values).filter((id) => !allowed.has(id));
  const reply = (
    status: "incomplete" | "invalid" | "ready",
    message?: string,
  ): InteractionPreviewResult => ({
    status,
    stateVersion: version,
    action: form.action,
    values,
    ignoredInputIds,
    ...(message ? { message } : {}),
  });
  const submission: InteractionSubmission = {
    protocolVersion: INTERACTION_PROTOCOL_VERSION,
    stateVersion: version,
    requestId: form.action.requestId,
    actionId: form.action.id,
    values,
  };
  const view: EngineInteractionView = {
    protocolVersion: INTERACTION_PROTOCOL_VERSION,
    gameSlug: "riftbound",
    actorId,
    stateVersion: version,
    status: "ready",
    actions: [form.action],
  };
  if (!validateInteractionSubmission(view, submission).ok) return { result: reply("incomplete") };
  const parsed = automatedActionSchema.safeParse(form.draft);
  if (!parsed.success) return { result: reply("incomplete", "Complete the action choices.") };
  const action: Action =
    parsed.data.type === "play" || parsed.data.type === "activate"
      ? {
          ...parsed.data,
          holdPriority: request.values.$holdPriority === true || parsed.data.holdPriority,
        }
      : parsed.data;
  if (action.type === "concede" && values.$confirmConcession !== true)
    return { result: reply("incomplete", "Confirm concession to end this game.") };
  if ((action.type === "play" || action.type === "activate") && values.$autoPayment === true) {
    const plan = planRunePayment(state, player, action);
    if (plan.status !== "ready")
      return {
        result: reply(plan.status === "incomplete" ? "incomplete" : "invalid", plan.reason),
      };
    return { result: reply("ready"), actions: plan.actions };
  }
  const next = applyAction(state, player, action);
  if (!next.ok) return { result: reply("invalid", next.error) };
  return { result: reply("ready"), actions: [action] };
}
