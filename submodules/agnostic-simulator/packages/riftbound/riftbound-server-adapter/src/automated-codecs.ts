import { banListSchema } from "./standard-preparation-contract";
import { z } from "zod";
import { riftboundClockSchema } from "./automated-clock";
import type { Action, GameConfig, Location } from "@tcg/riftbound-engine";
import { domains } from "@tcg/riftbound-types";

const id = z.string().min(1).max(512);
const count = z.number().int().nonnegative().max(1_000_000);
const ids = z.array(id).max(512);
const targets = z.array(ids).max(128);
const power = z.array(z.enum([...domains, "universal"])).max(512);
const location = z.custom<Location>(
  (value) => typeof value === "string" && /^(p[12]:base|battlefield:\d+)$/.test(value),
);
const energyPayment = z.strictObject({
  spell: count.optional(),
  showdown: count.optional(),
  unit: count.optional(),
});
const ability = z.union([count, id]);
const costOrder = z.array(z.union([count, z.literal("exhaust"), z.literal("xp")])).max(128);
const costs = {
  energyPayment: energyPayment.optional(),
  power: power.optional(),
  costs: targets.optional(),
  costOrder: costOrder.optional(),
};
const choices = {
  targets: targets.optional(),
  destinations: z.array(location).max(128).optional(),
  modes: z.array(count).max(128).optional(),
  repeat: z.array(count).max(128).optional(),
};

/** Decode every native action. The reducer still decides timing, ownership and legality. */
export const automatedActionSchema = z.union([
  z.strictObject({
    type: z.literal("manualCorrection"),
    command: z.union([
      z.strictObject({
        kind: z.enum(["score", "xp"]),
        player: z.enum(["p1", "p2"]),
        value: z.number().int().min(0).max(99),
      }),
      z.strictObject({
        kind: z.literal("energy"),
        player: z.enum(["p1", "p2"]),
        value: z.number().int().min(0).max(99),
        pool: z.enum(["energy", "spellEnergy", "showdownEnergy", "unitEnergy"]).optional(),
      }),
      z.strictObject({
        kind: z.literal("power"),
        player: z.enum(["p1", "p2"]),
        value: z.number().int().min(0).max(99),
        pool: z.enum(["power", "spellPower", "gearPower", "permanentPlayPower"]),
        domain: z.enum([...domains, "universal"]),
      }),
      z.strictObject({
        kind: z.enum(["clearResources", "readyAll", "resetPlayerUsage", "clearPlayerEffects"]),
        player: z.enum(["p1", "p2"]),
      }),
      z.strictObject({
        kind: z.literal("card"),
        card: id,
        damage: z.number().int().min(0).max(99),
        buff: z.number().int().min(0).max(99),
        ready: z.boolean(),
        stunned: z.boolean().optional(),
        empowermentCount: z.number().int().min(0).max(99).optional(),
      }),
      z.strictObject({
        kind: z.literal("might"),
        card: id,
        value: z.number().int().min(-99).max(99),
      }),
      z.strictObject({
        kind: z.enum(["resetUsage", "detach", "removeToken", "clearCardEffects"]),
        card: id,
      }),
      z.strictObject({ kind: z.literal("location"), card: id, location }),
      z.strictObject({
        kind: z.literal("move"),
        card: id,
        zone: z.enum(["hand", "board", "trash", "banished", "deck", "runeDeck", "champion"]),
        location: location.optional(),
        position: z.enum(["top", "bottom"]),
      }),
      z.strictObject({
        kind: z.enum(["draw", "channel"]),
        player: z.enum(["p1", "p2"]),
        value: z.number().int().min(1).max(99),
      }),
      z.strictObject({
        kind: z.literal("shuffle"),
        player: z.enum(["p1", "p2"]),
        zone: z.enum(["deck", "runeDeck"]),
      }),
      z.strictObject({ kind: z.literal("control"), card: id, player: z.enum(["p1", "p2"]) }),
      z.strictObject({ kind: z.literal("attach"), card: id, host: id }),
      z.strictObject({ kind: z.literal("face"), card: id, location, hidden: z.boolean() }),
      z.strictObject({
        kind: z.literal("battlefield"),
        location,
        player: z.enum(["p1", "p2"]).optional(),
      }),
      z.strictObject({
        kind: z.literal("token"),
        cardId: id,
        player: z.enum(["p1", "p2"]),
        location,
      }),
      z.strictObject({ kind: z.literal("clearResolution") }),
      z.strictObject({
        kind: z.literal("turn"),
        player: z.enum(["p1", "p2"]),
        priority: z.enum(["p1", "p2"]),
        value: z.number().int().min(1).max(10000),
      }),
    ]),
  }),
  z.strictObject({
    type: z.literal("payEffect"),
    pay: z.boolean(),
    power: power.optional(),
    energyPayment: energyPayment.optional(),
  }),
  z.strictObject({ type: z.literal("payEquip"), pay: z.literal(false) }),
  z.strictObject({ type: z.literal("payEquip"), pay: z.literal(true), ability, ...costs }),
  z.strictObject({
    type: z.literal("payDeathReplacement"),
    pay: z.boolean(),
    power: power.optional(),
    energyPayment: energyPayment.optional(),
  }),
  z.strictObject({ type: z.literal("chooseHarmReplacement"), replacement: id }),
  z.strictObject({ type: z.literal("chooseDamageReplacement"), replacement: id }),
  z.strictObject({ type: z.literal("chooseDeathReplacement"), unit: id, replacement: id }),
  z.strictObject({ type: z.literal("keepChoices") }),
  z.strictObject({
    type: z.literal("remakeChoices"),
    targets,
    destinations: z.array(location).max(128).optional(),
    modes: z.array(count).max(128).optional(),
  }),
  z.strictObject({ type: z.literal("payPower"), amount: count, power: power.optional() }),
  z.strictObject({
    type: z.literal("payEnergy"),
    amount: count,
    energyPayment: energyPayment.optional(),
  }),
  z.strictObject({
    type: z.literal("inspectReplacement"),
    card: id,
    decision: z.enum(["keep", "banish", "play"]),
  }),
  z.strictObject({ type: z.literal("chooseTargetSubset"), targets }),
  z.strictObject({ type: z.literal("mulligan"), cards: ids }),
  z.strictObject({
    type: z.literal("hide"),
    energyPayment: energyPayment.optional(),
    card: id,
    location,
    power: power.optional(),
    payment: z.enum(["power", "energy"]).optional(),
  }),
  z.strictObject({ type: z.literal("rune"), card: id, mode: z.enum(["energy", "power"]) }),
  z.strictObject({
    type: z.literal("play"),
    holdPriority: z.boolean().optional(),
    ...costs,
    ...choices,
    card: id,
    location: location.optional(),
    trashOption: count.optional(),
    waivedCosts: z.array(count).max(128).optional(),
    playDiscounts: ids.optional(),
    playDiscountPayments: z.record(id, ids).optional(),
    dragonRoost: z.union([location, z.array(location).max(128)]).optional(),
    showOff: targets.optional(),
    chosenTag: id.optional(),
    allowance: id.optional(),
    alternateCost: z.boolean().optional(),
    discountPower: count.optional(),
    optionalCostPower: z.array(count).max(128).optional(),
    accelerate: z.boolean().optional(),
    payAdditional: z.boolean().optional(),
    additionalPower: count.optional(),
  }),
  z.strictObject({
    type: z.literal("activate"),
    holdPriority: z.boolean().optional(),
    ...costs,
    ...choices,
    card: id,
    ability,
    discountPower: count.optional(),
  }),
  z.strictObject({
    type: z.literal("move"),
    cards: ids,
    destination: location,
    power: power.optional(),
    energyPayment: energyPayment.optional(),
  }),
  z.strictObject({ type: z.literal("pass") }),
  z.strictObject({ type: z.literal("endTurn") }),
  z.strictObject({ type: z.literal("chooseLocation"), location }),
  z.strictObject({ type: z.literal("chooseOption"), option: count }),
  z.strictObject({
    type: z.literal("chooseTargets"),
    ...costs,
    ...choices,
    targets,
    payCost: z.boolean().optional(),
  }),
  z.strictObject({ type: z.literal("chooseCards"), cards: ids, order: ids.optional() }),
  z.strictObject({ type: z.literal("orderTriggers"), ids }),
  z.strictObject({ type: z.literal("assignDamage"), order: ids }),
  z.strictObject({ type: z.literal("assignSplitDamage"), allocations: z.record(id, count) }),
  z.strictObject({ type: z.literal("cancelPlay") }),
  z.strictObject({ type: z.literal("concede") }),
  z.strictObject({
    type: z.literal("setPriority"),
    mode: z.enum(["auto", "full-control"]).optional(),
    holdNext: z.boolean().optional(),
    skipResourceOnly: z.boolean().optional(),
  }),
]) satisfies z.ZodType<Action>;

