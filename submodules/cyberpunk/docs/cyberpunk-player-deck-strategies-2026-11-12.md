# Cyberpunk: deck plans for human players

This guide covers the 18 authored deck lists in the repository. It gives a practical starting plan for each list, not a proof that the plan is optimal. The card interactions come from the local card definitions and rules. Where a recommendation comes from a controlled simulator test, it is marked **Tested**. Other lines are **play suggestions**: use the game state and card text to make the final decision.

The tests use the local simulator and a fixed set of opponents. A result for a bot does not guarantee the same result for a human or in a different metagame. The exact lists matter: cards or Legend substitutions can change a plan.

The first-player figures average both target seats. Only one target seat per matched block was offered the choice, so those figures are not the gain for every individual game.

The [authored deck lists](../packages/utils/src/authored-decks.ts), [card definitions](../packages/cards/src/cards/), and [local comprehensive rules](../.agents/skills/cyberpunk-tcg-rules/references/comprehensive-rules.md) are the source for names, effects, and timing.

## Rules that change the plan

- You normally win when you start your turn with at least seven Gigs. During overtime, you win as soon as you have seven. Plan for the rival's next turn, not just the number you can steal now.
- During your main phase, you may sell one card with a Sell Tag from your hand as the normal sell action. The sold card becomes a ready Eddie. Consider the next two turns before selling a unique answer or the only early Unit.
- A Unit normally enters with Lag: it cannot attack or use Spend effects until Lag ends at the end of the turn. Card effects and keywords can permit specific exceptions. A free Unit from Steel Dragon can attack rival Units that turn; this does not by itself let it attack a Gig area.
- A ready Unit with 1–9 power normally steals one Gig in a successful attack on a Gig area; 10–19 power steals two. Count blockers, defensive effects, and available Eddies before committing.
- A min Gig is a die showing its lowest possible value. A value-pair is two dice showing the same value in the same Gig area; one die can count in only one pair. Street Cred is the sum of the values, not the number of dice.
- The normal opening gives at most one mulligan. An experiment with three simple keep rules was inconclusive. Keep a playable mix of early development, a sellable card, and a realistic path to the deck's plan; do not assume a simple fixed count is proven best.
- **Tested first-player choice:** For each of the three tournament lists in sections 16–18, choosing to take the first turn beat giving it to the rival in matched local games with the original learned policy. Each deck used 3,600 seed blocks and 14,400 games; all three family-adjusted intervals favored taking the first turn. This is a useful default for those tested lists and matchups, not a guarantee for every human game.

## 1. Overwatch — Recharge Control

