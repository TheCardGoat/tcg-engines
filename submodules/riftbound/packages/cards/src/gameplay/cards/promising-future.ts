import type { CanonicalCardDefinition } from "../definition.ts";
import { spell } from "../behaviors-helpers.ts";

/** Promising Future */
export const card: CanonicalCardDefinition = {
  id: "ogn-115-298",
  printings: ["ogn-115-298"],
  behavior: spell([
    {
      type: "if",
      condition: "opponentsTurn",
      effects: [
        {
          type: "inspectDeck",
          player: "opponent",
          amount: 5,
          remainder: "rest",
          select: { key: "opponent", destination: "banished" },
        },
        { type: "recycleCards", player: "opponent", to: { selected: "rest" } },
        {
          type: "inspectDeck",
          amount: 5,
          remainder: "rest",
          select: { key: "self", destination: "banished" },
        },
        { type: "recycleCards", to: { selected: "rest" } },
      ],
      otherwise: [
        {
          type: "inspectDeck",
          amount: 5,
          remainder: "rest",
          select: { key: "self", destination: "banished" },
        },
        { type: "recycleCards", to: { selected: "rest" } },
        {
          type: "inspectDeck",
          player: "opponent",
          amount: 5,
          remainder: "rest",
          select: { key: "opponent", destination: "banished" },
        },
        { type: "recycleCards", player: "opponent", to: { selected: "rest" } },
      ],
    },
    {
      type: "if",
      condition: "opponentsTurn",
      effects: [
        { type: "playCard", to: { selected: "self" }, ignoreCost: "energy", controller: "owner" },
        {
          type: "playCard",
          to: { selected: "opponent" },
          ignoreCost: "energy",
          controller: "owner",
        },
      ],
      otherwise: [
        {
          type: "playCard",
          to: { selected: "opponent" },
          ignoreCost: "energy",
          controller: "owner",
        },
        { type: "playCard", to: { selected: "self" }, ignoreCost: "energy", controller: "owner" },
      ],
    },
  ]),
};
