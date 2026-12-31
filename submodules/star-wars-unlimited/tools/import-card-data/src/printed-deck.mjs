import {
  allHands,
  allResources,
  asResource,
  bind,
  bounce,
  choose,
  chosen,
  condition,
  discard,
  draw,
  enemy,
  gte,
  hand,
  hasTarget,
  inspect,
  may,
  nonLeader,
  onPlayed,
  one,
  option,
  other,
  pay,
  payCost,
  peekHand,
  per,
  playAction,
  ready,
  resource,
  tap,
  topCard,
  triggerFor,
  units,
  weak,
} from "./ability-parts.mjs";

const search = (depth, criteria, mode = "draw") =>
  inspect(mode, depth, {
    search: true,
    ...(criteria && {
      reveal: true,
      match: { type: "card", zones: ["deck"], controller: "friendly", ...criteria },
    }),
  });
const handPlacement = bind(
  hand(),
  choose(
    option("top", "Top of the deck", { type: "reorder", target: chosen, destination: "topOfDeck" }),
    option("bottom", "Bottom of the deck", {
      type: "reorder",
      target: chosen,
      destination: "bottomOfDeck",
    }),
  ),
);
const fewer = { type: "fewerResources" };
const disaster = { traits: ["disaster"] };

export function deckRules(card, line) {
  const text = line.replaceAll("’", "'").replace(/\s+\([^()]*\)$/, "");
  const played = (...effects) => onPlayed(line, ...effects);
  const attack = (...effects) => triggerFor(line, ["attack"], effects);
  const both = (...effects) => triggerFor(line, ["played", "attack"], effects);
  switch (text) {
    case "When Defeated: If you control fewer resources than an opponent, you may resource a card from your hand. If you do, resource the top card of your deck.":
      return triggerFor(line, ["defeated"], [may(bind(hand(), asResource(chosen), asResource()))], {
        conditions: [fewer],
      });
    case "When Played: Search the top 8 cards of your deck for an upgrade, reveal it, and draw it.":
      return played(search(8, { cardTypes: ["upgrade"] }));
    case "Search the top 3 cards of your deck for a card and draw it.":
      if (card.cardType === "event") return played(search(3));
      break;
    case "When an opponent plays an event: Resource the top card of your deck.":
      return triggerFor(line, ["played"], [asResource()], {
        watch: { type: "card", controller: "opponent", cardTypes: ["event"] },
      });
    case "When Played: For each other friendly Wookiee unit, resource the top card of your deck. Ready each card resourced this way.":
      return played(
        asResource(
          { type: "card", controller: "friendly", zones: ["deck"] },
          { ready: true, per: other({ traits: ["wookiee"] }) },
        ),
      );
    case "When Played: If you control 3 or more units (including this one), you may resource the top card of your deck.":
      return played(condition(hasTarget(units(), gte(3)), [may(asResource())]));
    case "When Played: You may reveal a Disaster card from your hand. If you do or if there's a Disaster card in your discard pile, draw a card.": {
      const reveal = { type: "reveal", target: chosen };
      const held = hand(disaster);
      return played(
        condition(
          hasTarget({ type: "card", zones: ["discard"], controller: "friendly", ...disaster }),
          [may(bind(held, reveal)), draw()],
          [may(bind(held, reveal, draw()))],
        ),
      );
    }
    case "When Defeated: You may discard the top card of your deck. If it's not Villainy, give a Weakness token to an enemy unit.": {
      const dump = { type: "discard", target: chosen };
      return triggerFor(
        line,
        ["defeated"],
        [
          may(
            bind(
              topCard,
              condition(
                hasTarget({ ...chosen, aspects: ["villainy"] }),
                [dump],
                [dump, weak(enemy())],
              ),
            ),
          ),
        ],
      );
    }
    case "Action [C=1, Exhaust]: Draw a card, then put a card from your hand on the top or bottom of your deck.":
      return playAction(line, [payCost(1), tap], draw(), handPlacement);
    case "On Attack: Draw a card, then put a card from your hand on the top or bottom of your deck.":
      return attack(draw(), handPlacement);
    case "On Attack: You may pay 1 resource. If you do, look at the top 3 cards of your deck. Put any number of them on the bottom of your deck and the rest on top in any order.":
      return attack(pay(1, inspect("arrange", 3)));
    case "When Defeated: Search your deck for a card named Darth Vader, reveal it, and draw it.":
      return triggerFor(line, ["defeated"], [search("all", { title: "Darth Vader" })]);
    case "On Attack/When Defeated: Resource the top card of your deck. Then, you may return a friendly resource to its owner's hand.":
      return triggerFor(
        line,
        ["attack", "defeated"],
        [asResource(), may(bounce({ ...allResources, limit: 1, select: true }))],
      );
    case "When Played: You may resource the top card of your deck.":
      return played(may(asResource()));
    case "When Played: If you control fewer resources than an opponent, you may resource the top card of your deck.":
      return played(condition(fewer, [may(asResource())]));
    case "On Attack: You may search the top 5 cards of your deck for a non-unit card, reveal it, and put it on top of your deck.":
      return attack(may(search(5, { cardTypes: ["event", "upgrade"] }, "top")));
    case "When Played: Search the top 10 cards of your deck for a card and draw it, then discard a random card from your hand.":
      return played(search(10), {
        type: "discard",
        target: { ...allHands, controller: "friendly" },
        random: true,
      });
    case "When Played: You may put an enemy non-leader unit on the bottom of its owner's deck. Its owner draws 2 cards.":
      return played(
        may(
          bind(
            enemy(nonLeader),
            { type: "reorder", target: chosen, destination: "bottomOfDeck" },
            { type: "draw", controller: "opponent", ownerOf: chosen, amount: 2 },
          ),
        ),
      );
    case "Look at an opponent's hand. You may discard a card from it. If you do, that player draws a card.":
      if (card.cardType === "event") return played(peekHand);
      break;
    case "When Played/On Attack: Look at the top card of your deck. You may put it on the bottom of your deck.":
      return both(inspect("bottom", 1, { optional: true }));
    case "When Played/On Attack: Choose a number, then look at the top card of your deck. If its cost is the chosen number, you may reveal and draw it.":
      return both({ type: "guessCost" });
  }
}