**Legends:** Hanako Arasaka: Daughter of the Emperor; Goro Takemura: Hands Unclean; Viktor Vektor: Sit Down and Relax. [Full deck list](../packages/utils/src/authored-decks.ts#L26).

**Goal.** Use cheap Units to prevent an early Gig deficit, then turn a ready Legend into a repeatable answer with Overwatch and Sandevistan. Finish with Goro, Panam, or another surviving attacker.

**Opening.** Look for Corpo Security or MaxTac Squadron, a card you can sell, and a practical route to your Gear. Viktor's Call looks at the top five and can find up to two Gear cards costing 2 or less; it cannot find the four-cost Overwatch. The Heist can search for Gear, but check its exact free-play condition before relying on it.

**Middle game.** Overwatch's quick ability costs one Eddie, spends its carrier, and discards a card. It defeats a **spent** rival Unit only if that Unit's cost is no greater than the discarded card's cost. Keep the Eddie and a suitable discard if the rival has a high-value target. Sandevistan readies its carrier at the end of your turn; it does not supply the Eddie or the discard. Corporate Surveillance can spend a rival Unit costing 4 or less, making an eligible target for Overwatch. Protect the carrier and use Riot Shield when a block is worth the commitment.

**Close.** Develop Goro or Panam when the board allows. Goro gains power on attack if all friendly Legends are face-up; Panam can call a Legend for free during your turn and can turn an attack and discard into draws. Attack the Gig area when the gains outweigh losing a defender.

**Tested.** Forcing Hanako as the first called Legend reduced the original model's score by 13.35 percentage points versus its unchanged choice, with a family-adjusted interval from −19.31 to −7.39 points. **First-player choice:** In a separate broad-model test, taking the first turn when offered scored 12.18 points higher than giving it away (both-seat average; adjusted interval +6.13 to +18.23; 14,400 games). This does not prove one other Legend is always right. In the stronger Overwatch specialist, forcing Goro first scored 20.65 points above Hanako (adjusted interval +15.13 to +26.17) and 8.29 points above Viktor (+2.77 to +13.81), in 21,600 fresh games. Goro is the tested first-call default for this list against these opponents; later calls and other matchups can differ. A separate test with the round-6 model also favored Goro over Hanako (+16.39 points; interval +10.03 to +22.75) and Viktor (+7.10; +0.74 to +13.45), in another 21,600 games.

## 2. Alt + Gears — Multiplied Economy

**Legends:** Viktor Vektor: Sit Down and Relax; River Ward: Detective on the Hunt; Jackie Welles: Pour One Out For Me. [Full deck list](../packages/utils/src/authored-decks.ts#L52).

**Goal.** Equip useful carriers, then use Alt Cunningham: Mother of Daemons to draw when an equipped friendly Unit or Legend is spent. Use those extra cards to sustain removal and attackers.

**Opening.** Secondhand Bombus is an early Blocker. Viktor Vektor: You Might Feel a Little Pinch can put an eligible cheap Cyberware from trash onto another friendly Unit. The Legend Viktor can search for cheap Gear. Prefer a hand that can develop a carrier and sell; an expensive Alt or Placide alone does not protect the first few turns.

**Middle game.** NetWatch Netdriver draws when its carrier is spent; Zetatech Faceplate adjusts a Gig when its carrier is spent and can draw when you control three different values. With Alt on the field, a spend of an equipped carrier can trigger both Alt and that Gear. These are separate triggers, and each needs its printed condition. Distribute Gear where you can use it rather than loading one exposed Unit with everything.

**Close and defense.** Placide can discard a Program on play or attack to bottom-deck a rival Unit. Keep a suitable Program when you need that answer. Alt can also prevent a rival stealing a selected Gig if you discard a card whose cost equals that Gig's value. Keep the right cost only when the protected die is worth the card.

**Tested.** With the Alt + Gears specialist against the fixed test opponents, forcing Jackie as the first Legend scored 6.29 points above Viktor (adjusted interval +0.77 to +11.81) in 21,600 games. **First-player choice:** Taking the first turn with the broad model scored 9.56 points higher than giving it away (both-seat average; interval +3.51 to +15.60; 14,400 games). Jackie versus River was inconclusive; the result does not identify the best first call overall.

## 3. Yorinobu — Two Units for the Price of One

**Legends:** V: Streetkid; Yorinobu Arasaka: Embracing Destruction; Viktor Vektor: Sit Down and Relax. [Full deck list](../packages/utils/src/authored-decks.ts#L78).

**Goal.** Build a board while progressing toward seven Eddies, then play Yorinobu Arasaka: Steel Dragon and use its free Unit to solve the current board.

**Opening.** A playable early Unit and a sellable card are more useful than several seven-cost cards with no development. Swordwise Huscle plus Mantis Blades reaches five power, so Huscle's attack draw condition is met. The Heist can find Gear; Viktor can recover suitable Cyberware for another friendly Unit.

**Middle game.** Preserve at least one useful Unit costing 4 or less in hand or trash if you can do so without losing the board. Meredith is a Blocker and gains power while fighting a Legend. 6th Street Recruits can increase a Gig when a friendly Unit steals a d6. Choose the free Steel Dragon Unit for the current need: an immediate fight, a future attacker, or defense.

**Close.** Steel Dragon's free Unit can attack rival Units immediately, but the permission does not grant an immediate attack on the rival Gig area. Plan the next attack after surviving the rival turn. Do not assume its free play gives an extra attack.

**Tested.** With the broad model, taking the first turn when offered scored 12.15 points above giving it away (both-seat average; adjusted interval +6.11 to +18.20; 14,400 games). This is a default for the tested matchups.

## 4. Cyberpsychosis + Deadman — Burst with Insurance

**Legends:** V: Streetkid; Yorinobu Arasaka: Embracing Destruction; Dum Dum: Maelstrom Triggerman. [Full deck list](../packages/utils/src/authored-decks.ts#L103).

**Goal.** Put Gear on a Unit that can make a meaningful attack, then use Cyberpsychosis to reach a useful power threshold. Deadman Transmitter can protect a carrier from one defeat event.

**Opening.** Develop Swordwise Huscle, Dexter, or another affordable Unit before assembling expensive Gear. Mantis Blades adds power and helps Huscle reach five power on attack. Dum Dum can draw on Call and can spend to increase a friendly Unit's power based on its equipped Gear.

**Burst turn.** Cyberpsychosis gives an equipped Unit +3 power for each Gear it has. If that Unit steals or fights, the effect schedules its defeat at the end of the turn. Count the actual power after all legal effects: reaching 10 can change an unblocked attack from one Gig to two. Check blockers and any rival quick responses before paying.

**Insurance.** Deadman says to defeat the Transmitter instead if its carrier would be defeated. This is useful when a defeat event would otherwise remove the carrier, but it is not a blanket promise against every removal effect. Confirm the order of effects and keep enough resources to rebuild if the carrier leaves play.

**Tested.** With the broad model, taking the first turn when offered scored 9.50 points above giving it away (both-seat average; adjusted interval +3.45 to +15.55; 14,400 games). This is a default for the tested matchups.

## 5. Johnny — Fight, Ready and Steal

**Legends:** V: Streetkid; Saburo Arasaka: Stubborn Patriarch; Goro Takemura: Hands Unclean. [Full deck list](../packages/utils/src/authored-decks.ts#L129).

**Goal.** Use Johnny Silverhand: Never Stop Fighting to win a favorable fight, ready from his first fight win that turn, and then take an additional legal attack.

**Opening.** Play Corpo Security, MaxTac Squadron, or Swordwise Huscle to contest early attacks. Mantis Blades takes Huscle from three to five power, turning on its draw on attack. Use the board position, not the combo alone, to decide whether to commit Gear.

**Johnny turn.** Johnny wins fights against CORPO Units, and the first time he wins a fight each turn he readies. If a legal CORPO target and the attack sequence are available, a fight can clear a defender and ready Johnny for a later attack. Satori draws when its carrier wins a fight against a rival Unit. A ready after a fight is not itself a second attack; you must still satisfy attack rules.

**Alternative.** Corporate Surveillance spends a rival Unit costing 4 or less, while Riot Shield can give a carrier Blocker. Use these to survive until Johnny or Oda can change the board. Avoid assuming Johnny can win every fight: his automatic win text is limited to CORPO Units.

**Tested.** With the Johnny specialist and fixed test opponents, forcing Goro as the first Legend scored 6.29 points above Saburo (adjusted interval +0.77 to +11.81) in 21,600 games. In a separate test with expanded Gig choices, V scored 7.86 points above Saburo (adjusted interval +2.20 to +13.52), while V versus Goro was inconclusive. Neither test establishes one best first call. **First-player choice:** Taking the first turn with the broad model scored 13.49 points higher than giving it away (both-seat average; interval +7.44 to +19.53; 14,400 games).

## 6. Hanako + Netdriver — Gigs as Draw Engine

**Legends:** Hanako Arasaka: Daughter of the Emperor; Goro Takemura: Hands Unclean; Alt Cunningham: Soulkiller Architect. [Full deck list](../packages/utils/src/authored-decks.ts#L151).

**Goal.** Make matching Gig values and use Hanako's swap to improve the board, while NetWatch Netdriver rewards spending its carrier. Use the cards drawn to develop attackers.

**Opening.** Start with a Unit such as Corpo Security, MaxTac Squadron, or Jacked-In Voodoo Boy, plus a sellable card. Jacked-In cannot attack unless you played a Program that turn. Peace Offering can set a Gig to another Gig's value and draws if you control a value-pair after it resolves.

**Engine.** Hanako: Daughter of the Emperor swaps a friendly and a rival Gig when spent, and draws at the start of your turn for each friendly value-pair. Netdriver on Hanako draws when she is spent. Sandevistan can ready the carrier at the end of your turn. Check the resulting ownership and values before the swap; a high-value die is not automatically the most valuable die to receive.

**Close and defense.** Goro, Panam, and Oda provide field pressure. Chrome Reverie stops a rival Unit from attacking until your next turn and can call a Legend for free if you control a min Gig. Overwatch also spends its carrier, so placing several Spend abilities on one Legend creates a choice between them.

**Tested.** Forcing Hanako as the first called Legend reduced the original model's score by 11.93 points versus its unchanged choice, with a family-adjusted interval from −17.89 to −5.97 points. **First-player choice:** The broad model scored 11.81 points higher by taking the first turn when offered (both-seat average; adjusted interval +5.76 to +17.85; 14,400 games). With the broad model, forcing Goro first scored 15.49 points above Hanako (adjusted interval +9.13 to +21.84) and 7.72 points above Alt (+1.37 to +14.08), in 21,600 fresh games. A separate round-6 test also favored Goro over Hanako by 13.64 points (+7.28 to +20.00) and Alt by 7.99 points (+1.63 to +14.34). Goro is the tested first-call default for this list under those models and opponent mixes. These findings concern the first call, not Hanako’s value later.

## 7. Oda + Industrial Assembly — Pairs and Plateaus

**Legends:** Hanako Arasaka: Daughter of the Emperor; Saburo Arasaka: Stubborn Patriarch; Yorinobu Arasaka: Embracing Destruction. [Full deck list](../packages/utils/src/authored-decks.ts#L177).

**Goal.** Build matching Gig values, then use Sandayu Oda: Hanako's Guardian to spend rival Units and make an immediate Unit attack. Industrial Assembly also helps create a high-value Gig for draws.

**Opening.** Corpo Security and MaxTac Squadron provide early board presence. Sell toward Oda without selling every early Unit. Peace Offering sets one Gig to another's value and can draw when you control a pair. Industrial Assembly increases a Gig by up to four and draws if you control an eight-or-higher Gig afterward; it does not set an arbitrary pair by itself.

**Oda turn.** Oda spends a rival Unit for each friendly value-pair when played, and may attack rival Units the turn it is played. Count pairs before playing: three equal dice are one pair, not three. Spend the Units that matter for your attack or next defense. If Oda's immediate fight is unsafe, keep it for defense or a later turn.

**Close.** Goro: Losing His Way gains power when all friendly Legends are face-up. Panam can call a Legend for free during your turn. Consider the eight-power draw threshold for Kerry and the ten-power two-Gig threshold when deciding where to use Gear.

**Tested.** Taking the first turn with the broad model scored 8.26 points higher than giving it away (both-seat average; adjusted interval +2.22 to +14.31; 14,400 games).

## 8. Judy — Top-of-Deck Discount, Not a Guaranteed Top

**Legends:** Alt Cunningham: Soulkiller Architect; Jackie Welles: Pour One Out For Me; Judy Álvarez: Braindance Maestro. [Full deck list](../packages/utils/src/authored-decks.ts#L203).

**Goal.** Use Judy Álvarez: Nothing to Doubt to reveal the top card and potentially play it for free, while your early Units and Programs buy time.

**Opening.** Evelyn Parker or Jacked-In Voodoo Boy gives you a path to early play. Keep at least one practical Program if you need Jacked-In to attack. Trust No One and Chrome Reverie can protect the board and support min-Gig conditions. A costly card already in hand is not a card on top of the deck.

**Judy turn.** Judy's ability costs one Eddie and spends her. Reveal the top card; you may play it for free, otherwise add it to your hand. Consider whether to use that ability before attacking, because both may require Judy to spend. A NetWatch Netdriver on a carrier draws when that carrier is spent, but putting it on Judy increases the cost of losing her.

**Close.** Use Placide to remove an important rival Unit if you can discard a Program. Towerfall is strongest when its printed condition lets you choose both modes; check Street Cred before spending six Eddies. Your Judy Legend has a separate ability from the Judy Unit: its Spend mills the top card and may return it only if it is a Program.

**Tested.** Taking the first turn with the broad model scored 6.82 points higher than giving it away (both-seat average; adjusted interval +0.77 to +12.87; 14,400 games).

## 9. Relic + Placide — Surgical Reanimation

**Legends:** Viktor Vektor: Sit Down and Relax; River Ward: Detective on the Hunt; Alt Cunningham: Soulkiller Architect. [Full deck list](../packages/utils/src/authored-decks.ts#L228).

**Goal.** Put Placide in your trash, equip The Relic to a Unit that can be defeated, and use Relic to play Placide from trash for free. Keep a Program to pay for Placide's removal.

**Opening.** Secondhand Bombus is an early Blocker and possible Relic carrier. The Heist trashes the top four cards and can take a Gear found there. Do not count on hitting either Relic or Placide in a particular four-card sample; continue to develop if the pieces are missing.

**Sequence.** Ensure Placide is in trash and a suitable rival Unit is present. Equip Relic to a friendly Unit, then arrange a legal defeat. Live with the Aftermath makes each player defeat one of their Units and is one possible route. Relic's Defeated effect plays **another** Unit costing 9 or less from trash for free, then bottom-decks the defeated carrier. Placide's Play effect can bottom-deck a rival Unit if you discard a Program. Keep the discard before triggering the sequence.

**Risk.** The rival chooses their own Unit for Aftermath, so it does not necessarily remove their best threat. The Relic carrier can be removed or the trash changed before the sequence. Alt and Netdriver are alternative sources of cards when the combo is not ready.

**Tested.** Taking the first turn with the broad model scored 10.40 points higher than giving it away (both-seat average; adjusted interval +4.36 to +16.45; 14,400 games).

## 10. Relic + Smasher — Total Sweep

**Legends:** Viktor Vektor: Sit Down and Relax; River Ward: Detective on the Hunt; Dum Dum: Maelstrom Triggerman. [Full deck list](../packages/utils/src/authored-decks.ts#L254).

**Goal.** Use The Relic to put Adam Smasher: Metal Over Meat from trash onto the field. Smasher's Play effect defeats all other Units.

**Opening.** Develop Bombus, Dexter, or Viktor and use The Heist to look for Gear while filling the trash. You need both Smasher in trash and a Relic-equipped carrier; do not spend all resources chasing one missing piece while the rival builds an attack.

**Sweep.** Relic triggers when its carrier is defeated and can play another Unit costing 9 or less from trash, which includes the nine-cost Smasher. Smasher then defeats all other Units, including your own. Check the rival's board and the value of your other Units before triggering it. Live with the Aftermath can defeat the Relic carrier, subject to each player choosing their own Unit.

**Afterward.** Smasher normally enters with Lag. Its 15 power threatens two Gigs on a later successful Gig-area attack, but the opponent gets a turn to answer it. Do not overbuild Units just before your own sweep. A Legend with the same name is a different card from the nine-cost Unit; check which one the effect can play.

**Tested.** Taking the first turn with the broad model scored 7.11 points higher than giving it away (both-seat average; adjusted interval +1.07 to +13.16; 14,400 games).

## 11. Red/Yellow/Green — Low-Cost Value

**Legends:** Yorinobu Arasaka: Embracing Destruction; Viktor Vektor: Sit Down and Relax; Goro Takemura: Hands Unclean. [Full deck list](../packages/utils/src/authored-decks.ts#L280).

**Goal.** Develop efficient Units and Gear, draw from useful attacks and spends, and turn a stable board into repeated Gig attacks.

**Opening.** Swordwise Huscle plus Mantis Blades reaches five power, meeting Huscle's attack-draw condition. Viktor can play eligible low-cost Cyberware from trash onto another friendly Unit. Sell spare cards to maintain the Eddie curve, but account for whether your only early Unit or Gear is needed to make an attack.

**Value engine.** Kerry: The Last Rockerboy draws two when spent if you control a Gig showing eight or more. Industrial Assembly can increase a Gig by up to four and draw under the same eight-or-higher condition. A Zetatech Faceplate on Kerry adds a Gig adjustment when Kerry is spent and may draw if you control three different Gig values. Check that both conditions are met before committing Kerry's spend.

**Close.** Use 6th Street Recruits to benefit when a friendly Unit steals a d6. Satori gives a draw when its carrier wins a fight against a rival Unit. Choose between a profitable fight and a direct Gig attack based on whether the rival can threaten seven Gigs on their next turn.

**Tested.** Taking the first turn with the broad model scored 10.22 points higher than giving it away (both-seat average; adjusted interval +4.18 to +16.27; 14,400 games).

## 12. Red/Yellow/Blue — Low-Cost Tempo

**Legends:** Yorinobu Arasaka: Embracing Destruction; Viktor Vektor: Sit Down and Relax; Alt Cunningham: Soulkiller Architect. [Full deck list](../packages/utils/src/authored-decks.ts#L305).

**Goal.** Establish a cheap attacker, add power efficiently, and use cheap Programs to keep pressure rather than waiting for a large combo.

**Opening.** Swordwise Huscle plus Mantis Blades is a draw-capable attacker once Lag ends. Psycho Squad and other affordable Units offer a second route when that pair is missing. Preserve a sellable card and at least one useful Unit; an opening hand of only Programs can cycle without creating a board.

**Middle game.** Floor It is Quick: it gives a rival Unit −1 power for the turn and draws a card. A one-power change can alter a fight, but it will not always change the outcome. Kerry plus Zetatech Faceplate gives a Gig-adjustment and draw engine when its conditions are met. Viktor can recover suitable cheap Cyberware from trash for another Unit. Do not spend Kerry simply to trigger Faceplate if keeping the Unit ready is more valuable.

**Close.** Count the number of attacks that survive blocks and the rival's possible counterattack. Cycling for more cards has a cost: stop spending time and Eddies on it when another developed attacker will put you closer to seven Gigs.

**Tested.** Taking the first turn with the broad model scored 6.14 points higher than giving it away (both-seat average; adjusted interval +0.09 to +12.18; 14,400 games). With the specialist on the expanded bridge, calling Viktor first scored 6.32 points above Alt (adjusted interval +0.04 to +12.60) in 21,600 games; Viktor versus Yorinobu was inconclusive. Both positive lower bounds are close to zero, so neither result settles every situation.

## 13. RRY — Steel Dragon on curve

**Legends:** V: Streetkid; Dexter DeShawn: Off the Grid; Muamar Reyes: El Capitán. [Full deck list](../packages/utils/src/authored-decks.ts#L330).

**Goal.** Develop a sturdy board on the way to seven Eddies, then play Steel Dragon and a useful Unit costing 4 or less from hand or trash.

**Opening.** Look for a sellable card and a route to Dexter: One Last Chance, La Llorona, 6th Street Recruits, or Meredith. Dexter and Muamar Legends each give a choice when called; draw if that serves the curve better than their other option. All Is Lost trashes the top three cards and adds a Unit from among them to your hand; The Heist can find Gear. The exact play depends on your starting Eddies and first-player status.

**Middle game.** La Llorona is a Blocker and can increase a Gig by up to three when it uses Blocker. Meredith is also a Blocker and gains two power while fighting a Legend. Place Mantis Blades or Satori where the carrier can attack or fight without losing all your defense. 6th Street Recruits rewards a friendly Unit stealing a d6.

**Steel Dragon turn.** Choose an eligible Unit from hand or trash to play for free. That Unit may attack rival Units on the turn it is played; the text does not permit an immediate Gig-area attack by itself. A free Meredith or La Llorona can also help defend if an immediate fight is poor. Plan around blockers and removal rather than assuming the seven-cost play wins immediately.

**Tested.** Taking the first turn with the broad model scored 10.51 points higher than giving it away (both-seat average; adjusted interval +4.47 to +16.56; 14,400 games).

## 14. BBG — Towerfall control

**Legends:** Alt Cunningham: Soulkiller Architect; Hanako Arasaka: Daughter of the Emperor; Jackie Welles: Pour One Out For Me. [Full deck list](../packages/utils/src/authored-decks.ts#L352).

**Goal.** Slow the rival's first attacks, use Programs and min-Gig conditions to keep cards flowing, then remove a developed board with Towerfall when its conditions favor you.

**Opening.** Jacked-In Voodoo Boy offers an early body but needs you to have played a Program that turn before it can attack. Trust No One can reduce a Gig by up to three, then draws if you control a min Gig. Peace Offering can create a value-pair and draw. Keep a useful Program for Jacked-In instead of treating every cheap Program as a sale.

**Control.** Chrome Reverie stops one rival Unit from attacking until your next turn and can call a Legend for free if you control a min Gig. Les Élémens bottom-decks a rival's lowest-power Unit, not any Unit you choose. Maman Brigitte's Play effect can bottom-deck an **unequipped** rival Unit if you discard two Programs. Placide can discard one Program on Play or Attack to bottom-deck a rival Unit. Neither Maman nor Placide has Blocker merely because they are control cards.

**Towerfall and finish.** Towerfall normally lets you choose one of its two effects: give all rival Units −5 power this turn, or bottom-deck all rival Units with power zero. If you have less Street Cred than the rival, you choose both. Check the values and board state before casting. Lizzy Wizzy has Blocker and can play a Program costing 3 or less from hand or trash for free on Play; that Program is bottom-decked after play. Pepe can ready up to two MERC Legends on attack if you control a value-pair.

**Tested.** Taking the first turn with the broad model scored 11.35 points higher than giving it away (both-seat average; adjusted interval +5.30 to +17.39; 14,400 games).

## 15. RRY — Detonate gear curve

**Legends:** V: Streetkid; Dexter DeShawn: Off the Grid; Muamar Reyes: El Capitán. [Full deck list](../packages/utils/src/authored-decks.ts#L378).

**Goal.** Follow the same sturdy curve as the Steel Dragon list while keeping Detonate available for a valuable rival Gear.

**Opening.** Find an early Unit, a sale, and a way toward the seven-Eddie Steel Dragon turn. La Llorona and Meredith can block; 6th Street Recruits rewards stealing a d6. Equip Mantis Blades to a carrier that can use the power without exposing every defender.

**Removal.** Detonate is Quick and defeats a **rival Gear with power 2 or less**. It does not directly defeat a Unit. Check the Gear's current power and whether the rival can respond. Use Carnage at the Colosseum against a rival Unit with less power than one of your friendly Units; the comparison is strict.

**Close.** Steel Dragon can play a Unit costing 4 or less from hand or trash for free and lets that Unit attack rival Units that turn. Choose an immediate fight only if the Unit survives or the trade is worthwhile. A later Gig attack needs its own legal opportunity.

**Tested.** Taking the first turn with the broad model scored 10.04 points higher than giving it away (both-seat average; adjusted interval +4.00 to +16.09; 14,400 games).

## 16. Meta — 4 Yellow / 2 Red Smasher tempo

**Legends:** Adam Smasher: Ender of Legends; River Ward: Detective on the Hunt; Viktor Vektor: Sit Down and Relax. [Full deck list](../packages/utils/src/authored-decks.ts#L401).

**Goal.** Develop a succession of cheap Units, use Gear to make attacks profitable, and keep Adam Smasher: Ender of Legends available as a Go Solo threat and removal.

**Opening.** Secondhand Bombus and Sketchy Ripper can establish early presence; Dexter, Augmented Negotiators, and 6th Street Recruits extend the board. Mantis Blades gives two power for one Eddie. Keep at least one practical development line and a card to sell, then assess whether a Gear or Unit is needed first.

**Combat.** Johnny wins fights against CORPO Units and readies the first time he wins a fight each turn; Satori draws when its carrier wins a fight against a rival Unit. Those effects can make a fight valuable before a Gig attack, but legal targets and defense still matter. 6th Street Recruits can increase a Gig after a friendly Unit steals a d6. Use Bombus as a Blocker when stopping the incoming attack is worth spending it.

**Removal and close.** Detonate defeats rival Gear with power 2 or less. Live with the Aftermath makes each player defeat one of their own Units, so the rival can choose a less important Unit. Smasher's Go Solo plays that Legend as a ready Unit, and its Play effect defeats a rival Unit. Check the cost and resulting position before committing the Legend.

**Tested.** Forcing River Ward as the first called Legend lowered the original model's score by 10.02 points versus the unchanged model, with a family-adjusted interval from −13.92 to −6.12 points. With the broad model, calling Adam Smasher first scored 10.35 points above River (adjusted interval +3.99 to +16.70) and 8.21 above Viktor (+1.85 to +14.56), in 21,600 games. A separate fresh test also favored Smasher over both. Smasher is the tested first-call default for this model and opponent mix; River can still be useful later. Taking the first turn with the broad model scored 13.06 points higher than giving it away (both-seat average; adjusted interval +7.01 to +19.10; 14,400 games).

## 17. Meta — 4 Blue / 2 Green Towerfall control

**Legends:** Alt Cunningham: Soulkiller Architect; Hanako Arasaka: Daughter of the Emperor; Jackie Welles: Pour One Out For Me. [Full deck list](../packages/utils/src/authored-decks.ts#L432).

**Goal.** Protect your Gig count through the rival's attack wave, use min-Gig and pair effects for cards, and time removal to regain the board.

**Opening.** Jacked-In needs a Program played that turn to attack. Trust No One can reduce a Gig and draw if you control a min Gig; Peace Offering can make a value-pair and draw. Three Mouths searches the top three, adds one card, and may add one more for each friendly min Gig. Use the selection to find the missing answer or development rather than assuming it always finds Towerfall.

**Defense.** Lizzy Wizzy has Blocker and can replay a Program costing 3 or less from hand or trash on Play. Riot Shield grants Blocker to its carrier. Maman Brigitte and Placide are removal Units; they do not inherently have Blocker. Chrome Reverie can stop a rival Unit from attacking and gives a free Legend call if you control a min Gig.

**Towerfall.** Normally choose either −5 power to all rival Units for the turn or bottom-deck rival Units at power zero. If your Street Cred is lower than the rival's, choose both. Plan your Gig adjustments and remaining Eddies around this condition; a high Gig total can help you race but may remove the two-mode benefit.

**Tested.** Forcing Hanako as the first called Legend lowered the original model's score by 5.10 points versus the unchanged model, with a family-adjusted interval from −9.00 to −1.20 points. It does not establish that a different fixed call is optimal in every hand. Taking the first turn with the broad model scored 10.53 points higher than giving it away (both-seat average; adjusted interval +4.48 to +16.57; 14,400 games).

## 18. Meta — 4 Red / 2 Green Smasher Steel Dragon

**Legends:** Adam Smasher: Ender of Legends; Padre: Man of the Cross; V: Streetkid. [Full deck list](../packages/utils/src/authored-decks.ts#L462).

**Goal.** Use the early Unit curve and combat effects to contest Gigs, then convert Steel Dragon's free Unit and Smasher's removal into a favorable attack sequence.

**Opening.** Field Operator, Valentino Street Racer, 6th Street Recruits, and Meredith offer early development. Mantis Blades adds power; Riot Shield supplies Blocker to its carrier. Sell toward Steel Dragon without giving up the only Unit needed to survive or take an early Gig.

**Middle game.** Carnage defeats a rival Unit with less power than a friendly Unit. Industrial Assembly increases a Gig by up to four and can draw if you control an eight-or-higher Gig. Peace Offering can set a Gig to another's value and draw if you have a value-pair. Choose effects for the immediate board: more Street Cred and more Gig dice are different advantages.

**Close.** Steel Dragon plays a Unit costing 4 or less from hand or trash for free, with permission to attack rival Units that turn. Adam Smasher: Ender of Legends can Go Solo as a ready Unit and defeats a rival Unit on Play. These are separate effects; Steel Dragon does not grant its free Unit a second attack or a free Gig-area attack. Count the defender's Blockers and the cost of leaving yourself open.

**Tested.** Forcing Padre as the first called Legend lowered the original model's score by 7.21 points versus the unchanged model, with a family-adjusted interval from −11.11 to −3.31 points. In a separate 21,600-game test, calling Adam Smasher first scored 7.18 points above Padre (adjusted interval +0.82 to +13.54); Smasher versus V was inconclusive. Padre can still be useful when its Call or Gig-setting effect addresses the current position. Taking the first turn with the broad model scored 14.90 points higher than giving it away (both-seat average; adjusted interval +8.86 to +20.95; 14,400 games).