// A new native action must be added to the wire codec before it can be hosted.
type AssertNever<T extends never> = T;
export type MissingHostedAction = AssertNever<
  Exclude<Action["type"], z.infer<typeof automatedActionSchema>["type"]>
>;

const deck = z.strictObject({
  legend: id,
  champion: id,
  main: ids,
  runes: ids,
  battlefields: ids,
  sideboard: ids.optional(),
  additionalLegends: ids.optional(),
});
export const automatedConfigSchema = z.strictObject({
  players: z.tuple([deck, deck]),
  seed: z.number().int().min(0).max(0xffffffff),
  firstPlayer: z.enum(["p1", "p2"]).optional(),
  battlefields: z.tuple([id, id]),
  format: z.literal("standard"),
  banList: banListSchema.optional(),
}) satisfies z.ZodType<GameConfig>;

export const automatedPreparationSchema = z.strictObject({
  version: z.literal(1),
  battlefieldsByOwnerId: z.record(id, id),
});

export const automatedHistoryEntrySchema = z.strictObject({
  player: z.enum(["p1", "p2"]),
  action: automatedActionSchema,
});

/** Replay verified snapshot; no unchecked raw engine state is restored. */
export const automatedSnapshotSchema = z.strictObject({
  ctx: riftboundClockSchema.optional(),
  terminalReason: z.enum(["timeout", "disconnect"]).optional(),
  kind: z.literal("riftbound-automated"),
  codecVersion: z.literal(1),
  rulesVersion: z.literal("2026-10-09"),
  seats: z.tuple([id, id]),
  config: automatedConfigSchema,
  actions: z.array(automatedHistoryEntrySchema).max(20_000),
  stateVersion: count,
  stateID: count,
  stateHash: z.string().regex(/^[a-f0-9]{64}$/),
});
