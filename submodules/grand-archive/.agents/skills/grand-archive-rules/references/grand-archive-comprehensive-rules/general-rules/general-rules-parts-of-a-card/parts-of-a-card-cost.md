---
official_source:
  publisher: "Weebs of the Shore"
  url: "https://rules.gatcg.com/general-rules/general-rules-parts-of-a-card/parts-of-a-card-cost"
  relation: "current_index"
---
# Parts of a Card - Cost

#### General Rules:

1. Costs of cards can come in different forms, represented by different colored circles denoted on the top left corner of a card.&#x20;
   1. Reserve costs are represented by a yellow circle.
   2. Memory costs are represented by a blue circle.
   3. Aria costs are denoted by a circle with a pink music note.

{% hint style="success" %}
The “cost” of a card,when referred to in its rules text, refers to the cost type reflected in that card. A champion’s memory cost is located beneath its printed level.
{% endhint %}

2. If the number is a reserve cost, it represents the number of cards that must be placed into the [memory zone](https://rules.gatcg.com/game-mechanics/game-mechanics-game-zones/game-zones-memory.md) (also known as Memory) face-down from that player’s hand and [reserved](https://rules.gatcg.com/glossary/game-terms.md#reserve) until the next recollection as payment for that cost.

{% hint style="warning" %}
To pay for a reserve cost, select X other cards from your hand where X is the cost required to activate the desired card and place them into your Memory zone face-down.
{% endhint %}

3. If the number is a memory cost, the cost must be paid by banishing randomly selected cards from the [Memory zone](https://rules.gatcg.com/game-mechanics/game-mechanics-game-zones/game-zones-memory.md).
   1. To pay for a Memory cost, X cards are randomly selected from the Memory zone, where X is the Memory cost to materialize the desired card.&#x20;
      1. Non-random forms of payment for a given cost are paid before random costs are paid.
4. If the number is an Aria cost, a player pays that cost by removing that many Aria counters from that player's champion.
5. If there are any additional costs for playing a card or for activating abilities, they must be paid during the correct play method sequence.
6. If a card or effect would specify a cost as a result of the card resolving, payment of these costs follows the rules text and timing therein.

{% hint style="danger" %}
Effects and abilities can modify costs to be paid.
{% endhint %}

6. To calculate the required cost, simultaneously add the numeric value of any cost increases applied by any modifying effects and subtract the numeric values of any cost decreases applied by any modifying effects. The result is the numeric cost required to be paid.
7. Reduction and increases of costs change the default cost type for cards by reducing or increasing that cost type, respectively. Default costs are reserve costs for main deck cards and memory costs for material deck cards.
8. Costs cannot be reduced below 0; If a cost would be numerically reduced to a number below 0, that cost is set to 0 instead.
9. If a card has a variable cost represented by X, the value of X is treated as the number chosen as X as it was placed on the Effects Stack.
   1. The value of X is treated as 0 while the card is not on the Effects Stack, unless when considered as part of an explicitly defined set of cards (rather than an implicit set). See the example below.
   2. If a card with a variable cost is allowed to be played without paying for its reserve or memory cost, X must be chosen as 0; players may not choose any other values for X in this case.
   3. References to the value X as part of the effects for a given card or object will be treated as the previously chosen value of X for that card.
   4. If a card with a variable cost in the Effects Stack is [copied](https://rules.gatcg.com/game-mechanics/game-mechanics-copy.md), the copied instance will assume the value of X chosen for the original card.

{% hint style="warning" %}
E.g., "Cards that cost less than 3" and "Cards that cost 0, 1, or 2" are not the same, as the value of X is considered 0 and falls under the implied set, but not the explicit set where X must be explicitly mentioned. The same is true for searching or finding a card with a cost of 0; this specifically defines a cost of 0 rather than 0 or X and is thus restricted only to selections of cards with a written cost of 0.
{% endhint %}

10. Objects that have a cost of X will be treated as having a cost of 0.
    1. If an effect copies an object on the field with any values of X among its costs or of a previously set value for X, the copy will be made with those values of X set to 0.
11. No Opportunity is given to players and no player actions may be taken between any of the steps involved in a player paying for a cost.
