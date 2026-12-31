import { grandArchiveObjectFace } from "../../game/card-runtime.ts";
import { grandArchiveObjectId, type GrandArchivePlayerId } from "../../game/identity.ts";
import type { GrandArchiveCardInstance } from "../../game/model.ts";
import { GRAND_ARCHIVE_PRIVATE_ZONES } from "../../game/zones.ts";
import {
  requireGrandArchiveCard,
  type GrandArchiveMatchProgram,
} from "../../kernel/match-program.ts";

export function createdObject(
  program: GrandArchiveMatchProgram,
  definitionId: string,
  ownerId: GrandArchivePlayerId,
  zone: GrandArchiveCardInstance["zone"],
  ordinal: number,
  isToken: boolean,
): GrandArchiveCardInstance {
  requireGrandArchiveCard(program, definitionId);
  const id = grandArchiveObjectId(`object-${ordinal}`);
  return {
    id,
    definitionId,
    isToken,
    ownerId,
    baseControllerId: ownerId,
    controllerId: ownerId,
    zone,
    face: "default",
    facing: (GRAND_ARCHIVE_PRIVATE_ZONES as readonly GrandArchiveCardInstance["zone"][]).includes(
      zone,
    )
      ? "face-down"
      : "face-up",
    states: new Set(),
    activationStates: new Set(),
    activationPayment: [],
    activationBindings: {},
    activationVariables: {},
    cascadeCounts: {},
    counters: ((): Readonly<Record<string, number>> => {
      if (zone !== "field") return {};
      const card = requireGrandArchiveCard(program, definitionId);
      const face = card.layout.kind === "single-faced" ? card.layout.face : card.layout.defaultFace;
      return face.stats.durability === undefined ? {} : { durability: face.stats.durability };
    })(),
    damage: 0,
    temporaryDamage: 0,
    incarnation: 1,
    objectVersion: 1,
  };
}

export function copiedBaseObject(
  program: GrandArchiveMatchProgram,
  source: GrandArchiveCardInstance,
  ownerId: GrandArchivePlayerId,
  zone: GrandArchiveCardInstance["zone"],
  ordinal: number,
  isToken: boolean,
  nameOverride?: string,
): GrandArchiveCardInstance {
  const copy: GrandArchiveCardInstance = {
    ...createdObject(
      program,
      source.activeDefinitionId ?? source.definitionId,
      ownerId,
      zone,
      ordinal,
      isToken,
    ),
    face: source.face,
    ...(nameOverride ? { nameOverride } : {}),
    ...(zone === "intent" && source.hostId ? { hostId: source.hostId } : {}),
    copy: {
      sourceObjectId: source.id,
      expires: zone === "intent" ? "end-of-combat" : "when-unassociated",
    },
  };
  if (zone !== "field") return copy;
  const face = grandArchiveObjectFace(program, copy);
  return {
    ...copy,
    counters: face.stats.durability === undefined ? {} : { durability: face.stats.durability },
  };
}
