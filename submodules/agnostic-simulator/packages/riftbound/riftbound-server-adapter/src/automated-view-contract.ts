import { z } from "zod";
import { riftboundClockSchema } from "./automated-clock";
const player = z.enum(["p1", "p2"]);
const id = z.string().min(1);
const card = z.object({
  id,
  cardId: id,
  owner: player,
  controller: player,
  zone: z.string(),
  location: z.string().optional(),
  ready: z.boolean(),
  buff: z.number(),
  damage: z.number(),
  attachedTo: z.object({ id }).optional(),
  empowered: z.boolean().optional(),
  empowermentCount: z.number().optional(),
  stunned: z.boolean().optional(),
});
const moveDetail = z.object({
  text: z.string(),
  revealedCardId: id.optional(),
  cardIds: z.array(id).optional(),
  amount: z.number().optional(),
  location: id.optional(),
});
const participant = z.object({
  points: z.number(),
  xp: z.number().optional().default(0),
  spellEnergy: z.number().optional().default(0),
  showdownEnergy: z.number().optional().default(0),
  unitEnergy: z.number().optional().default(0),
  spellPower: z.record(z.string(), z.number()).optional().default({}),
  gearPower: z.record(z.string(), z.number()).optional().default({}),
  permanentPlayPower: z.record(z.string(), z.number()).optional().default({}),
  energy: z.number(),
  power: z.record(z.string(), z.number()),
  deckCount: z.number().int().nonnegative(),
  runeDeckCount: z.number().int().nonnegative(),
  handCount: z.number().int().nonnegative(),
  hand: z.array(card).optional(),
});
const pendingEffect = z.object({
  id,
  card: id,
  controller: player,
  resolving: z.boolean(),
  targets: z.array(id).optional(),
});

/** Only viewer-visible identities and public outcome data cross this boundary. */
export const riftboundAutomatedPresentationSchema = z.object({
  decisionOwner: player.optional(),
  pending: pendingEffect.optional(),
  /** Waiting effects behind pending, in resolution order. */
  queued: z.array(pendingEffect).optional(),
  lastEventSequence: z.number().int().nonnegative(),
  events: z.array(
    z.object({
      sequence: z.number().int().nonnegative(),
      type: z.string(),
      player: player.optional(),
      card: id.optional(),
      // Explicit public reveal only; never copied from a private draw/inspection.
      cardId: id.optional(),
      source: id.optional(),
      amount: z.number().optional(),
      inspectionDrawSequence: z.number().int().positive().optional(),
      arrival: z
        .object({
          damage: z.number().nonnegative(),
          buff: z.number().nonnegative(),
          ready: z.boolean(),
          stunned: z.boolean(),
          might: z.number().optional(),
          empowered: z.number().nonnegative(),
        })
        .optional(),
      damageBatch: z.number().int().positive().optional(),
      deck: z.enum(["deck", "runeDeck"]).optional(),
      location: z
        .union([
          z.enum(["p1:base", "p2:base"]),
          z.templateLiteral(["battlefield:", z.number().int().nonnegative()]),
        ])
        .optional(),
    }),
  ),
});
export type RiftboundAutomatedPresentation = z.infer<typeof riftboundAutomatedPresentationSchema>;

/** Browser render contract deliberately strips all fields it does not need. Never a GameState. */
export const riftboundAutomatedViewerSchema = z.object({
  ctx: riftboundClockSchema.optional(),
  correctionAvailable: z.boolean().optional().default(false),
  executionProfile: z.strictObject({
    id: z.literal("riftbound-automated"),
    version: z.literal(1),
    authority: z.literal("rules-engine"),
  }),
  stateVersion: z.number().int().nonnegative(),
  actorIdsByPlayer: z.strictObject({ p1: id, p2: id }).refine((value) => value.p1 !== value.p2),
  effectiveMightByCard: z.record(id, z.number()),
  zoneMightPreviews: z
    .array(
      z.object({
        player,
        location: id,
        current: z.number(),
        units: z.number().int().nonnegative(),
        destinations: z.array(z.object({ location: id, attack: z.number(), defense: z.number() })),
      }),
    )
    .optional(),
  presentation: riftboundAutomatedPresentationSchema.optional(),
  game: z.object({
    moveLog: z
      .array(
        z.object({
          sequence: z.number().int(),
          turn: z.number().int(),
          player,
          action: id,
          public: moveDetail,
          private: moveDetail.optional(),
        }),
      )
      .optional(),
    priorityPreferences: z
      .object({
        mode: z.enum(["auto", "full-control"]),
        holdNext: z.boolean(),
        skipResourceOnly: z.boolean(),
      })
      .optional(),
    turn: z.number().int(),
    phase: z.string(),
    turnPlayer: player,
    priority: player,
    winner: player.optional(),
    victoryScore: z.number(),
    players: z.object({ p1: participant, p2: participant }),
    cards: z.array(card),
    hidden: z.array(
      z.union([
        card,
        z.object({
          owner: player,
          controller: player,
          location: z.string(),
          zone: z.literal("hidden"),
        }),
      ]),
    ),
    battlefields: z.array(
      z.object({ id, cardId: id, owner: player, controller: player.optional() }),
    ),
  }),
});
export type RiftboundAutomatedViewer = z.infer<typeof riftboundAutomatedViewerSchema>;
