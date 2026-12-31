# Consolidated card FAQ inventory

<!-- Generated from card-faq-coverage.json. Run node tools/check-card-faq-coverage.mjs --write-inventory from the Cyberpunk workspace. -->

Source: [official card FAQ feed](https://api.netdeck.gg/api/faqs/cyberpunk?scope=card). Checked 2026-12-17.

286 source FAQs are consolidated into 278 entries. 281 source FAQs (273 entries) have behavior-test mappings. 5 source conflicts remain; their current-behavior tests do not verify the FAQ ruling. Run `vp run ci:faq` to verify every linked test.

Identical questions and answers share one entry, including repeated text on different cards. Equivalent wording is merged only with an explicit explanation. All official IDs and card-specific test mappings remain. Related questions with different assertions remain separate.

## Consolidated duplicates

- [Adrenaline Converter / Arasaka Emergency Radioport / Deadman Transmitter / Dying Night: V's Pistol / Mantis Blades / Zetatech Berserk](#faq-21a17dbf-59fe-41b0-a076-015b380c8f44): 6 source FAQs. Identical question and answer.
- [MaxTac Heavy / Octant / Trauma Team Operatives](#faq-86289bd1-7a4f-4b3e-b588-b8acc2212ad7): 3 source FAQs. Identical question and answer.
- [Rogue Amendiares: Preem Solo / Royce: Psycho on the Edge](#faq-b0f84fb0-46ee-4b99-ba25-565731cebbc8): 2 source FAQs. Identical question and answer.

## Coverage gaps

- [Appetite for Destruction](#faq-f7e7ce23-ddae-4f92-a770-e2e7a0fe368e): The FAQ requires choosing one Unit when played. Current retail text applies to the next friendly Unit that wins a fight by 3+ power, without choosing one on play.
- [Dying Night: V's Pistol](#faq-881c635b-268e-4855-8617-a84587951a8f): The FAQ keeps an end-of-turn Eddie ready effect after the host leaves. Current retail text is a separate end-of-turn ability, which needs the Gear and host in play to trigger.
- [MT0D12 Flathead](#faq-4ab27f37-6192-43a3-97eb-cf81060bb6d3): The FAQ gives the attacker less Street Cred both before and during React, yet permits Blocker. The printed ability prevents blocking in that situation.
- [Overwatch: Panam's Gift](#faq-5514dcc7-6fee-4f37-8049-922a23664c21): The FAQ describes moving Zetatech Faceplate when Overwatch resolves. Overwatch discards a card and defeats a Unit. Panam Palmer: Nomad Cavalry has the Gear movement effect.
- [Safety Override](#faq-6b38d8b1-470f-402a-aeca-024e1db97b4d): The FAQ requires choosing one Unit when played. Current retail text applies to the next friendly Unit that loses a fight, without choosing one on play.

<a id="faq-ed0b637f-567a-418c-a759-ab8deb631ce4"></a>

## 6th Street Recruits

**Question:** If a friendly Unit steals two d6 simultaneously, can you trigger this effect for each d6 that is stolen?

**Answer:** Yes.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [6th Street Recruits](https://cyberpunktcg.com/cards/6th-street-recruits) — `ed0b637f-567a-418c-a759-ab8deb631ce4`

**Unit tests:**

- [packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts](../packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts) — 6th-street-recruits FAQ 1

<a id="faq-4dc5a7cb-cb53-4a44-bcd4-33e373dafbd3"></a>

## Adam Smasher: Ender of Legends

**Question:** When Adam Smasher is called or flipped to the face-up position, will the [Play] effect trigger?

**Answer:** No.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Adam Smasher: Ender of Legends](https://cyberpunktcg.com/cards/adam-smasher-ender-of-legends) — `4dc5a7cb-cb53-4a44-bcd4-33e373dafbd3`

**Unit tests:**

- [packages/engine/src/cards/legends/adam-smasher-ender-of-legends.test.ts](../packages/engine/src/cards/legends/adam-smasher-ender-of-legends.test.ts) — does not fire PLAY when it is Called rather than played

<a id="faq-439b43af-068f-4296-923b-fd7a55ec73a9"></a>

## Adam Smasher: Ender of Legends

**Question:** When you activate the [Go Solo] effect and play your Adam Smasher to the field area will the [Play] effect trigger?

**Answer:** Yes.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Adam Smasher: Ender of Legends](https://cyberpunktcg.com/cards/adam-smasher-ender-of-legends) — `439b43af-068f-4296-923b-fd7a55ec73a9`

**Unit tests:**

- [packages/engine/src/cards/legends/adam-smasher-ender-of-legends.test.ts](../packages/engine/src/cards/legends/adam-smasher-ender-of-legends.test.ts) — pays for GO SOLO, becomes attack-ready, and defeats exactly one chosen rival Unit on PLAY

<a id="faq-89104f80-8329-4ad9-85ff-cb23f3320d53"></a>

## Adam Smasher: Ender of Legends

**Question:** If Adam Smasher is moved to an invalid area, will it be removed from the game?

**Answer:** Yes.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Adam Smasher: Ender of Legends](https://cyberpunktcg.com/cards/adam-smasher-ender-of-legends) — `89104f80-8329-4ad9-85ff-cb23f3320d53`

**Unit tests:**

- [packages/engine/src/cards/legends/adam-smasher-ender-of-legends.test.ts](../packages/engine/src/cards/legends/adam-smasher-ender-of-legends.test.ts) — is removed from the game when another real card defeats it after GO SOLO

<a id="faq-a40401c6-6467-486a-9e91-a0e95a95b210"></a>

## Adam Smasher: Metal Over Meat

**Question:** If your Adam Smasher is played during your Rival's turn will the [Play] effect trigger?

**Answer:** Yes.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Adam Smasher: Metal Over Meat](https://cyberpunktcg.com/cards/adam-smasher-metal-over-meat) — `a40401c6-6467-486a-9e91-a0e95a95b210`

**Unit tests:**

- [packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts](../packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts) — adam-smasher-metal-over-meat FAQ 1

<a id="faq-fc82d674-d5c0-42f8-9fd9-a47a71be9ec7"></a>

## Adrenaline Converter

**Question:** If your Rival controls exactly 2 more Gigs than you when you play Adrenaline Converter on a Unit you played earlier this turn, you then steal a Gig with another friendly Unit, and your Rival only controls 1 more Gig than you now. Can you now declare an attack with your Unit equipped with Adrenaline Converter?

**Answer:** No.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Adrenaline Converter](https://cyberpunktcg.com/cards/adrenaline-converter) — `fc82d674-d5c0-42f8-9fd9-a47a71be9ec7`

**Unit tests:**

- [packages/engine/src/cards/gear/adrenaline-converter.test.ts](../packages/engine/src/cards/gear/adrenaline-converter.test.ts) — continuously loses Adrenaline when another friendly Unit closes the Gig gap

<a id="faq-21a17dbf-59fe-41b0-a076-015b380c8f44"></a>

## Adrenaline Converter / Arasaka Emergency Radioport / Deadman Transmitter / Dying Night: V's Pistol / Mantis Blades / Zetatech Berserk

**Question:** If a Unit or Legend is equipped with a Gear, does that Unit or Legend gain the Gear's tags?

**Answer:** No.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Adrenaline Converter](https://cyberpunktcg.com/cards/adrenaline-converter) — `21a17dbf-59fe-41b0-a076-015b380c8f44`
- [Arasaka Emergency Radioport](https://cyberpunktcg.com/cards/arasaka-emergency-radioport) — `7ea458e4-bb1c-4d06-b02c-0caf6bccbfdc`
- [Deadman Transmitter](https://cyberpunktcg.com/cards/deadman-transmitter) — `fa2a899b-1345-4714-b803-4bc5c2f04f1d`
- [Dying Night: V's Pistol](https://cyberpunktcg.com/cards/dying-night-v-s-pistol) — `043520f5-44f4-48a7-9d4a-bdc820a6ddf5`
- [Mantis Blades](https://cyberpunktcg.com/cards/mantis-blades) — `dd7abf4b-52b3-4401-bfc3-ef07ce5974f6`
- [Zetatech Berserk](https://cyberpunktcg.com/cards/zetatech-berserk) — `df287cf5-d06b-4958-8501-2ee0fb2c68cf`

**Unit tests:**

- [packages/engine/tests/comprehensive-rules/retail-card-faq.test.ts](../packages/engine/tests/comprehensive-rules/retail-card-faq.test.ts) — adrenaline-converter keeps its tags separate from both hosts (Adrenaline Converter)
- [packages/engine/tests/comprehensive-rules/retail-card-faq.test.ts](../packages/engine/tests/comprehensive-rules/retail-card-faq.test.ts) — arasaka-emergency-radioport keeps its tags separate from both hosts (Arasaka Emergency Radioport)
- [packages/engine/tests/comprehensive-rules/retail-card-faq.test.ts](../packages/engine/tests/comprehensive-rules/retail-card-faq.test.ts) — deadman-transmitter keeps its tags separate from both hosts (Deadman Transmitter)
- [packages/engine/tests/comprehensive-rules/retail-card-faq.test.ts](../packages/engine/tests/comprehensive-rules/retail-card-faq.test.ts) — dying-night-v-s-pistol keeps its tags separate from both hosts (Dying Night: V's Pistol)
- [packages/engine/tests/comprehensive-rules/retail-card-faq.test.ts](../packages/engine/tests/comprehensive-rules/retail-card-faq.test.ts) — mantis-blades keeps its tags separate from both hosts (Mantis Blades)
- [packages/engine/tests/comprehensive-rules/retail-card-faq.test.ts](../packages/engine/tests/comprehensive-rules/retail-card-faq.test.ts) — zetatech-berserk keeps its tags separate from both hosts (Zetatech Berserk)

<a id="faq-e81b51a1-5dd8-4a2b-9bb8-28b93b227bee"></a>

## Afterparty at Lizzie's

**Question:** When resolving this Program's effect, if you choose 0 when adjusting a Gig and control 2 or more Gigs with different values, will you draw 1?

**Answer:** Yes.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Afterparty at Lizzie's](https://cyberpunktcg.com/cards/afterparty-at-lizzie-s) — `e81b51a1-5dd8-4a2b-9bb8-28b93b227bee`

**Unit tests:**

- [packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts](../packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts) — afterparty-at-lizzie-s FAQ 1

<a id="faq-76dce69b-77b1-4461-aec1-d2cc7a71526f"></a>

## Afterparty at Lizzie's

**Question:** Can you play this Program if there are no Gigs to adjust?

**Answer:** Yes.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Afterparty at Lizzie's](https://cyberpunktcg.com/cards/afterparty-at-lizzie-s) — `76dce69b-77b1-4461-aec1-d2cc7a71526f`

**Unit tests:**

- [packages/engine/tests/comprehensive-rules/retail-card-faq.test.ts](../packages/engine/tests/comprehensive-rules/retail-card-faq.test.ts) — afterparty-at-lizzie-s resolves on an empty board without a target

<a id="faq-6f7d6a80-3536-4417-bbb8-c27485f07557"></a>

## All is Lost

**Question:** When resolving the Program's effect, after you Trash 3, do you have to add a Unit from among the trashed cards if a valid target exists?

**Answer:** Yes.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [All is Lost](https://cyberpunktcg.com/cards/all-is-lost) — `6f7d6a80-3536-4417-bbb8-c27485f07557`

**Unit tests:**

- [packages/engine/src/cards/programs/all-is-lost.test.ts](../packages/engine/src/cards/programs/all-is-lost.test.ts) — pays 1, trashes exactly the top 3, and offers only their Units to its controller

<a id="faq-086fb943-7bfb-4fee-8645-01f3cf132232"></a>

## All is Lost

**Question:** When resolving the Program's effect, after you Trash 3, if you trash no Units, can you still add a Unit from the trash area to your hand?

**Answer:** No.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [All is Lost](https://cyberpunktcg.com/cards/all-is-lost) — `086fb943-7bfb-4fee-8645-01f3cf132232`

**Unit tests:**

- [packages/engine/src/cards/programs/all-is-lost.test.ts](../packages/engine/src/cards/programs/all-is-lost.test.ts) — trashes 3 non-Units and continues without offering an impossible Unit choice

<a id="faq-8227301d-f845-4e94-b4ff-556fd7c9e5d0"></a>

## All is Lost

**Question:** When resolving this Program's effect, if you have only two cards in your deck, do you still have to Trash 3?

**Answer:** Yes.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [All is Lost](https://cyberpunktcg.com/cards/all-is-lost) — `8227301d-f845-4e94-b4ff-556fd7c9e5d0`

**Unit tests:**

- [packages/engine/src/cards/programs/all-is-lost.test.ts](../packages/engine/src/cards/programs/all-is-lost.test.ts) — trashes as many as possible from a two-card deck and can recover its Unit

<a id="faq-9c300537-ed1f-4196-a9c7-076dc5fd4603"></a>

## Alt Cunningham: Mother of Daemons

**Question:** Will both effects of Alt Cunningham be able to trigger on both players' turns?

**Answer:** Yes.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Alt Cunningham: Mother of Daemons](https://cyberpunktcg.com/cards/alt-cunningham-mother-of-daemons) — `9c300537-ed1f-4196-a9c7-076dc5fd4603`

**Unit tests:**

- [packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts](../packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts) — alt-cunningham-mother-of-daemons FAQ 1

<a id="faq-f6e95797-6d5e-4a78-b1ab-dbc01b1821f4"></a>

## Alt Cunningham: Soulkiller Architect

**Question:** After you resolve the first [Spend Icon:] effect of Alt Cunningham, if you play your next Program from the trash, does it count as your next Program for this effect?

**Answer:** Yes.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Alt Cunningham: Soulkiller Architect](https://cyberpunktcg.com/cards/alt-cunningham-soulkiller-architect) — `f6e95797-6d5e-4a78-b1ab-dbc01b1821f4`

**Unit tests:**

- [packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts](../packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts) — alt-cunningham-soulkiller-architect FAQ 1

<a id="faq-c2b026c3-6e44-4b3e-97db-abef28faa220"></a>

## Alt Cunningham: Soulkiller Architect

**Question:** After you resolve the first [Spend Icon:] effect of Alt Cunningham, you then ready Alt Cunningham and resolve the first [Spend Icon:] for a second time before you play your next Program this turn. Will both of the activated [Spend Icon:] effects reduce the amount of €$ played together to a minimum of 1 €$?

**Answer:** Yes.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Alt Cunningham: Soulkiller Architect](https://cyberpunktcg.com/cards/alt-cunningham-soulkiller-architect) — `c2b026c3-6e44-4b3e-97db-abef28faa220`

**Unit tests:**

- [packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts](../packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts) — alt-cunningham-soulkiller-architect FAQ 2

<a id="faq-dd4138dc-c8ee-4d08-899a-d3f69fb00fc7"></a>

## Alt Cunningham: Soulkiller Architect

**Question:** After you resolve the first [Spend] icon effect of Alt Cunningham, you will reduce the next Program you play this turn by -2 €$ to a minimum of 1€$. Before you play your next Program this turn, you now have 3 friendly Min Gigs when you play it. Will your Program now play for -3 €$ to a minimum of 1€$?

**Answer:** No.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Alt Cunningham: Soulkiller Architect](https://cyberpunktcg.com/cards/alt-cunningham-soulkiller-architect) — `dd4138dc-c8ee-4d08-899a-d3f69fb00fc7`

**Unit tests:**

- [packages/engine/src/cards/legends/alt-cunningham-soulkiller-architect.test.ts](../packages/engine/src/cards/legends/alt-cunningham-soulkiller-architect.test.ts) — captures the friendly min-Gig count for the next Program only

<a id="faq-f7e7ce23-ddae-4f92-a770-e2e7a0fe368e"></a>

## Appetite for Destruction

**Question:** When resolving this Program's effect, do you need to choose a friendly Unit currently in the field area?

**Answer:** Yes.

**Status:** Unresolved source conflict; current-behavior tests only.

**Conflict:** The FAQ requires choosing one Unit when played. Current retail text applies to the next friendly Unit that wins a fight by 3+ power, without choosing one on play.

Sources: [card](https://cyberpunktcg.com/cards/appetite-for-destruction); [rules](https://cyberpunktcg.com/comprehensive-rules).

**Official sources:**

- [Appetite for Destruction](https://cyberpunktcg.com/cards/appetite-for-destruction) — `f7e7ce23-ddae-4f92-a770-e2e7a0fe368e`

**Unit tests:**

- [packages/engine/src/cards/programs/appetite-for-destruction.test.ts](../packages/engine/src/cards/programs/appetite-for-destruction.test.ts) — lets the next friendly Unit that wins by 3 power steal a chosen Gig

<a id="faq-dd350a6e-8ee0-4c1f-9418-2d22a5160c40"></a>

## Appetite for Destruction

**Question:** If a Unit steals a Gig with the Appetite for Destruction effect, is that Unit the one stealing the Gig?

**Answer:** Yes.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Appetite for Destruction](https://cyberpunktcg.com/cards/appetite-for-destruction) — `dd350a6e-8ee0-4c1f-9418-2d22a5160c40`

**Unit tests:**

- [packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts](../packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts) — appetite-for-destruction FAQ 2

<a id="faq-82802953-08ff-450a-8630-517546b3091a"></a>

## Appetite for Destruction

**Question:** If your friendly Unit wins a fight by 3+ power against a Unit, but that opposing Unit cannot be defeated in a fight. Will your friendly Unit still be able to steal a Gig from the effect of Appetite For Destruction?

**Answer:** Yes.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Appetite for Destruction](https://cyberpunktcg.com/cards/appetite-for-destruction) — `82802953-08ff-450a-8630-517546b3091a`

**Unit tests:**

- [packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts](../packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts) — appetite-for-destruction FAQ 3

<a id="faq-d3587386-2389-4745-b6e9-8953bc790bfe"></a>

## Arasaka Emergency Radioport

**Question:** A Unit's [Attack] trigger goes into pending at the same time as this Gear's "When this Unit or Legend is spent" effect. If you activate the pending Arasaka Emergency Radioport effect first, can you fully resolve it to call a Legend before resolving the pending [Attack] trigger?

**Answer:** Yes.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Arasaka Emergency Radioport](https://cyberpunktcg.com/cards/arasaka-emergency-radioport) — `d3587386-2389-4745-b6e9-8953bc790bfe`

**Unit tests:**

- [packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts](../packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts) — arasaka-emergency-radioport FAQ 1

<a id="faq-1dc1d892-bdbf-46a6-a217-ab452b6c0c63"></a>

## Augmented Negotiators

**Question:** Can you activate [Blocker] on this Unit if your Rival has no cards in their hand?

**Answer:** Yes.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Augmented Negotiators](https://cyberpunktcg.com/cards/augmented-negotiators) — `1dc1d892-bdbf-46a6-a217-ab452b6c0c63`

**Unit tests:**

- [packages/engine/src/cards/units/augmented-negotiators.test.ts](../packages/engine/src/cards/units/augmented-negotiators.test.ts) — resolves without a discard choice when the attacking Rival has no cards in hand

<a id="faq-b3bcae3f-acb3-4891-a985-4d69fea65fc7"></a>

## Bonnie and Clyde

**Question:** If a Rival controls at least 2 more Gigs than you, can you still choose to defeat only one Unit when resolving this Program's effect?

**Answer:** Yes.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Bonnie and Clyde](https://cyberpunktcg.com/cards/bonnie-and-clyde) — `b3bcae3f-acb3-4891-a985-4d69fea65fc7`

**Unit tests:**

- [packages/engine/src/cards/programs/bonnie-and-clyde.test.ts](../packages/engine/src/cards/programs/bonnie-and-clyde.test.ts) — only defeats 1 of the valid targets even when the condition is met (player's choice)

<a id="faq-e4f428d9-4dfe-4d12-a42a-5755ae5afc79"></a>

## Bonnie and Clyde

**Question:** Can you play this Program even if there are no rival Units?

**Answer:** Yes.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Bonnie and Clyde](https://cyberpunktcg.com/cards/bonnie-and-clyde) — `e4f428d9-4dfe-4d12-a42a-5755ae5afc79`

**Unit tests:**

- [packages/engine/tests/comprehensive-rules/retail-card-faq.test.ts](../packages/engine/tests/comprehensive-rules/retail-card-faq.test.ts) — bonnie-and-clyde resolves on an empty board without a target

<a id="faq-63c9a5f8-27f2-485d-a779-79587ac49d91"></a>

## Bootleg Black Sapphire Show

**Question:** When resolving this Program's effect, do you reveal the card being sold from the top of the deck?

**Answer:** No.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Bootleg Black Sapphire Show](https://cyberpunktcg.com/cards/bootleg-black-sapphire-show) — `63c9a5f8-27f2-485d-a779-79587ac49d91`

**Unit tests:**

- [packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts](../packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts) — bootleg-black-sapphire-show FAQ 1

<a id="faq-71cfd404-4021-41e1-bebe-a468e11f0a3d"></a>

## Bootleg Black Sapphire Show

**Question:** When resolving this Program's effect, can you look at the card being sold to confirm it has the sell tag?

**Answer:** No.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Bootleg Black Sapphire Show](https://cyberpunktcg.com/cards/bootleg-black-sapphire-show) — `71cfd404-4021-41e1-bebe-a468e11f0a3d`

**Unit tests:**

- [packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts](../packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts) — bootleg-black-sapphire-show FAQ 1
- [packages/engine/tests/comprehensive-rules/cr-golden-sell.test.ts](../packages/engine/tests/comprehensive-rules/cr-golden-sell.test.ts) — sells a deck card without a Sell Tag, in order, preserving Sell for Turn

<a id="faq-68737f4d-0d40-42b9-b490-30d02b06544f"></a>

## Bootleg Black Sapphire Show

**Question:** If you have already taken the "Sell for Turn" game action this turn, can you still sell a card when resolving this Program's effect?

**Answer:** Yes.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Bootleg Black Sapphire Show](https://cyberpunktcg.com/cards/bootleg-black-sapphire-show) — `68737f4d-0d40-42b9-b490-30d02b06544f`

**Unit tests:**

- [packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts](../packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts) — bootleg-black-sapphire-show FAQ 3

<a id="faq-303bd280-4d2b-40a6-9fa3-662ab125767f"></a>

## Bootleg Black Sapphire Show

**Question:** After resolving this Program's effect, can you still use your "Sell for Turn" game action on the same turn?

**Answer:** Yes.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Bootleg Black Sapphire Show](https://cyberpunktcg.com/cards/bootleg-black-sapphire-show) — `303bd280-4d2b-40a6-9fa3-662ab125767f`

**Unit tests:**

- [packages/engine/src/cards/programs/bootleg-black-sapphire-show.test.ts](../packages/engine/src/cards/programs/bootleg-black-sapphire-show.test.ts) — allows exactly one Sell for Turn after selling from the deck

<a id="faq-31c66530-6c62-4ba8-a521-e34ec9be6b01"></a>

## Caliber: Totentanz's Top Dog

**Question:** When resolving the [Play] effect of Caliber, do you have to defeat a rival Unit with cost 2 or less if there is a valid target?

**Answer:** Yes.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Caliber: Totentanz's Top Dog](https://cyberpunktcg.com/cards/caliber-totentanz-s-top-dog) — `31c66530-6c62-4ba8-a521-e34ec9be6b01`

**Unit tests:**

- [packages/engine/src/cards/units/caliber-totentanz-s-top-dog.test.ts](../packages/engine/src/cards/units/caliber-totentanz-s-top-dog.test.ts) — on play defeats a rival unit with cost two or less
- [packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts](../packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts) — caliber-totentanz-s-top-dog FAQ 1

<a id="faq-03bc1552-a6ba-410b-8c26-4fbc895a57d5"></a>

## Caliber: Totentanz's Top Dog

**Question:** When resolving the [Defeated] effect, if the Rival discards 1 more and that card's cost equals the value of a friendly Gig, will that Rival have to discard 1 more?

**Answer:** No.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Caliber: Totentanz's Top Dog](https://cyberpunktcg.com/cards/caliber-totentanz-s-top-dog) — `03bc1552-a6ba-410b-8c26-4fbc895a57d5`

**Unit tests:**

- [packages/engine/src/cards/units/caliber-totentanz-s-top-dog.test.ts](../packages/engine/src/cards/units/caliber-totentanz-s-top-dog.test.ts) — logs the additional discard when the discarded card cost matches a friendly Gig

<a id="faq-31ed50ec-6a68-4eff-9f47-fc232e4e90e6"></a>

## Carnage at the Colosseum

**Question:** When you play this Program the effect only reduces the €$ required to play the card; it does not change its cost value.

**Answer:** Yes.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Carnage at the Colosseum](https://cyberpunktcg.com/cards/carnage-at-the-colosseum) — `31ed50ec-6a68-4eff-9f47-fc232e4e90e6`

**Unit tests:**

- [packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts](../packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts) — carnage-at-the-colosseum FAQ 1

<a id="faq-42c38a1d-103c-4c9a-adf0-e199853a16e9"></a>

## Chrome Fang

**Question:** Last turn, your rival resolved the [Play] effect of a Chrome Fang. Then, on your turn, you play a friendly Unit with [Adrenaline] and successfully attack the rival's Gig area. Can you steal a rival Gig with a value higher than that Unit's power?

**Answer:** No.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Chrome Fang](https://cyberpunktcg.com/cards/chrome-fang) — `42c38a1d-103c-4c9a-adf0-e199853a16e9`

**Unit tests:**

- [packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts](../packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts) — chrome-fang FAQ 1

<a id="faq-eb37dc38-f33d-49c8-aade-383f879945c8"></a>

## Chrome Fang

**Question:** If you resolve the effect of a Chrome Fang's [Play] effect and it is then defeated on the same turn, will rival Units now be able to steal friendly Gigs with value higher than their power on the following rival's turn?

**Answer:** No.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Chrome Fang](https://cyberpunktcg.com/cards/chrome-fang) — `eb37dc38-f33d-49c8-aade-383f879945c8`

**Unit tests:**

- [packages/engine/src/cards/units/chrome-fang.test.ts](../packages/engine/src/cards/units/chrome-fang.test.ts) — keeps its until-next-turn steal restriction after leaving the field

<a id="faq-28a0d1ab-e3a1-4dd4-a952-b0ad4403f831"></a>

## Chrome Fang

**Question:** After resolving the [Play] effect, will rival Units be able to steal a friendly Gig with a value matching their power?

**Answer:** Yes.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Chrome Fang](https://cyberpunktcg.com/cards/chrome-fang) — `28a0d1ab-e3a1-4dd4-a952-b0ad4403f831`

**Unit tests:**

- [packages/engine/src/cards/units/chrome-fang.test.ts](../packages/engine/src/cards/units/chrome-fang.test.ts) — still allows stealing a Gig whose value equals the attacker's power

<a id="faq-18a0c359-400b-43de-9055-c7fc79baf415"></a>

## Chrome Fang

**Question:** After you resolve Chrome Fang's [Play] effect, can your rival Units still declare an attack on your friendly Gig area, even if all friendly Gigs have a value higher than their power?

**Answer:** Yes.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Chrome Fang](https://cyberpunktcg.com/cards/chrome-fang) — `18a0c359-400b-43de-9055-c7fc79baf415`

**Unit tests:**

- [packages/engine/src/cards/units/chrome-fang.test.ts](../packages/engine/src/cards/units/chrome-fang.test.ts) — stops a rival Unit from stealing a Gig valued higher than its power

<a id="faq-fa5d28f5-57df-451f-8246-cd8949f324ad"></a>

## Chrome Fang

**Question:** If a rival Unit has an effect "When this Unit steals a Gig, steal an additional Gig," can it steal a friendly Gig with a higher value than its power if you resolved the [Play] effect on Chrome Fang the previous turn?

**Answer:** No.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Chrome Fang](https://cyberpunktcg.com/cards/chrome-fang) — `fa5d28f5-57df-451f-8246-cd8949f324ad`

**Unit tests:**

- [packages/engine/src/cards/units/chrome-fang.test.ts](../packages/engine/src/cards/units/chrome-fang.test.ts) — also filters a rival Unit's card-driven Gig steal

<a id="faq-9caf46ed-3bf8-4dd7-9110-7d9e147e821e"></a>

## Chrome Reverie

**Question:** If a rival Unit under the effect of Chrome Reverie is given the effect "Declare an attack on spent Units", will that rival Unit now be able to declare an attack on spent Units?

**Answer:** No.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Chrome Reverie](https://cyberpunktcg.com/cards/chrome-reverie) — `9caf46ed-3bf8-4dd7-9110-7d9e147e821e`

**Unit tests:**

- [packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts](../packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts) — chrome-reverie FAQ 1

<a id="faq-5139f71f-b1f8-4819-8a83-51880067dbea"></a>

## Chrome Reverie

**Question:** What is a min Gig?

**Answer:** A Gig that is showing its minimum value or a value of 1.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Chrome Reverie](https://cyberpunktcg.com/cards/chrome-reverie) — `5139f71f-b1f8-4819-8a83-51880067dbea`

**Unit tests:**

- [packages/engine/src/cards/programs/chrome-reverie.test.ts](../packages/engine/src/cards/programs/chrome-reverie.test.ts) — may Call a Legend for free when it controls a min Gig
- [packages/engine/src/cards/programs/chrome-reverie.test.ts](../packages/engine/src/cards/programs/chrome-reverie.test.ts) — does not Call for a non-min friendly Gig or a min rival Gig

<a id="faq-1dc8b307-ebd1-43e8-9d14-d11a7893c1d1"></a>

## Chrome Reverie

**Question:** If you do not Call a Legend for free when resolving the Program's effect. If you use the Call a Legend game action later this turn, can you do it for free?

**Answer:** No.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Chrome Reverie](https://cyberpunktcg.com/cards/chrome-reverie) — `1dc8b307-ebd1-43e8-9d14-d11a7893c1d1`

**Unit tests:**

- [packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts](../packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts) — chrome-reverie FAQ 3

<a id="faq-4496adf7-0641-4c06-a1f7-6eb120c075bf"></a>

## Corporate Surveillance

**Question:** Can you play this Program without a rival Unit in the field area?

**Answer:** Yes.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Corporate Surveillance](https://cyberpunktcg.com/cards/corporate-surveillance) — `4496adf7-0641-4c06-a1f7-6eb120c075bf`

**Unit tests:**

- [packages/engine/src/cards/programs/corporate-surveillance.test.ts](../packages/engine/src/cards/programs/corporate-surveillance.test.ts) — resolves and moves to trash when no ready rival Unit costs 4 or less

<a id="faq-00513475-b873-4eec-b582-c8bb969fe1e5"></a>

## Corporate Surveillance

**Question:** When resolving this Program's effect can you choose a Unit that was already in the spent position before the Program was activated?

**Answer:** Yes.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Corporate Surveillance](https://cyberpunktcg.com/cards/corporate-surveillance) — `00513475-b873-4eec-b582-c8bb969fe1e5`

**Unit tests:**

- [packages/engine/src/cards/programs/corporate-surveillance.test.ts](../packages/engine/src/cards/programs/corporate-surveillance.test.ts) — targets an already-spent rival Unit: the spend no-ops and the program still resolves

<a id="faq-030e8902-1692-4ba3-86de-56b83c036897"></a>

## Corpo Security

**Question:** When you play this Unit with [Adrenaline], can it declare an attack this turn?

**Answer:** No.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Corpo Security](https://cyberpunktcg.com/cards/corpo-security) — `030e8902-1692-4ba3-86de-56b83c036897`

**Unit tests:**

- [packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts](../packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts) — corpo-security FAQ 1

<a id="faq-b59cc194-67ee-4b3e-9e4e-6858131f2903"></a>

## Cyberpsychosis

**Question:** Can you choose an equipped rival Unit or an equipped friendly Unit when resolving this effect?

**Answer:** Yes.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Cyberpsychosis](https://cyberpunktcg.com/cards/cyberpsychosis) — `b59cc194-67ee-4b3e-9e4e-6858131f2903`

**Unit tests:**

- [packages/engine/src/cards/programs/cyberpsychosis.test.ts](../packages/engine/src/cards/programs/cyberpsychosis.test.ts) — gives exactly +3 power per equipped Gear for this turn and does not defeat an idle Unit
- [packages/engine/src/cards/programs/cyberpsychosis.test.ts](../packages/engine/src/cards/programs/cyberpsychosis.test.ts) — can target a rival equipped attacker as a QUICK reaction and defeats it after it steals

<a id="faq-0f661d5c-bfc7-4c2a-8174-b4f98e7d8b61"></a>

## Cyberpsychosis

**Question:** You play this Program and choose an attacking rival Unit with the effect during the React step; that Unit then steals a Gig from that attack. Will it be defeated at the end of this turn?

**Answer:** Yes.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Cyberpsychosis](https://cyberpunktcg.com/cards/cyberpsychosis) — `0f661d5c-bfc7-4c2a-8174-b4f98e7d8b61`

**Unit tests:**

- [packages/engine/src/cards/programs/cyberpsychosis.test.ts](../packages/engine/src/cards/programs/cyberpsychosis.test.ts) — can target a rival equipped attacker as a QUICK reaction and defeats it after it steals

<a id="faq-0a4c62a0-f5aa-4b7e-9341-db86caf28c81"></a>

## Cyberpsychosis

**Question:** If a Unit with the effect of Cyberpsychosis attacks but does not manage to fight or steal. Will that Unit under Cyberpsychosis be defeated at the end of this turn?

**Answer:** No.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Cyberpsychosis](https://cyberpunktcg.com/cards/cyberpsychosis) — `0a4c62a0-f5aa-4b7e-9341-db86caf28c81`

**Unit tests:**

- [packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts](../packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts) — cyberpsychosis FAQ 3

<a id="faq-9c061c73-93ac-4b63-bdf4-b7768623dad1"></a>

## Cyberpsychosis

**Question:** If you've already stolen or fought with an equipped friendly Unit, then resolve Cyberpsychosis choosing that friendly Unit, and then end your turn. Will that friendly Unit be defeated by Cyberpsychosis at the end of the turn?

**Answer:** No.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Cyberpsychosis](https://cyberpunktcg.com/cards/cyberpsychosis) — `9c061c73-93ac-4b63-bdf4-b7768623dad1`

**Unit tests:**

- [packages/engine/tests/comprehensive-rules/retail-card-faq.test.ts](../packages/engine/tests/comprehensive-rules/retail-card-faq.test.ts) — Cyberpsychosis ignores an earlier fight
- [packages/engine/tests/comprehensive-rules/retail-card-faq.test.ts](../packages/engine/tests/comprehensive-rules/retail-card-faq.test.ts) — Cyberpsychosis ignores an earlier steal

<a id="faq-307b211e-ebe4-46db-9baa-e652918576fe"></a>

## Deadman Transmitter

**Question:** When a Unit equipped with two Deadman Transmitters would be defeated, will only one Deadman Transmitter be defeated instead of the Unit?

**Answer:** Yes.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Deadman Transmitter](https://cyberpunktcg.com/cards/deadman-transmitter) — `307b211e-ebe4-46db-9baa-e652918576fe`

**Unit tests:**

- [packages/engine/src/cards/gear/deadman-transmitter.test.ts](../packages/engine/src/cards/gear/deadman-transmitter.test.ts) — lets the affected player choose between multiple mandatory Transmitter replacements

<a id="faq-4b85693e-f6d3-4895-8606-e9917f6c706a"></a>

## Deadman Transmitter

**Question:** When the Deadman Transmitter is defeated instead of the equipped Unit in a fight, does the equipped Unit still lose the fight?

**Answer:** Yes.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Deadman Transmitter](https://cyberpunktcg.com/cards/deadman-transmitter) — `4b85693e-f6d3-4895-8606-e9917f6c706a`

**Unit tests:**

- [packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts](../packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts) — deadman-transmitter FAQ 2

<a id="faq-59552a2f-6661-4130-95cd-6f119a95f6b6"></a>

## Delamain Cab

**Question:** If this Unit steals a Gig and is then defeated before your turn ends, can you still ready 1 Eddie at the end of your turn?

**Answer:** No.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Delamain Cab](https://cyberpunktcg.com/cards/delamain-cab) — `59552a2f-6661-4130-95cd-6f119a95f6b6`

**Unit tests:**

- [packages/engine/src/cards/units/delamain-cab.test.ts](../packages/engine/src/cards/units/delamain-cab.test.ts) — does not trigger if it stole a Gig but left play before the end of turn

<a id="faq-cdc01e4e-6e36-43a8-a193-90564776528d"></a>

## Delamain: Rideshare AI

**Question:** When resolving the [Play] effect, do you have to draw 2?

**Answer:** Yes.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Delamain: Rideshare AI](https://cyberpunktcg.com/cards/delamain-rideshare-ai) — `cdc01e4e-6e36-43a8-a193-90564776528d`

**Unit tests:**

- [packages/engine/src/cards/units/delamain-rideshare-ai.test.ts](../packages/engine/src/cards/units/delamain-rideshare-ai.test.ts) — draws 2 on Play

<a id="faq-2ae2b855-aecf-4b12-9858-234649764cf1"></a>

## Detonate

**Question:** When resolving Detonate, can you choose a Gear equipped to a face-up Legend in the legends area or field area?

**Answer:** Yes.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Detonate](https://cyberpunktcg.com/cards/detonate) — `2ae2b855-aecf-4b12-9858-234649764cf1`

**Unit tests:**

- [packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts](../packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts) — detonate FAQ 1

<a id="faq-c459acd1-042d-47ae-9278-3cdd05d98283"></a>

## Detonate

**Question:** Can you play Detonate if there are no rival Gears in the field or the legends area to defeat?

**Answer:** Yes.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Detonate](https://cyberpunktcg.com/cards/detonate) — `c459acd1-042d-47ae-9278-3cdd05d98283`

**Unit tests:**

- [packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts](../packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts) — detonate FAQ 2

<a id="faq-47feaf18-6dff-4cf7-b24f-ba01d2a92514"></a>

## Dexter DeShawn: Off the Grid

**Question:** When you are resolving the [Call] effect of Dexter Deshawn, can you choose "Give a friendly Unit +2 power this turn" even if there are no friendly Units?

**Answer:** Yes.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Dexter DeShawn: Off the Grid](https://cyberpunktcg.com/cards/dexter-deshawn-off-the-grid) — `47feaf18-6dff-4cf7-b24f-ba01d2a92514`

**Unit tests:**

- [packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts](../packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts) — dexter-deshawn-off-the-grid FAQ 1

<a id="faq-f868fe18-6a35-457a-9ed5-004b48956db9"></a>

## Dexter DeShawn: Off the Grid

**Question:** During the React step, you chose Draw 1 when resolving Dexter Deshawn's [Call]. If that card has the [Quick] Keyword, can you play it during the same React step?

**Answer:** Yes.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Dexter DeShawn: Off the Grid](https://cyberpunktcg.com/cards/dexter-deshawn-off-the-grid) — `f868fe18-6a35-457a-9ed5-004b48956db9`

**Unit tests:**

- [packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts](../packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts) — dexter-deshawn-off-the-grid FAQ 2

<a id="faq-2a8619f2-2d2b-4b22-a190-623617b0b515"></a>

## Dexter DeShawn: Off the Grid

**Question:** When resolving the [Spend Icon:] effect, can you increase a friendly or rival Gig by up to 2?

**Answer:** Yes.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Dexter DeShawn: Off the Grid](https://cyberpunktcg.com/cards/dexter-deshawn-off-the-grid) — `2a8619f2-2d2b-4b22-a190-623617b0b515`

**Unit tests:**

- [packages/engine/src/cards/legends/dexter-deshawn-off-the-grid.test.ts](../packages/engine/src/cards/legends/dexter-deshawn-off-the-grid.test.ts) — spends to increase any player's Gig by up to 2

<a id="faq-ac95df60-d8dd-44bc-b04f-1246a08a8540"></a>

## Dexter DeShawn: One Last Chance

**Question:** When resolving the [Play] or [Attack] effect, if you choose 0 when adjusting a Gig, does that still count as adjusting the Gig?

**Answer:** No.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Dexter DeShawn: One Last Chance](https://cyberpunktcg.com/cards/dexter-deshawn-one-last-chance) — `ac95df60-d8dd-44bc-b04f-1246a08a8540`

**Unit tests:**

- [packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts](../packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts) — dexter-deshawn-one-last-chance FAQ 1

<a id="faq-fc26a153-0d04-43ec-8f94-beaa97ce3a93"></a>

## (Don't Fear) The Reaper

**Question:** Can you play this Program if all rival Units are spent?

**Answer:** Yes.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [(Don't Fear) The Reaper](https://cyberpunktcg.com/cards/don-t-fear-the-reaper) — `fc26a153-0d04-43ec-8f94-beaa97ce3a93`

**Unit tests:**

- [packages/engine/src/cards/programs/don-t-fear-the-reaper.test.ts](../packages/engine/src/cards/programs/don-t-fear-the-reaper.test.ts) — does not emit a spend event for a rival Unit that is already spent

<a id="faq-1715a8ca-857b-4dcc-9c1c-4782ccd13c04"></a>

## (Don't Fear) The Reaper

**Question:** When resolving this Program's effect, can you defeat a Unit already in the spent position before the Program was played?

**Answer:** Yes.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [(Don't Fear) The Reaper](https://cyberpunktcg.com/cards/don-t-fear-the-reaper) — `1715a8ca-857b-4dcc-9c1c-4782ccd13c04`

**Unit tests:**

- [packages/engine/src/cards/programs/don-t-fear-the-reaper.test.ts](../packages/engine/src/cards/programs/don-t-fear-the-reaper.test.ts) — can defeat a friendly spent Unit after spending rivals

<a id="faq-94144c1c-7f0c-4bb0-898f-a9edaa1d0cd9"></a>

## Dum Dum: Maelstrom Triggerman

**Question:** When resolving the [Quick] 1 €$ [Spend Icon:] effect of Dum Dum, can you choose a friendly Unit that has no Gear equipped?

**Answer:** Yes.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Dum Dum: Maelstrom Triggerman](https://cyberpunktcg.com/cards/dum-dum-maelstrom-triggerman) — `94144c1c-7f0c-4bb0-898f-a9edaa1d0cd9`

**Unit tests:**

- [packages/engine/src/cards/legends/dum-dum-maelstrom-triggerman.test.ts](../packages/engine/src/cards/legends/dum-dum-maelstrom-triggerman.test.ts) — pays and spends for +0 when the chosen friendly Unit has no equipped Gear

<a id="faq-bfb1adc4-7e30-4d4c-8219-c62ee23df515"></a>

## Dum Dum: Maelstrom Triggerman

**Question:** Once you have resolved the [Quick] 1 €$, [Spend] effect of Dum Dum on a friendly Unit equipped with one Gear. If that Gear is defeated during this turn, will the friendly Unit lose the +1 power?

**Answer:** No.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Dum Dum: Maelstrom Triggerman](https://cyberpunktcg.com/cards/dum-dum-maelstrom-triggerman) — `bfb1adc4-7e30-4d4c-8219-c62ee23df515`

**Unit tests:**

- [packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts](../packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts) — dum-dum-maelstrom-triggerman FAQ 2

<a id="faq-881c635b-268e-4855-8617-a84587951a8f"></a>

## Dying Night: V's Pistol

**Question:** Your [Attack] effect on a V equipped with Dying Night resolves, and then that V is defeated. You end your turn. Will you still get to ready 2 Eddies?

**Answer:** Yes.

**Status:** Unresolved source conflict; current-behavior tests only.

**Conflict:** The FAQ keeps an end-of-turn Eddie ready effect after the host leaves. Current retail text is a separate end-of-turn ability, which needs the Gear and host in play to trigger.

Sources: [card](https://cyberpunktcg.com/cards/dying-night-v-s-pistol); [rules](https://cyberpunktcg.com/comprehensive-rules).

**Official sources:**

- [Dying Night: V's Pistol](https://cyberpunktcg.com/cards/dying-night-v-s-pistol) — `881c635b-268e-4855-8617-a84587951a8f`

**Unit tests:**

- [packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts](../packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts) — Dying Night current end-turn text needs its host in play (source conflict)

<a id="faq-2984e648-802f-48da-9ecd-0e0c0434f9e3"></a>

## El Sombrerón: La Venganza Lenta

**Question:** When you resolve El Sombrerón's [Attack] effect, can you choose any max Gig if there are multiple?

**Answer:** Yes.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [El Sombrerón: La Venganza Lenta](https://cyberpunktcg.com/cards/el-sombrero-n-la-venganza-lenta) — `2984e648-802f-48da-9ecd-0e0c0434f9e3`

**Unit tests:**

- [packages/engine/src/cards/units/el-sombreron-la-venganza-lenta.test.ts](../packages/engine/src/cards/units/el-sombreron-la-venganza-lenta.test.ts) — asks which friendly max Gig to use when multiple are available

<a id="faq-71386fef-475e-4a5f-9a81-084f6a32f02b"></a>

## El Sombrerón: La Venganza Lenta

**Question:** After you resolve El Sombrerón's [Attack] effect, if the chosen max Gig's value changes, will the power gained from the resolved [Attack] effect also change?

**Answer:** No.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [El Sombrerón: La Venganza Lenta](https://cyberpunktcg.com/cards/el-sombrero-n-la-venganza-lenta) — `71386fef-475e-4a5f-9a81-084f6a32f02b`

**Unit tests:**

- [packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts](../packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts) — el-sombrero-n-la-venganza-lenta FAQ 2

<a id="faq-a51b1f00-a914-4586-8baf-9926b76fcbec"></a>

## El Sombrerón: La Venganza Lenta

**Question:** When resolving the [Attack] effect, can you choose not to pay 2 €$ even if you can?

**Answer:** Yes.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [El Sombrerón: La Venganza Lenta](https://cyberpunktcg.com/cards/el-sombrero-n-la-venganza-lenta) — `a51b1f00-a914-4586-8baf-9926b76fcbec`

**Unit tests:**

- [packages/engine/src/cards/units/el-sombreron-la-venganza-lenta.test.ts](../packages/engine/src/cards/units/el-sombreron-la-venganza-lenta.test.ts) — may decline the payable Attack trigger without paying or gaining power

<a id="faq-6f60b8fc-5126-488c-9aeb-5ee39226a5f0"></a>

## Evelyn Parker: Beautiful Enigma

**Question:** If a Unit with Evelyn Parker's [Spend Icon:] effect makes an attack and is put into the ready position in the same turn, does it have to make another attack if it can?

**Answer:** Yes.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Evelyn Parker: Beautiful Enigma](https://cyberpunktcg.com/cards/evelyn-parker-beautiful-enigma) — `6f60b8fc-5126-488c-9aeb-5ee39226a5f0`

**Unit tests:**

- [packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts](../packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts) — evelyn-parker-beautiful-enigma FAQ 1

<a id="faq-99f345a2-35ad-4d4e-8f7b-c6da08c50b4a"></a>

## Evelyn Parker: Beautiful Enigma

**Question:** If you have a Unit affected by Evelyn Parker's [Spend Icon:] effect, do you have to attack with that Unit at the start of the Main Phase?

**Answer:** No. - You may do other actions before declaring an attack with the Unit; you will not be able to end your turn if it is still possible to declare an attack with the Unit.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Evelyn Parker: Beautiful Enigma](https://cyberpunktcg.com/cards/evelyn-parker-beautiful-enigma) — `99f345a2-35ad-4d4e-8f7b-c6da08c50b4a`

**Unit tests:**

- [packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts](../packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts) — evelyn-parker-beautiful-enigma FAQ 2

<a id="faq-21199b77-ad4d-42ac-834c-416bf3d458b5"></a>

## Evelyn Parker: Scheming Siren

**Question:** When resolving the [Attack] effect, do you have to draw 1?

**Answer:** Yes.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Evelyn Parker: Scheming Siren](https://cyberpunktcg.com/cards/evelyn-parker-scheming-siren) — `21199b77-ad4d-42ac-834c-416bf3d458b5`

**Unit tests:**

- [packages/engine/src/cards/units/evelyn-parker-scheming-siren.test.ts](../packages/engine/src/cards/units/evelyn-parker-scheming-siren.test.ts) — ATTACK draws 1, then discards 1 when friendly Street Cred is greater

<a id="faq-e83fc5f6-3649-4162-9415-f1ff3fde56ed"></a>

## Field Operator

**Question:** If your ☆ (Street Cred) is 0, is that considered an even number?

**Answer:** No.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Field Operator](https://cyberpunktcg.com/cards/field-operator) — `e83fc5f6-3649-4162-9415-f1ff3fde56ed`

**Unit tests:**

- [packages/engine/src/cards/units/field-operator.test.ts](../packages/engine/src/cards/units/field-operator.test.ts) — does not treat Null Street Cred as even when the controller has no Gigs

<a id="faq-2c3ac370-03ca-4a5c-9cf3-a61e9789b515"></a>

## Floor It

**Question:** Can you play this with no rival Units in play?

**Answer:** Yes

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Floor It](https://cyberpunktcg.com/cards/floor-it) — `2c3ac370-03ca-4a5c-9cf3-a61e9789b515`

**Unit tests:**

- [packages/engine/src/cards/programs/floor-it.test.ts](../packages/engine/src/cards/programs/floor-it.test.ts) — still draws 1 when no rival Unit can be targeted (the Draw is independent of the debuff target)

<a id="faq-cf31b32f-6c76-4290-8d38-81516be33aba"></a>

## Floor It

**Question:** Can you choose a rival Unit with 0 power with this Program's effect?

**Answer:** Yes.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Floor It](https://cyberpunktcg.com/cards/floor-it) — `cf31b32f-6c76-4290-8d38-81516be33aba`

**Unit tests:**

- [packages/engine/tests/comprehensive-rules/retail-card-faq.test.ts](../packages/engine/tests/comprehensive-rules/retail-card-faq.test.ts) — Floor It can choose a zero-power rival Unit and still draws

<a id="faq-7cc65141-2888-4258-9e95-b77b60f43754"></a>

## Fool on the Hill

**Question:** When you reveal the top 2 cards of the deck, are they still considered part of the deck before you add them to your hand or trash them?

**Answer:** Yes.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Fool on the Hill](https://cyberpunktcg.com/cards/fool-on-the-hill) — `7cc65141-2888-4258-9e95-b77b60f43754`

**Unit tests:**

- [packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts](../packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts) — fool-on-the-hill FAQ 1

<a id="faq-db8d72b0-4892-45a9-82fb-9d7cf1df3791"></a>

## Gilded Matón

**Question:** When resolving the [Play] effect, can you still defeat a friendly Gear even if there is no rival Unit with cost 3 or less?

**Answer:** Yes.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Gilded Matón](https://cyberpunktcg.com/cards/gilded-mato-n) — `db8d72b0-4892-45a9-82fb-9d7cf1df3791`

**Unit tests:**

- [packages/engine/src/cards/units/gilded-maton.test.ts](../packages/engine/src/cards/units/gilded-maton.test.ts) — defeats the friendly Gear and resolves when no rival Unit costs 3 or less

<a id="faq-978f0a21-058a-4676-8366-ce220a6f6aa4"></a>

## Gorilla Arms

**Question:** When you resolve Gorilla Arms' effect, does the Unit equipped with Gorilla Arms trigger and resolve its effect?

**Answer:** Yes.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Gorilla Arms](https://cyberpunktcg.com/cards/gorilla-arms) — `978f0a21-058a-4676-8366-ce220a6f6aa4`

**Unit tests:**

- [packages/engine/src/cards/gear/gorilla-arms.test.ts](../packages/engine/src/cards/gear/gorilla-arms.test.ts) — attributes a card-driven steal to the host Unit (Change A) and bounds the cascade

<a id="faq-cc4b6cc1-d357-448e-a021-7181a3b51b81"></a>

## Gorilla Arms

**Question:** The first time a Unit steals 2 Gigs by attacking with 10 or more power while equipped with Gorilla Arms. Will you get two triggers from the Gorilla Arms effect?

**Answer:** No.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Gorilla Arms](https://cyberpunktcg.com/cards/gorilla-arms) — `cc4b6cc1-d357-448e-a021-7181a3b51b81`

**Unit tests:**

- [packages/engine/tests/comprehensive-rules/retail-card-faq.test.ts](../packages/engine/tests/comprehensive-rules/retail-card-faq.test.ts) — Gorilla Arms triggers only once for a simultaneous two-Gig steal

<a id="faq-9ad7e1cf-9965-4ba0-8503-ac17c897ffbd"></a>

## Goro Takemura: Hands Unclean

**Question:** Can you activate [Blocker] on Goro Takemura during the React step in the legends area?

**Answer:** No.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Goro Takemura: Hands Unclean](https://cyberpunktcg.com/cards/goro-takemura-hands-unclean) — `9ad7e1cf-9965-4ba0-8503-ac17c897ffbd`

**Unit tests:**

- [packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts](../packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts) — goro-takemura-hands-unclean FAQ 1

<a id="faq-0c5b038a-705c-44ba-bff6-95403c35f032"></a>

## Goro Takemura: Losing His Way

**Question:** After you resolve Goro Takemura's [Attack] effect with none of your friendly Legends face-up, will Goro Takemura have +5 later during the same turn if all of your friendly Legends become face-up?

**Answer:** No.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Goro Takemura: Losing His Way](https://cyberpunktcg.com/cards/goro-takemura-losing-his-way) — `0c5b038a-705c-44ba-bff6-95403c35f032`

**Unit tests:**

- [packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts](../packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts) — goro-takemura-losing-his-way FAQ 1

<a id="faq-998c10e4-6f82-4a35-83de-b4178f7f0ce7"></a>

## Goro Takemura: Losing His Way

**Question:** During the same turn after the [Attack] effect on Goro Takemura resolves, if at any point a friendly Legend that is face-up is turned face-down, or is otherwise not face-up but remains friendly, will your Goro Takemura no longer have the +5 power?

**Answer:** No.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Goro Takemura: Losing His Way](https://cyberpunktcg.com/cards/goro-takemura-losing-his-way) — `998c10e4-6f82-4a35-83de-b4178f7f0ce7`

**Unit tests:**

- [packages/engine/tests/comprehensive-rules/retail-card-faq.test.ts](../packages/engine/tests/comprehensive-rules/retail-card-faq.test.ts) — Goro retains his resolved bonus when a Legend is turned face-down

<a id="faq-134dcec6-35cc-483b-b461-2962e7959998"></a>

## Goro Takemura: Losing His Way

**Question:** During the same turn, after the [Attack] effect on Goro Takemura resolves when there are no face-up friendly Legends, and later that turn all your friendly Legends are face-up, will Goro Takemura have +5 power?

**Answer:** No.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Goro Takemura: Losing His Way](https://cyberpunktcg.com/cards/goro-takemura-losing-his-way) — `134dcec6-35cc-483b-b461-2962e7959998`

**Unit tests:**

- [packages/engine/tests/comprehensive-rules/retail-card-faq.test.ts](../packages/engine/tests/comprehensive-rules/retail-card-faq.test.ts) — Goro's missed Attack bonus does not appear when the last Legend turns face up

<a id="faq-7afe8eca-66ce-4a6d-901c-bb36b456edd7"></a>

## Goro Takemura: Losing His Way

**Question:** When resolving Goro Takemura's [Attack] effect, if there are no friendly Legends in the field or the legends area, does Goro Takemura have +5 power?

**Answer:** No. - If there are 0 friendly Legends, then there are no friendly Legends face-up.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Goro Takemura: Losing His Way](https://cyberpunktcg.com/cards/goro-takemura-losing-his-way) — `7afe8eca-66ce-4a6d-901c-bb36b456edd7`

**Unit tests:**

- [packages/engine/tests/comprehensive-rules/retail-card-faq.test.ts](../packages/engine/tests/comprehensive-rules/retail-card-faq.test.ts) — Goro gets no bonus with no friendly Legends

<a id="faq-c40c2c04-c8eb-453b-8a04-2cb0cb4fd1a4"></a>

## Goro Takemura: Vengeful Bodyguard

**Question:** If you play a Unit during the React step and then give it [Blocker] with Goro Takemura's [Spend Icon:] effect, will you be able to then activate [Blocker] on the Unit you played this turn?

**Answer:** Yes.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Goro Takemura: Vengeful Bodyguard](https://cyberpunktcg.com/cards/goro-takemura-vengeful-bodyguard) — `c40c2c04-c8eb-453b-8a04-2cb0cb4fd1a4`

**Unit tests:**

- [packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts](../packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts) — goro-takemura-vengeful-bodyguard FAQ 1

<a id="faq-46be1b50-5788-41f0-92de-af2fb2f670be"></a>

## Goro Takemura: Vengeful Bodyguard

**Question:** When resolving Goro Takemura's second effect, do you have to discard 1?

**Answer:** No.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Goro Takemura: Vengeful Bodyguard](https://cyberpunktcg.com/cards/goro-takemura-vengeful-bodyguard) — `46be1b50-5788-41f0-92de-af2fb2f670be`

**Unit tests:**

- [packages/engine/src/cards/legends/goro-takemura-vengeful-bodyguard.test.ts](../packages/engine/src/cards/legends/goro-takemura-vengeful-bodyguard.test.ts) — may decline the discard after BLOCKER and then does not draw

<a id="faq-3e703f01-25ac-4255-ae2f-b3c0fb7a816c"></a>

## Goro Takemura: Vengeful Bodyguard

**Question:** If you have no cards in your deck when resolving Goro Takemura's second effect, and you discard 1, do you have to draw 1 and lose the game?

**Answer:** Yes.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Goro Takemura: Vengeful Bodyguard](https://cyberpunktcg.com/cards/goro-takemura-vengeful-bodyguard) — `3e703f01-25ac-4255-ae2f-b3c0fb7a816c`

**Unit tests:**

- [packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts](../packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts) — goro-takemura-vengeful-bodyguard FAQ 3

<a id="faq-048e77d0-3873-4e27-a4ee-b419fc503d3d"></a>

## Goro Takemura: Vengeful Bodyguard

**Question:** Does a friendly Unit have to use [Blocker] given to it by the [Quick] 1 €$,[Spend icon:] effect from Goro Takemura to trigger Goro Takemura's second effect?

**Answer:** No.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Goro Takemura: Vengeful Bodyguard](https://cyberpunktcg.com/cards/goro-takemura-vengeful-bodyguard) — `048e77d0-3873-4e27-a4ee-b419fc503d3d`

**Unit tests:**

- [packages/engine/src/cards/legends/goro-takemura-vengeful-bodyguard.test.ts](../packages/engine/src/cards/legends/goro-takemura-vengeful-bodyguard.test.ts) — draws 1 if you discard after a friendly Unit uses BLOCKER

<a id="faq-2a901389-f319-4b65-ae4b-00483f4e80f5"></a>

## Gunpoint Diplomacy

**Question:** When giving a friendly Unit these effects, can you choose to "Give this Unit +3 power this turn" before "The next time this Unit attacks this turn, it may attack ready Units"?

**Answer:** No.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Gunpoint Diplomacy](https://cyberpunktcg.com/cards/gunpoint-diplomacy) — `2a901389-f319-4b65-ae4b-00483f4e80f5`

**Unit tests:**

- [packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts](../packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts) — gunpoint-diplomacy FAQ 1

<a id="faq-e4e22bef-839b-49d6-9bed-8a34f59b95ce"></a>

## Gunpoint Diplomacy

**Question:** When my Rival chooses the effect for Gunpoint Diplomacy, do they also choose the friendly Unit?

**Answer:** No.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Gunpoint Diplomacy](https://cyberpunktcg.com/cards/gunpoint-diplomacy) — `e4e22bef-839b-49d6-9bed-8a34f59b95ce`

**Unit tests:**

- [packages/engine/src/cards/programs/gunpoint-diplomacy.test.ts](../packages/engine/src/cards/programs/gunpoint-diplomacy.test.ts) — lets the Rival choose one effect when you have less Street Cred

<a id="faq-d7f37678-fda8-4c98-b027-af22cc68b7c6"></a>

## Hacked Corpo

**Question:** When you resolve the [Play] effect after you trash 3, do you have to add a Program from among the trashed cards to your hand?

**Answer:** Yes.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Hacked Corpo](https://cyberpunktcg.com/cards/hacked-corpo) — `d7f37678-fda8-4c98-b027-af22cc68b7c6`

**Unit tests:**

- [packages/engine/src/cards/units/hacked-corpo.test.ts](../packages/engine/src/cards/units/hacked-corpo.test.ts) — requires recovery when a Program is available (min: 1)

<a id="faq-b9dffd87-5e0a-45a6-92c3-dae20f68df5f"></a>

## Hanako Arasaka: Daughter of the Emperor

**Question:** When resolving the [Spend Icon:] effect, if either you or a Rival controls 0 Gigs, can you swap?

**Answer:** No.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Hanako Arasaka: Daughter of the Emperor](https://cyberpunktcg.com/cards/hanako-arasaka-daughter-of-the-emperor) — `b9dffd87-5e0a-45a6-92c3-dae20f68df5f`

**Unit tests:**

- [packages/engine/src/cards/legends/hanako-arasaka-daughter-of-the-emperor.test.ts](../packages/engine/src/cards/legends/hanako-arasaka-daughter-of-the-emperor.test.ts) — cannot activate the swap without both a friendly and rival Gig and does not spend

<a id="faq-1b9a65e5-250a-446e-971f-867ab7f688fb"></a>

## Hanako Arasaka: Daughter of the Emperor

**Question:** When you swap a Gig, is it considered stealing a Gig?

**Answer:** No.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Hanako Arasaka: Daughter of the Emperor](https://cyberpunktcg.com/cards/hanako-arasaka-daughter-of-the-emperor) — `1b9a65e5-250a-446e-971f-867ab7f688fb`

**Unit tests:**

- [packages/engine/src/cards/legends/hanako-arasaka-daughter-of-the-emperor.test.ts](../packages/engine/src/cards/legends/hanako-arasaka-daughter-of-the-emperor.test.ts) — spends to swap a chosen friendly Gig with a chosen rival Gig

<a id="faq-4b611db2-a369-4b7f-b074-377613c6cada"></a>

## Hanako Arasaka: Daughter of the Emperor

**Question:** When you resolve the [Spend Icon:] effect, will you choose which Gigs are swapped?

**Answer:** Yes.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Hanako Arasaka: Daughter of the Emperor](https://cyberpunktcg.com/cards/hanako-arasaka-daughter-of-the-emperor) — `4b611db2-a369-4b7f-b074-377613c6cada`

**Unit tests:**

- [packages/engine/src/cards/legends/hanako-arasaka-daughter-of-the-emperor.test.ts](../packages/engine/src/cards/legends/hanako-arasaka-daughter-of-the-emperor.test.ts) — spends to swap a chosen friendly Gig with a chosen rival Gig

<a id="faq-89eca244-872c-4c28-bf2c-7dbf294e0e6c"></a>

## Heywood Ripperdoc

**Question:** When resolving the [Play] effect, can you defeat a Gear even if the cost does not equal the value of a friendly Gig?

**Answer:** Yes.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Heywood Ripperdoc](https://cyberpunktcg.com/cards/heywood-ripperdoc) — `89eca244-872c-4c28-bf2c-7dbf294e0e6c`

**Unit tests:**

- [packages/engine/src/cards/units/heywood-ripperdoc.test.ts](../packages/engine/src/cards/units/heywood-ripperdoc.test.ts) — does not draw when the defeated Gear cost does not match a friendly Gig

<a id="faq-ad3b75f8-1401-485f-891d-7e54fdbfe30f"></a>

## Industrial Assembly

**Question:** When resolving the Program's effect, can you choose 0 when attempting to increase the Gig value?

**Answer:** Yes.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Industrial Assembly](https://cyberpunktcg.com/cards/industrial-assembly) — `ad3b75f8-1401-485f-891d-7e54fdbfe30f`

**Unit tests:**

- [packages/engine/src/cards/programs/industrial-assembly.test.ts](../packages/engine/src/cards/programs/industrial-assembly.test.ts) — allows a zero increase and still draws for an existing friendly value 8

<a id="faq-2f4ce47f-25ba-4321-a673-809fc8f75bd7"></a>

## Industrial Assembly

**Question:** When resolving the Program's effect, can you choose a rival's Gig?

**Answer:** Yes.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Industrial Assembly](https://cyberpunktcg.com/cards/industrial-assembly) — `2f4ce47f-25ba-4321-a673-809fc8f75bd7`

**Unit tests:**

- [packages/engine/src/cards/programs/industrial-assembly.test.ts](../packages/engine/src/cards/programs/industrial-assembly.test.ts) — may increase a rival Gig but does not draw for the rival's 8+ value

<a id="faq-8f2d9cb3-7782-4200-b06a-0ac764ed27cb"></a>

## Industrial Assembly

**Question:** Can you play this Program if there are no Gigs to increase?

**Answer:** Yes.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Industrial Assembly](https://cyberpunktcg.com/cards/industrial-assembly) — `8f2d9cb3-7782-4200-b06a-0ac764ed27cb`

**Unit tests:**

- [packages/engine/tests/comprehensive-rules/retail-card-faq.test.ts](../packages/engine/tests/comprehensive-rules/retail-card-faq.test.ts) — industrial-assembly resolves on an empty board without a target

<a id="faq-39c1b729-a65b-4cf6-81dd-150719aa38b3"></a>

## Jacked-In Voodoo Boy

**Question:** If this Unit gains [Adrenaline] the turn it's played, but you have not played a Program yet. Can this Unit attack?

**Answer:** No.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Jacked-In Voodoo Boy](https://cyberpunktcg.com/cards/jacked-in-voodoo-boy) — `39c1b729-a65b-4cf6-81dd-150719aa38b3`

**Unit tests:**

- [packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts](../packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts) — jacked-in-voodoo-boy FAQ 1

<a id="faq-2e7fbbd3-de95-4da6-aae5-b21266ef3d03"></a>

## Jacked-In Voodoo Boy

**Question:** On the same turn after you resolved playing a Program, you play a Jacked-In Voodoo Boy with [Adrenaline]. Can you declare an attack with the Jacked-In Voodoo Boy?

**Answer:** Yes.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Jacked-In Voodoo Boy](https://cyberpunktcg.com/cards/jacked-in-voodoo-boy) — `2e7fbbd3-de95-4da6-aae5-b21266ef3d03`

**Unit tests:**

- [packages/engine/tests/comprehensive-rules/retail-card-faq.test.ts](../packages/engine/tests/comprehensive-rules/retail-card-faq.test.ts) — Jacked-In Voodoo Boy attacks with Adrenaline after a prior Program

<a id="faq-739fcd51-c571-4770-9ceb-dc6d7c785842"></a>

## Jackie Welles: Mama's Favorite

**Question:** When Jackie Welles is defeated by his own effect instead of the friendly Unit, will that friendly Unit's [DEFEAT] effect still trigger?

**Answer:** No.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Jackie Welles: Mama's Favorite](https://cyberpunktcg.com/cards/jackie-welles-mama-s-favorite) — `739fcd51-c571-4770-9ceb-dc6d7c785842`

**Unit tests:**

- [packages/engine/src/cards/legends/jackie-welles-mama-s-favorite.test.ts](../packages/engine/src/cards/legends/jackie-welles-mama-s-favorite.test.ts) — may spend 1 Eddie and remove itself instead of a friendly Unit defeated in a fight

<a id="faq-659dec0e-519c-445d-966e-6e27e4ad5c1f"></a>

## Jackie Welles: Mama's Favorite

**Question:** Will you be able to defeat Jackie Welles instead of a friendly Unit if Jackie Welles is currently in the field area?

**Answer:** Yes.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Jackie Welles: Mama's Favorite](https://cyberpunktcg.com/cards/jackie-welles-mama-s-favorite) — `659dec0e-519c-445d-966e-6e27e4ad5c1f`

**Unit tests:**

- [packages/engine/tests/comprehensive-rules/retail-card-faq.test.ts](../packages/engine/tests/comprehensive-rules/retail-card-faq.test.ts) — Jackie in the field can replace a different Unit's defeat when Adam defeats all other Units

<a id="faq-2d22697d-50af-4372-bffb-29cae81f45cc"></a>

## Jackie Welles: Mama's Favorite

**Question:** Will you be able to defeat Jackie Welles instead of a friendly Unit if Jackie Welles is currently in the Legends area?

**Answer:** Yes.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Jackie Welles: Mama's Favorite](https://cyberpunktcg.com/cards/jackie-welles-mama-s-favorite) — `2d22697d-50af-4372-bffb-29cae81f45cc`

**Unit tests:**

- [packages/engine/src/cards/legends/jackie-welles-mama-s-favorite.test.ts](../packages/engine/src/cards/legends/jackie-welles-mama-s-favorite.test.ts) — may spend 1 Eddie and remove itself instead of a friendly Unit defeated in a fight

<a id="faq-ab195483-70b3-4bdf-9d42-488148b666ec"></a>

## Jackie Welles: Mama's Favorite

**Question:** If Jackie Welles is the only friendly Unit in the field area and would be defeated by your rival's effect. Could you defeat Jackie Welles with his own effect instead of the rival's effect defeating it?

**Answer:** Yes.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Jackie Welles: Mama's Favorite](https://cyberpunktcg.com/cards/jackie-welles-mama-s-favorite) — `ab195483-70b3-4bdf-9d42-488148b666ec`

**Unit tests:**

- [packages/engine/src/cards/legends/jackie-welles-mama-s-favorite.test.ts](../packages/engine/src/cards/legends/jackie-welles-mama-s-favorite.test.ts) — can replace its own defeat after going solo and is removed from the game

<a id="faq-f5220c5b-0204-44a8-b552-3fc139179fbb"></a>

## Jackie Welles: Mama's Favorite

**Question:** If your Jackie Welles is in the field Area with another friendly Unit, and your Rival resolves an effect that reads "Defeat all Units," can you use Jackie Welles's second effect to keep the other friendly Unit from being defeated by the Rival's effect?

**Answer:** Yes.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Jackie Welles: Mama's Favorite](https://cyberpunktcg.com/cards/jackie-welles-mama-s-favorite) — `f5220c5b-0204-44a8-b552-3fc139179fbb`

**Unit tests:**

- [packages/engine/tests/comprehensive-rules/retail-card-faq.test.ts](../packages/engine/tests/comprehensive-rules/retail-card-faq.test.ts) — Jackie in the field can replace a different Unit's defeat when Adam defeats all other Units

<a id="faq-15b27a52-f1e8-48fb-9c59-ac9d2d4c6824"></a>

## Jackie Welles: Pour One Out For Me

**Question:** If you've played a Blue Unit this turn, then Call a Legend and flip Jackie Welles face up in your legends area. If you play another Blue Unit or Blue Gear this turn, will Jackie Welles's effect trigger?

**Answer:** No.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Jackie Welles: Pour One Out For Me](https://cyberpunktcg.com/cards/jackie-welles-pour-one-out-for-me) — `15b27a52-f1e8-48fb-9c59-ac9d2d4c6824`

**Unit tests:**

- [packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts](../packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts) — jackie-welles-pour-one-out-for-me FAQ 1

<a id="faq-763356ba-0750-492a-86d2-2b7b75325208"></a>

## Jackie Welles: Pour One Out For Me

**Question:** When you play a Blue Legend from the legends area, does it trigger Jackie Welles' effect if it's the first Blue Unit you've played this turn?

**Answer:** Yes.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Jackie Welles: Pour One Out For Me](https://cyberpunktcg.com/cards/jackie-welles-pour-one-out-for-me) — `763356ba-0750-492a-86d2-2b7b75325208`

**Unit tests:**

- [packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts](../packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts) — jackie-welles-pour-one-out-for-me FAQ 2

<a id="faq-c58d792f-af25-4060-b261-dc7369c18aa2"></a>

## Jackie Welles: Pour One Out For Me

**Question:** When resolving Jackie Welles's effect, if you choose a Gig already at its minimum value, you can't decrease it. Because it is a min Gig, will you still get the draw 1 even if you don't decrease it?

**Answer:** No.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Jackie Welles: Pour One Out For Me](https://cyberpunktcg.com/cards/jackie-welles-pour-one-out-for-me) — `c58d792f-af25-4060-b261-dc7369c18aa2`

**Unit tests:**

- [packages/engine/src/cards/legends/jackie-welles-pour-one-out-for-me.test.ts](../packages/engine/src/cards/legends/jackie-welles-pour-one-out-for-me.test.ts) — does not draw when a Gig was already min and the player chooses zero decrease

<a id="faq-801aa9c8-c507-44e9-89c1-3477c1f8a2b1"></a>

## Jackie Welles: Ride or Die Choom

**Question:** If Gig becomes odd after Jackie attacks, does Jackie lose the +2 power?

**Answer:** No.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Jackie Welles: Ride or Die Choom](https://cyberpunktcg.com/cards/jackie-welles-ride-or-die-choom) — `801aa9c8-c507-44e9-89c1-3477c1f8a2b1`

**Unit tests:**

- [packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts](../packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts) — jackie-welles-ride-or-die-choom FAQ 1

<a id="faq-c61101be-05ed-46e3-b027-d05f5981632f"></a>

## Jackie Welles: Ride or Die Choom

**Question:** If I acquire another friendly even Gig after Jackie Welles attacks, does Jackie Welles get another +2 power this turn?

**Answer:** No.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Jackie Welles: Ride or Die Choom](https://cyberpunktcg.com/cards/jackie-welles-ride-or-die-choom) — `c61101be-05ed-46e3-b027-d05f5981632f`

**Unit tests:**

- [packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts](../packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts) — jackie-welles-ride-or-die-choom FAQ 2

<a id="faq-cce96f5d-9d4d-4a30-b6ba-5e49c53280dc"></a>

## Japantown Jonin

**Question:** When resolving the [Play] effect, can Japantown Jonin choose itself?

**Answer:** Yes.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Japantown Jonin](https://cyberpunktcg.com/cards/japantown-jonin) — `cce96f5d-9d4d-4a30-b6ba-5e49c53280dc`

**Unit tests:**

- [packages/engine/src/cards/units/japantown-jonin.test.ts](../packages/engine/src/cards/units/japantown-jonin.test.ts) — can target itself with the power boost

<a id="faq-3cfb42c3-4d87-44db-9b06-7f48c24b912f"></a>

## Johnny Silverhand: Never Stop Fighting

**Question:** What does the text "This Unit wins all fights against CORPO Units." mean?

**Answer:** This applies when this Unit fights an opposing CORPO Unit. This Unit will always be determined to be the potential winner when comparing power in a fight.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Johnny Silverhand: Never Stop Fighting](https://cyberpunktcg.com/cards/johnny-silverhand-never-stop-fighting) — `3cfb42c3-4d87-44db-9b06-7f48c24b912f`

**Unit tests:**

- [packages/engine/src/cards/units/johnny-silverhand-never-stop-fighting.test.ts](../packages/engine/src/cards/units/johnny-silverhand-never-stop-fighting.test.ts) — wins a fight against a CORPO Unit even at lower power
- [packages/engine/src/cards/units/johnny-silverhand-never-stop-fighting.test.ts](../packages/engine/src/cards/units/johnny-silverhand-never-stop-fighting.test.ts) — also auto-wins as the defender when a CORPO Unit attacks it

<a id="faq-e512816e-a856-491a-896b-fde16d661ea7"></a>

## Johnny Silverhand: Never Stop Fighting

**Question:** If your Johnny Silverhand wins a fight for the first time during your rival's turn. Will the first effect of Johnny Silverhand trigger?

**Answer:** Yes.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Johnny Silverhand: Never Stop Fighting](https://cyberpunktcg.com/cards/johnny-silverhand-never-stop-fighting) — `e512816e-a856-491a-896b-fde16d661ea7`

**Unit tests:**

- [packages/engine/src/cards/units/johnny-silverhand-never-stop-fighting.test.ts](../packages/engine/src/cards/units/johnny-silverhand-never-stop-fighting.test.ts) — also auto-wins as the defender when a CORPO Unit attacks it

<a id="faq-d33a4200-b3f8-48ee-8a83-35c113ee45da"></a>

## Johnny Silverhand: Never Stop Fighting

**Question:** If Johnny Silverhand is in the ready position when the first effect resolves, will the first effect be able to trigger again the next time Johnny Silverhand wins a fight this turn?

**Answer:** No.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Johnny Silverhand: Never Stop Fighting](https://cyberpunktcg.com/cards/johnny-silverhand-never-stop-fighting) — `d33a4200-b3f8-48ee-8a83-35c113ee45da`

**Unit tests:**

- [packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts](../packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts) — johnny-silverhand-never-stop-fighting FAQ 3

<a id="faq-69794180-6e80-4a4c-b0dc-df8c290bdc19"></a>

## Johnny Silverhand: Never Stop Fighting

**Question:** If Johnny Silverhand has a power of 0 when determining the winner of a fight against an opposing CORPO Unit, will Johnny Silverhand defeat the opposing CORPO Unit?

**Answer:** No.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Johnny Silverhand: Never Stop Fighting](https://cyberpunktcg.com/cards/johnny-silverhand-never-stop-fighting) — `69794180-6e80-4a4c-b0dc-df8c290bdc19`

**Unit tests:**

- [packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts](../packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts) — johnny-silverhand-never-stop-fighting FAQ 4

<a id="faq-97a58f36-cd0e-4e0b-9be0-b1ff61a9d2b4"></a>

## Johnny Silverhand: Rocking Renegade

**Question:** Can you activate the [Spend Icon:] for 0 €$ if you have 2 or more friendly Gigs with 8+ value?

**Answer:** Yes.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Johnny Silverhand: Rocking Renegade](https://cyberpunktcg.com/cards/johnny-silverhand-rocking-renegade) — `97a58f36-cd0e-4e0b-9be0-b1ff61a9d2b4`

**Unit tests:**

- [packages/engine/src/cards/legends/johnny-silverhand-rocking-renegade.test.ts](../packages/engine/src/cards/legends/johnny-silverhand-rocking-renegade.test.ts) — activates for zero Eddies with two friendly 8+ Gigs

<a id="faq-7af4302f-2f3e-4ddc-9445-fe0ac9f755d7"></a>

## Johnny Silverhand: Rocking Renegade

**Question:** When you resolve the [Spend Icon:] effect, can you choose a friendly Unit already in the field from a previous turn?

**Answer:** Yes.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Johnny Silverhand: Rocking Renegade](https://cyberpunktcg.com/cards/johnny-silverhand-rocking-renegade) — `7af4302f-2f3e-4ddc-9445-fe0ac9f755d7`

**Unit tests:**

- [packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts](../packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts) — johnny-silverhand-rocking-renegade FAQ 2

<a id="faq-e403c866-e7b1-4982-8c0c-0b7d672b7185"></a>

## Johnny Silverhand: Rocking Renegade

**Question:** When you resolve the [Spend Icon:] effect on a friendly Unit that was played on a previous turn. Will that friendly Unit still be able to attack the rival's Gig area?

**Answer:** Yes.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Johnny Silverhand: Rocking Renegade](https://cyberpunktcg.com/cards/johnny-silverhand-rocking-renegade) — `e403c866-e7b1-4982-8c0c-0b7d672b7185`

**Unit tests:**

- [packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts](../packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts) — johnny-silverhand-rocking-renegade FAQ 2

<a id="faq-2e51228f-cea1-4185-9cd0-6a859932232b"></a>

## Johnny Silverhand: Rocking Renegade

**Question:** You activated Johnny Silverhand's [spend icon] effect and chose a friendly ROCKER Unit you played this turn. That same friendly ROCKER Unit is given the effect "The next time this Unit attacks this turn, it may attack ready Units." Can you then declare an attack with the friendly ROCKER Unit towards a ready rival Unit?

**Answer:** Yes. - Once you declare the attack, you can also choose to target a ready Unit as a valid attack target through the given effect of "The next time this Unit attacks this turn, it may attack ready Units."

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Johnny Silverhand: Rocking Renegade](https://cyberpunktcg.com/cards/johnny-silverhand-rocking-renegade) — `2e51228f-cea1-4185-9cd0-6a859932232b`

**Unit tests:**

- [packages/engine/tests/comprehensive-rules/retail-card-faq.test.ts](../packages/engine/tests/comprehensive-rules/retail-card-faq.test.ts) — Johnny's played-turn permission combines with a later ready-Unit permission for a ROCKER

<a id="faq-2ffc8e87-969a-4e5c-8329-ee8ac132f2bd"></a>

## Johnny Silverhand: Rocking Renegade

**Question:** If a Unit with the effect "A friendly Unit can attack spent rival Units this turn it's played." from Johnny Silverhand is then given the effect "The next time this Unit attacks this turn, it may attack ready Units," will that Unit now be able to declare an attack on ready Units the turn it's played?

**Answer:** Yes.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Johnny Silverhand: Rocking Renegade](https://cyberpunktcg.com/cards/johnny-silverhand-rocking-renegade) — `2ffc8e87-969a-4e5c-8329-ee8ac132f2bd`

**Unit tests:**

- [packages/engine/tests/comprehensive-rules/retail-card-faq.test.ts](../packages/engine/tests/comprehensive-rules/retail-card-faq.test.ts) — Johnny's played-turn permission combines with a later ready-Unit permission for a ROCKER

<a id="faq-3dbd8dd8-e076-4ca2-8103-e648718f35e6"></a>

## Judy Álvarez: Braindance Maestro

**Question:** If you play a BRAINDANCE Program from your trash, will it trigger the first effect?

**Answer:** Yes.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Judy Álvarez: Braindance Maestro](https://cyberpunktcg.com/cards/judy-a-lvarez-braindance-maestro) — `3dbd8dd8-e076-4ca2-8103-e648718f35e6`

**Unit tests:**

- [packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts](../packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts) — judy-a-lvarez-braindance-maestro FAQ 1

<a id="faq-179be304-b54b-47f7-8358-eac64e44f31e"></a>

## Judy Álvarez: Braindance Maestro

**Question:** Does the first effect trigger for each BRAINDANCE Program you play?

**Answer:** Yes.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Judy Álvarez: Braindance Maestro](https://cyberpunktcg.com/cards/judy-a-lvarez-braindance-maestro) — `179be304-b54b-47f7-8358-eac64e44f31e`

**Unit tests:**

- [packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts](../packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts) — judy-a-lvarez-braindance-maestro FAQ 2

<a id="faq-5822e4e8-3878-49b3-b0d0-fb241272ae6d"></a>

## Judy Álvarez: Braindance Maestro

**Question:** When resolving the first effect, can you choose a friendly Unit that you've already chosen for the same effect from this Legend if you resolved it earlier?

**Answer:** Yes.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Judy Álvarez: Braindance Maestro](https://cyberpunktcg.com/cards/judy-a-lvarez-braindance-maestro) — `5822e4e8-3878-49b3-b0d0-fb241272ae6d`

**Unit tests:**

- [packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts](../packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts) — judy-a-lvarez-braindance-maestro FAQ 2

<a id="faq-284c60bf-247b-4ff1-8bcb-d60361138dad"></a>

## Judy Álvarez: Braindance Maestro

**Question:** If you play a BRAINDANCE Program during your rival's turn, does the first effect of your face-up Judy Álvarez Legend trigger?

**Answer:** Yes.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Judy Álvarez: Braindance Maestro](https://cyberpunktcg.com/cards/judy-a-lvarez-braindance-maestro) — `284c60bf-247b-4ff1-8bcb-d60361138dad`

**Unit tests:**

- [packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts](../packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts) — judy-a-lvarez-braindance-maestro FAQ 4

<a id="faq-90d8581b-b42a-4061-a7d4-d589879389cc"></a>

## Judy Álvarez: Nothing to Doubt

**Question:** Can you activate the [Spend Icon:] effect when your deck has no cards left?

**Answer:** Yes.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Judy Álvarez: Nothing to Doubt](https://cyberpunktcg.com/cards/judy-a-lvarez-nothing-to-doubt) — `90d8581b-b42a-4061-a7d4-d589879389cc`

**Unit tests:**

- [packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts](../packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts) — judy-a-lvarez-nothing-to-doubt FAQ 1

<a id="faq-91ff465b-38fc-45b1-8db2-d8cbe6b465cc"></a>

## Kerry Eurodyne: Axe, Attitude, Audience

**Question:** If you roll a min or max value on a friendly Gig and choose to reroll using Kerry Eurodyne's first effect, but don't roll a min or max value on the reroll, do you still get to trigger Kerry Eurodyne's second effect?

**Answer:** No.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Kerry Eurodyne: Axe, Attitude, Audience](https://cyberpunktcg.com/cards/kerry-eurodyne-axe-attitude-audience) — `91ff465b-38fc-45b1-8db2-d8cbe6b465cc`

**Unit tests:**

- [packages/engine/src/cards/legends/kerry-eurodyne-axe-attitude-audience.test.ts](../packages/engine/src/cards/legends/kerry-eurodyne-axe-attitude-audience.test.ts) — uses only the final value after replacing an original boundary roll

<a id="faq-d23941b5-53c4-4036-b19d-cfa8bf059c5a"></a>

## Kerry Eurodyne: The Last Rockerboy

**Question:** Can you activate the [Spend Icon:] effect the same turn you play Kerry Eurodyne?

**Answer:** No.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Kerry Eurodyne: The Last Rockerboy](https://cyberpunktcg.com/cards/kerry-eurodyne-the-last-rockerboy) — `d23941b5-53c4-4036-b19d-cfa8bf059c5a`

**Unit tests:**

- [packages/engine/src/cards/units/kerry-eurodyne-the-last-rockerboy.test.ts](../packages/engine/src/cards/units/kerry-eurodyne-the-last-rockerboy.test.ts) — cannot activate its Spend ability while Kerry has Lag

<a id="faq-1da9b201-025a-487d-b49b-b1c8523579a8"></a>

## Kerry Eurodyne: The Last Rockerboy

**Question:** Can you activate the [Spend Icon:] even if you don't control a Gig with 8+ value?

**Answer:** Yes. But if you do not have an 8+ value on resolution, you will not be able to draw 2.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Kerry Eurodyne: The Last Rockerboy](https://cyberpunktcg.com/cards/kerry-eurodyne-the-last-rockerboy) — `1da9b201-025a-487d-b49b-b1c8523579a8`

**Unit tests:**

- [packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts](../packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts) — kerry-eurodyne-the-last-rockerboy FAQ 2

<a id="faq-498e223a-b488-4fc8-a8cf-35f5e800543a"></a>

## Kerry Eurodyne: The Last Rockerboy

**Question:** If you've already activated [Spend Icon:] effect once this turn and your Kerry Eurodyne is put back into the ready position, can you activate [Spend Icon:] again?

**Answer:** Yes.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Kerry Eurodyne: The Last Rockerboy](https://cyberpunktcg.com/cards/kerry-eurodyne-the-last-rockerboy) — `498e223a-b488-4fc8-a8cf-35f5e800543a`

**Unit tests:**

- [packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts](../packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts) — kerry-eurodyne-the-last-rockerboy FAQ 3

<a id="faq-22d75516-cd32-4b86-bce5-915d075c3ec3"></a>

## Kiroshi Optics

**Question:** When resolving the [Attack] effect, do you have to look at a friendly face-down Legend?

**Answer:** Yes.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Kiroshi Optics](https://cyberpunktcg.com/cards/kiroshi-optics) — `22d75516-cd32-4b86-bce5-915d075c3ec3`

**Unit tests:**

- [packages/engine/src/cards/gear/kiroshi-optics.test.ts](../packages/engine/src/cards/gear/kiroshi-optics.test.ts) — looks at a friendly face-down legend without revealing it

<a id="faq-7cf45f7a-84df-4193-9f28-656d3054d183"></a>

## La Llorona: Ghost of the Past

**Question:** When La Llorona uses [BLOCKER], do I increase a Gig for her second effect before or after the ensuing fight?

**Answer:** Before.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [La Llorona: Ghost of the Past](https://cyberpunktcg.com/cards/la-llorona-ghost-of-the-past) — `7cf45f7a-84df-4193-9f28-656d3054d183`

**Unit tests:**

- [packages/engine/src/cards/units/la-llorona-ghost-of-the-past.test.ts](../packages/engine/src/cards/units/la-llorona-ghost-of-the-past.test.ts) — uses Blocker, then may increase either player's Gig by up to 3

<a id="faq-10236d8a-b781-4d18-8857-57f7b3555983"></a>

## La Llorona: Ghost of the Past

**Question:** If you already used [Blocker] on another Unit, can you activate [Blocker] again on La Llorona during the same React step?

**Answer:** Yes.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [La Llorona: Ghost of the Past](https://cyberpunktcg.com/cards/la-llorona-ghost-of-the-past) — `10236d8a-b781-4d18-8857-57f7b3555983`

**Unit tests:**

- [packages/engine/tests/comprehensive-rules/retail-card-faq.test.ts](../packages/engine/tests/comprehensive-rules/retail-card-faq.test.ts) — La Llorona can block after another Blocker redirects the attack

<a id="faq-287826c0-e5e6-4383-ab1a-a24314ebc44d"></a>

## La Llorona: Ghost of the Past

**Question:** Can La Llorona increase a Gig by 0, 1, 2, or 3, or must it increase by exactly 3?

**Answer:** Up to means 0, 1, 2, or 3.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [La Llorona: Ghost of the Past](https://cyberpunktcg.com/cards/la-llorona-ghost-of-the-past) — `287826c0-e5e6-4383-ab1a-a24314ebc44d`

**Unit tests:**

- [packages/engine/src/cards/units/la-llorona-ghost-of-the-past.test.ts](../packages/engine/src/cards/units/la-llorona-ghost-of-the-past.test.ts) — uses Blocker, then may increase either player's Gig by up to 3
- [packages/engine/src/cards/units/la-llorona-ghost-of-the-past.test.ts](../packages/engine/src/cards/units/la-llorona-ghost-of-the-past.test.ts) — may choose an increase of 0 because the effect says up to 3
- [packages/engine/src/cards/units/la-llorona-ghost-of-the-past.test.ts](../packages/engine/src/cards/units/la-llorona-ghost-of-the-past.test.ts) — normalizes the increase to the selected Gig's maximum face

<a id="faq-9a85bf8b-c371-4d1a-8d13-22976fb78130"></a>

## Les Élémens

**Question:** If there are multiple, who chooses the unit for the bottom-deck?

**Answer:** The player who played the Program and activated it's effect.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Les Élémens](https://cyberpunktcg.com/cards/les-e-le-mens) — `9a85bf8b-c371-4d1a-8d13-22976fb78130`

**Unit tests:**

- [packages/engine/src/cards/programs/les-elemens.test.ts](../packages/engine/src/cards/programs/les-elemens.test.ts) — allows the player to choose among tied lowest-power Units

<a id="faq-072482a5-a9f6-4f39-9d18-53f483613eed"></a>

## Les Élémens

**Question:** Can you play this card if there are no rival Units?

**Answer:** Yes.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Les Élémens](https://cyberpunktcg.com/cards/les-e-le-mens) — `072482a5-a9f6-4f39-9d18-53f483613eed`

**Unit tests:**

- [packages/engine/src/cards/programs/les-elemens.test.ts](../packages/engine/src/cards/programs/les-elemens.test.ts) — still pays and trashes itself without opening a choice when no rival Unit exists

<a id="faq-3c7f6d4d-2ff5-42a8-a56b-71767d912551"></a>

## Live with the Aftermath

**Question:** Can you play this Program if you do not have a friendly Unit in the field area?

**Answer:** Yes.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Live with the Aftermath](https://cyberpunktcg.com/cards/live-with-the-aftermath) — `3c7f6d4d-2ff5-42a8-a56b-71767d912551`

**Unit tests:**

- [packages/engine/src/cards/programs/live-with-the-aftermath.test.ts](../packages/engine/src/cards/programs/live-with-the-aftermath.test.ts) — still lets the rival defeat their Unit when the controller controls no Unit

<a id="faq-a391a6fc-a480-4d18-b451-438ba58948e1"></a>

## Live with the Aftermath

**Question:** Can you play this Program if there are no rival Units in the field area?

**Answer:** Yes.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Live with the Aftermath](https://cyberpunktcg.com/cards/live-with-the-aftermath) — `a391a6fc-a480-4d18-b451-438ba58948e1`

**Unit tests:**

- [packages/engine/src/cards/programs/live-with-the-aftermath.test.ts](../packages/engine/src/cards/programs/live-with-the-aftermath.test.ts) — still defeats the controller's Unit when the rival controls no Unit

<a id="faq-8ebfb418-5733-4153-a981-8076cb0e9f41"></a>

## Live with the Aftermath

**Question:** Can you play this Program if neither player has any Units in their field area?

**Answer:** Yes.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Live with the Aftermath](https://cyberpunktcg.com/cards/live-with-the-aftermath) — `8ebfb418-5733-4153-a981-8076cb0e9f41`

**Unit tests:**

- [packages/engine/src/cards/programs/live-with-the-aftermath.test.ts](../packages/engine/src/cards/programs/live-with-the-aftermath.test.ts) — pays and trashes itself without a choice when neither player controls a Unit

<a id="faq-302a8e57-a185-4e0d-9dcd-1879e78900a8"></a>

## Lizzy Wizzy: Delicate Weapon

**Question:** When you finish resolving the activated program's effect with Lizzy Wizzy's effect. Will you place the Program in the trash before you bottom-deck it?

**Answer:** No.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Lizzy Wizzy: Delicate Weapon](https://cyberpunktcg.com/cards/lizzy-wizzy-delicate-weapon) — `302a8e57-a185-4e0d-9dcd-1879e78900a8`

**Unit tests:**

- [packages/engine/src/cards/units/lizzy-wizzy-delicate-weapon.test.ts](../packages/engine/src/cards/units/lizzy-wizzy-delicate-weapon.test.ts) — plays a cheap Program from trash for free, finishes it, then bottom-decks it
- [packages/engine/src/cards/units/lizzy-wizzy-delicate-weapon.test.ts](../packages/engine/src/cards/units/lizzy-wizzy-delicate-weapon.test.ts) — does not offer Jackie again when Lizzy bottom-decks Bonnie and Clyde after its defeat resolves
- [packages/engine/tests/comprehensive-rules/retail-card-faq.test.ts](../packages/engine/tests/comprehensive-rules/retail-card-faq.test.ts) — Lizzy finishes and bottom-decks her Program before the other pending Play trigger

<a id="faq-7160b6d5-6c36-4951-9753-4bff17b3d3e8"></a>

## Lizzy Wizzy: Delicate Weapon

**Question:** If an effect triggers at the same time the [Play] effect from Lizzy Wizzy triggers and go into pending. You choose to resolve the Lizzy Wizzy effect first to play a Program from your trash. Can you resolve the previous pending effect before the played Program resolves?

**Answer:** No.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Lizzy Wizzy: Delicate Weapon](https://cyberpunktcg.com/cards/lizzy-wizzy-delicate-weapon) — `7160b6d5-6c36-4951-9753-4bff17b3d3e8`

**Unit tests:**

- [packages/engine/tests/comprehensive-rules/retail-card-faq.test.ts](../packages/engine/tests/comprehensive-rules/retail-card-faq.test.ts) — Lizzy finishes and bottom-decks her Program before the other pending Play trigger

<a id="faq-bd1e1e2f-a20a-40dc-be90-265bfcb367aa"></a>

## Maelstrom Goons

**Question:** Will this effect trigger for each Gig stolen when this Unit steals 2 or more Gigs in the Steal step of an attack, while equipped?

**Answer:** Yes.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Maelstrom Goons](https://cyberpunktcg.com/cards/maelstrom-goons) — `bd1e1e2f-a20a-40dc-be90-265bfcb367aa`

**Unit tests:**

- [packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts](../packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts) — maelstrom-goons FAQ 1

<a id="faq-3dc2ff22-518e-4809-ae1e-f778621642f0"></a>

## Maelstrom Zealots

**Question:** If this Unit has an effect, "This Unit cannot be defeated in a fight this turn," can it still lose the fight?

**Answer:** Yes.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Maelstrom Zealots](https://cyberpunktcg.com/cards/maelstrom-zealots) — `3dc2ff22-518e-4809-ae1e-f778621642f0`

**Unit tests:**

- [packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts](../packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts) — muamar-reyes-el-capita-n FAQ 3

<a id="faq-be847e04-e0f7-4337-9ba1-d3a795024d1c"></a>

## Maelstrom Zealots

**Question:** When your Maelstrom Zealots' effect defeats the opposing rival Unit. Will your Maelstrom Zealots still be defeated in the fight by the opposing Unit?

**Answer:** Yes.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Maelstrom Zealots](https://cyberpunktcg.com/cards/maelstrom-zealots) — `be847e04-e0f7-4337-9ba1-d3a795024d1c`

**Unit tests:**

- [packages/engine/src/cards/units/maelstrom-zealots.test.ts](../packages/engine/src/cards/units/maelstrom-zealots.test.ts) — defeats the opposing rival Unit when it loses a fight as the attacker
- [packages/engine/src/cards/units/maelstrom-zealots.test.ts](../packages/engine/src/cards/units/maelstrom-zealots.test.ts) — defeats the opposing attacker when it loses a fight as the defender

<a id="faq-9d6d9ce9-9dca-42f9-bb90-0e89c5fed80b"></a>

## Maman Brigitte: Spirit of Death

**Question:** When resolving the [Play] effect, can you discard 1 Program even if you do not get the rest of the effect?

**Answer:** No.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Maman Brigitte: Spirit of Death](https://cyberpunktcg.com/cards/maman-brigitte-spirit-of-death) — `9d6d9ce9-9dca-42f9-bb90-0e89c5fed80b`

**Unit tests:**

- [packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts](../packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts) — maman-brigitte-spirit-of-death FAQ 1

<a id="faq-9dfba4f9-6ebe-46ab-adcf-757a0e407d11"></a>

## MaxTac AV

**Question:** When you resolve the [Play] effect, do you have to swap a friendly Gig with a rival Gig?

**Answer:** No.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [MaxTac AV](https://cyberpunktcg.com/cards/maxtac-av) — `9dfba4f9-6ebe-46ab-adcf-757a0e407d11`

**Unit tests:**

- [packages/engine/src/cards/units/maxtac-av.test.ts](../packages/engine/src/cards/units/maxtac-av.test.ts) — may decline the Play trigger without swapping either Gig

<a id="faq-86289bd1-7a4f-4b3e-b588-b8acc2212ad7"></a>

## MaxTac Heavy / Octant / Trauma Team Operatives

**Question:** When you play this Unit, the effect only reduces the €$ required to play the card; it does not change its cost value.

**Answer:** Yes.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [MaxTac Heavy](https://cyberpunktcg.com/cards/maxtac-heavy) — `86289bd1-7a4f-4b3e-b588-b8acc2212ad7`
- [Octant](https://cyberpunktcg.com/cards/octant) — `79a2970c-40e7-4d7f-a419-57a4b8eb3c76`
- [Trauma Team Operatives](https://cyberpunktcg.com/cards/trauma-team-operatives) — `b7e62adb-5a98-482e-8ec7-39fc3d176aa1`

**Unit tests:**

- [packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts](../packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts) — maxtac-heavy FAQ 1 (MaxTac Heavy)
- [packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts](../packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts) — octant FAQ 1 (Octant)
- [packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts](../packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts) — trauma-team-operatives FAQ 1 (Trauma Team Operatives)

<a id="faq-36ecf80a-cd64-4a27-91ac-a079e8d4250b"></a>

## MaxTac Squadron

**Question:** When resolving the first effect of Maxtac, if Maxtac is ready, can you ready a friendly-face-up Legend?

**Answer:** No.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [MaxTac Squadron](https://cyberpunktcg.com/cards/maxtac-squadron) — `36ecf80a-cd64-4a27-91ac-a079e8d4250b`

**Unit tests:**

- [packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts](../packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts) — maxtac-squadron FAQ 1

<a id="faq-00a253c5-f0a2-4f13-a7a3-520c703c2402"></a>

## MaxTac Suppression Team

**Question:** If I played a Legend with [Go Solo], can it declare an attack if my rival has a MaxTac Suppression Team?

**Answer:** No.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [MaxTac Suppression Team](https://cyberpunktcg.com/cards/maxtac-suppression-team) — `00a253c5-f0a2-4f13-a7a3-520c703c2402`

**Unit tests:**

- [packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts](../packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts) — maxtac-suppression-team FAQ 1

<a id="faq-8923c8fb-4c07-4d04-84af-c759285c212a"></a>

## MaxTac Suppression Team

**Question:** If you played a Unit with [Adrenaline] and then defeated a rival's MaxTac Suppression Team that was already in the rival's Field area. Can the Unit with [Adrenaline] that you played now declare an attack?

**Answer:** Yes.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [MaxTac Suppression Team](https://cyberpunktcg.com/cards/maxtac-suppression-team) — `8923c8fb-4c07-4d04-84af-c759285c212a`

**Unit tests:**

- [packages/engine/src/cards/units/maxtac-suppression-team.test.ts](../packages/engine/src/cards/units/maxtac-suppression-team.test.ts) — stops restricting the rival Unit as soon as MaxTac leaves the field

<a id="faq-5e7e7fa9-d975-45fd-aaaf-27cd449ac788"></a>

## Memory Relapse

**Question:** Can you choose a rival Unit that is already spent when resolving this effect?

**Answer:** Yes.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Memory Relapse](https://cyberpunktcg.com/cards/memory-relapse) — `5e7e7fa9-d975-45fd-aaaf-27cd449ac788`

**Unit tests:**

- [packages/engine/src/cards/programs/memory-relapse.test.ts](../packages/engine/src/cards/programs/memory-relapse.test.ts) — targets an already-spent rival Unit: the spend no-ops, the lock holds, and even Street Cred draws

<a id="faq-5c2726d7-d041-482c-bcf3-30c164e23d22"></a>

## Memory Relapse

**Question:** Can you play this Program if there are no rival Units in play?

**Answer:** Yes.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Memory Relapse](https://cyberpunktcg.com/cards/memory-relapse) — `5c2726d7-d041-482c-bcf3-30c164e23d22`

**Unit tests:**

- [packages/engine/tests/comprehensive-rules/retail-card-faq.test.ts](../packages/engine/tests/comprehensive-rules/retail-card-faq.test.ts) — memory-relapse resolves on an empty board without a target

<a id="faq-ae3bd50b-b937-4a8a-8c8a-24dab0acd367"></a>

## Meredith Stout: Stone Cold Corpo

**Question:** If your Rival adjusts or swaps multiple friendly Gigs simultaneously, will the third effect of Meredith Stout trigger for each swap?

**Answer:** No.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Meredith Stout: Stone Cold Corpo](https://cyberpunktcg.com/cards/meredith-stout-stone-cold-corpo) — `ae3bd50b-b937-4a8a-8c8a-24dab0acd367`

**Unit tests:**

- [packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts](../packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts) — meredith-stout-stone-cold-corpo FAQ 1

<a id="faq-1528eec2-100f-4436-9874-d45f3589e9af"></a>

## Minotaur

**Question:** When resolving the [Play] effect, do I have to choose a rival Unit to defeat if there is a valid target?

**Answer:** Yes.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Minotaur](https://cyberpunktcg.com/cards/minotaur) — `1528eec2-100f-4436-9874-d45f3589e9af`

**Unit tests:**

- [packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts](../packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts) — minotaur FAQ 2

<a id="faq-e82502be-aaff-4d75-bd4b-87e00e760fa1"></a>

## Misty Olszewski: Mender of Broken Spirits

**Question:** At the end of your turn, when choosing a card type. Can you choose Legend as a valid card type?

**Answer:** Yes.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Misty Olszewski: Mender of Broken Spirits](https://cyberpunktcg.com/cards/misty-olszewski-mender-of-broken-spirits) — `e82502be-aaff-4d75-bd4b-87e00e760fa1`

**Unit tests:**

- [packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts](../packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts) — misty-olszewski-mender-of-broken-spirits FAQ 2

<a id="faq-9afdaa8c-8662-4a0d-aced-d69786b199d3"></a>

## Misty Olszewski: Mender of Broken Spirits

**Question:** If Misty has an effect that reads, "This Unit must attack if it can," Can you declare an attack with Misty?

**Answer:** No.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Misty Olszewski: Mender of Broken Spirits](https://cyberpunktcg.com/cards/misty-olszewski-mender-of-broken-spirits) — `9afdaa8c-8662-4a0d-aced-d69786b199d3`

**Unit tests:**

- [packages/engine/tests/comprehensive-rules/retail-card-faq.test.ts](../packages/engine/tests/comprehensive-rules/retail-card-faq.test.ts) — Misty still cannot attack after Mox Inciters requires her to attack if able

<a id="faq-e6eaf7b6-9d18-41a9-8e01-d2d060dafc03"></a>

## Modded Kusanagi

**Question:** Can this effect be used in the trash?

**Answer:** No.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Modded Kusanagi](https://cyberpunktcg.com/cards/modded-kusanagi) — `e6eaf7b6-9d18-41a9-8e01-d2d060dafc03`

**Unit tests:**

- [packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts](../packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts) — modded-kusanagi FAQ 1

<a id="faq-4b894ff4-3838-4abf-ab05-67f4f7fc1811"></a>

## Modded Kusanagi

**Question:** At the end of your turn, Modded Kusanagi's effect triggers while it is under Cyberpsychosis. Can you resolve Modded Kusanagi's effect first to return it to your hand, and then avoid being defeated by Cyberpsychosis?

**Answer:** Yes.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Modded Kusanagi](https://cyberpunktcg.com/cards/modded-kusanagi) — `4b894ff4-3838-4abf-ab05-67f4f7fc1811`

**Unit tests:**

- [packages/engine/tests/comprehensive-rules/retail-card-faq.test.ts](../packages/engine/tests/comprehensive-rules/retail-card-faq.test.ts) — resolves Modded Kusanagi first at end of turn and leaves the Unit and Gear in that zone
- [packages/engine/tests/comprehensive-rules/retail-card-faq.test.ts](../packages/engine/tests/comprehensive-rules/retail-card-faq.test.ts) — resolves Cyberpsychosis first at end of turn and leaves the Unit and Gear in that zone

<a id="faq-d0a32e18-0674-4b46-ae37-e4f5dd4ab053"></a>

## Modded Muramasa

**Question:** At the end of your turn, if you have less ☆ (Street Cred) than a Rival, do you have to ready this Unit if it is spent?

**Answer:** Yes.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Modded Muramasa](https://cyberpunktcg.com/cards/modded-muramasa) — `d0a32e18-0674-4b46-ae37-e4f5dd4ab053`

**Unit tests:**

- [packages/engine/src/cards/units/modded-muramasa.test.ts](../packages/engine/src/cards/units/modded-muramasa.test.ts) — readies at the end of your turn when you have less Street Cred than a Rival

<a id="faq-993d5dde-b6f3-4e0a-b6de-48fe2efda10c"></a>

## Mox Inciters

**Question:** If you resolve the [Play] effect on a rival Unit that has the text "This Unit can't attack," will that rival Unit now be able to attack on the Rival's next turn?

**Answer:** No.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Mox Inciters](https://cyberpunktcg.com/cards/mox-inciters) — `993d5dde-b6f3-4e0a-b6de-48fe2efda10c`

**Unit tests:**

- [packages/engine/src/cards/units/mox-inciters.test.ts](../packages/engine/src/cards/units/mox-inciters.test.ts) — lets the rival pass and expires the rule if the incited Unit can't attack

<a id="faq-b0b79c55-4167-448c-8717-b9f9f60b7ea6"></a>

## MT0D12 Flathead

**Question:** Can you choose this card to sell even if it is a Unit?

**Answer:** Yes.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [MT0D12 Flathead](https://cyberpunktcg.com/cards/mt0d12-flathead) — `b0b79c55-4167-448c-8717-b9f9f60b7ea6`

**Unit tests:**

- [packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts](../packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts) — mt0d12-flathead FAQ 1

<a id="faq-4ab27f37-6192-43a3-97eb-cf81060bb6d3"></a>

## MT0D12 Flathead

**Question:** When you have less ☆ (Street Cred) than a Rival, you declare an attack on that Rival's Gig area. During that attack's React step, your Rival now has more ☆ (Street Cred) than you. Will your Rival now be able to activate [Blocker] on a rival Unit?

**Answer:** Yes.

**Status:** Unresolved source conflict; current-behavior tests only.

**Conflict:** The FAQ gives the attacker less Street Cred both before and during React, yet permits Blocker. The printed ability prevents blocking in that situation.

Sources: [card](https://cyberpunktcg.com/cards/mt0d12-flathead); [rules](https://cyberpunktcg.com/comprehensive-rules).

**Official sources:**

- [MT0D12 Flathead](https://cyberpunktcg.com/cards/mt0d12-flathead) — `4ab27f37-6192-43a3-97eb-cf81060bb6d3`

**Unit tests:**

- [packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts](../packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts) — mt0d12-flathead FAQ 2
- [packages/engine/src/cards/units/mt0d12-flathead.test.ts](../packages/engine/src/cards/units/mt0d12-flathead.test.ts) — can't be blocked while friendly Street Cred is less than a Rival's

<a id="faq-63f515ca-17b9-40ee-83ae-30abb4404bb4"></a>

## Muamar Reyes: El Capitán

**Question:** When you are resolving the [Call] effect of Muamar Reyes, can you choose "A friendly Unit can't be defeated in a fight this turn." even if there are no friendly Units?

**Answer:** Yes. - There will be no Units to choose from at the time of resolution, and you will do as much as you can when resolving the effect.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Muamar Reyes: El Capitán](https://cyberpunktcg.com/cards/muamar-reyes-el-capita-n) — `63f515ca-17b9-40ee-83ae-30abb4404bb4`

**Unit tests:**

- [packages/engine/src/cards/legends/muamar-reyes-el-capitan.test.ts](../packages/engine/src/cards/legends/muamar-reyes-el-capitan.test.ts) — may choose protection with no friendly Unit and resolves as much as possible

<a id="faq-329babc2-5aa7-40ee-a760-126d86bdc2c5"></a>

## Muamar Reyes: El Capitán

**Question:** Does "A friendly Unit can't be defeated in a fight this turn." count for each time that Unit is in a fight this turn?

**Answer:** Yes.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Muamar Reyes: El Capitán](https://cyberpunktcg.com/cards/muamar-reyes-el-capita-n) — `329babc2-5aa7-40ee-a760-126d86bdc2c5`

**Unit tests:**

- [packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts](../packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts) — muamar-reyes-el-capita-n FAQ 2

<a id="faq-c155d52c-a1ee-42f6-8698-13721cb2b6b9"></a>

## Muamar Reyes: El Capitán

**Question:** If a Unit can't be defeated in a fight, can it still lose?

**Answer:** Yes.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Muamar Reyes: El Capitán](https://cyberpunktcg.com/cards/muamar-reyes-el-capita-n) — `c155d52c-a1ee-42f6-8698-13721cb2b6b9`

**Unit tests:**

- [packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts](../packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts) — muamar-reyes-el-capita-n FAQ 3

<a id="faq-58c1eb56-21db-410b-842a-b06c4e931848"></a>

## Muamar Reyes: El Capitán

**Question:** Will Muamar Reyes's effect, "A friendly Unit can't be defeated in a fight this turn," keep a friendly Unit from being defeated by an effect in the Fight step?

**Answer:** No.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Muamar Reyes: El Capitán](https://cyberpunktcg.com/cards/muamar-reyes-el-capita-n) — `58c1eb56-21db-410b-842a-b06c4e931848`

**Unit tests:**

- [packages/engine/tests/comprehensive-rules/retail-card-faq.test.ts](../packages/engine/tests/comprehensive-rules/retail-card-faq.test.ts) — Muamar protects against losing a fight but not a defeat effect in that fight

<a id="faq-526169c5-08ff-4dfe-9690-c385754b658c"></a>

## Nadia: Fighting Through Grief

**Question:** If you played Nadia this turn while you controlled more Gigs than your rival, and during the same turn your rival now controls more Gigs than you, can you declare an attack with Nadia?

**Answer:** Yes.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Nadia: Fighting Through Grief](https://cyberpunktcg.com/cards/nadia-fighting-through-grief) — `526169c5-08ff-4dfe-9690-c385754b658c`

**Unit tests:**

- [packages/engine/tests/comprehensive-rules/retail-card-faq.test.ts](../packages/engine/tests/comprehensive-rules/retail-card-faq.test.ts) — Nadia can attack after the Rival overtakes her in Gigs

<a id="faq-44cc0af1-c683-4dd4-882e-7eefd4c443b3"></a>

## NetWatch Netdriver

**Question:** When a friendly Unit equipped with a NetWatch Netdriver is spent when declaring an attack, can you resolve the NetWatch Netdriver's triggered effect before the React step and before the attack ends?

**Answer:** Yes.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [NetWatch Netdriver](https://cyberpunktcg.com/cards/netwatch-netdriver) — `44cc0af1-c683-4dd4-882e-7eefd4c443b3`

**Unit tests:**

- [packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts](../packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts) — netwatch-netdriver FAQ 1

<a id="faq-e7efa410-6ebf-4195-9e8e-8a31a00f20b2"></a>

## NetWatch Netdriver

**Question:** When you spend a friendly Unit with the [ATTACK]  keyword to declare an attack while equipped with NetWatch Netdriver, both effects trigger at the same time. Can you choose the order in which to resolve the two now-pending effects??

**Answer:** Yes.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [NetWatch Netdriver](https://cyberpunktcg.com/cards/netwatch-netdriver) — `e7efa410-6ebf-4195-9e8e-8a31a00f20b2`

**Unit tests:**

- [packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts](../packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts) — netwatch-netdriver FAQ 2 (spend first)
- [packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts](../packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts) — netwatch-netdriver FAQ 2 (attack first)

<a id="faq-6a903897-b1e2-486f-835e-3c702fcbe77c"></a>

## NetWatch Netdriver

**Question:** When you choose to activate the [Spend Icon:] on a friendly Unit or Legend, the equipped NetWatch Netdriver's effect will trigger. Can you resolve the now pending NetWatch Netdriver effect before the activated [Spend Icon:] effect?

**Answer:** No.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [NetWatch Netdriver](https://cyberpunktcg.com/cards/netwatch-netdriver) — `6a903897-b1e2-486f-835e-3c702fcbe77c`

**Unit tests:**

- [packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts](../packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts) — netwatch-netdriver FAQ 3

<a id="faq-52e98457-4afa-4996-972b-5ec373a331c5"></a>

## NetWatch Netdriver

**Question:** When paying the cost to play a card or activate an effect, you spend a friendly face-up Legend, triggering the effect of the equipped NetWatch Netdriver. Can you resolve the now-pending NetWatch Netdriver effect before you finish resolving the activated Program?

**Answer:** No.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [NetWatch Netdriver](https://cyberpunktcg.com/cards/netwatch-netdriver) — `52e98457-4afa-4996-972b-5ec373a331c5`

**Unit tests:**

- [packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts](../packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts) — netwatch-netdriver FAQ 4

<a id="faq-d1fecc2d-4186-438c-9de7-de02184f0ad7"></a>

## Nocturne OP55 N1

**Question:** When is the fixer area empty?

**Answer:** When you no longer have a d4, d6, d8, d10, d12 or d20 in the fixer area.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Nocturne OP55 N1](https://cyberpunktcg.com/cards/nocturne-op55-n1) — `d1fecc2d-4186-438c-9de7-de02184f0ad7`

**Unit tests:**

- [packages/engine/src/cards/programs/nocturne-op55-n1.test.ts](../packages/engine/src/cards/programs/nocturne-op55-n1.test.ts) — replaces its play cost with 1 €$ when the fixer area is empty
- [packages/engine/src/cards/programs/nocturne-op55-n1.test.ts](../packages/engine/src/cards/programs/nocturne-op55-n1.test.ts) — keeps its printed 3 €$ cost while the fixer still has dice

<a id="faq-d9d3bf9e-e13a-4a19-9220-7fcc74e47eae"></a>

## Nocturne OP55 N1

**Question:** When choosing an effect, can you select "A Unit can't attack until your next turn" even if there are no Units in the Field?

**Answer:** Yes.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Nocturne OP55 N1](https://cyberpunktcg.com/cards/nocturne-op55-n1) — `d9d3bf9e-e13a-4a19-9220-7fcc74e47eae`

**Unit tests:**

- [packages/engine/src/cards/programs/nocturne-op55-n1.test.ts](../packages/engine/src/cards/programs/nocturne-op55-n1.test.ts) — keeps all three printed modes available even when no nested target currently exists

<a id="faq-0bba2dd4-1887-48bc-a577-9411b1081a64"></a>

## Nocturne OP55 N1

**Question:** If your fixer area is empty, can you play this Program for 3 €$ instead of 1 €$?

**Answer:** No.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Nocturne OP55 N1](https://cyberpunktcg.com/cards/nocturne-op55-n1) — `0bba2dd4-1887-48bc-a577-9411b1081a64`

**Unit tests:**

- [packages/engine/src/cards/programs/nocturne-op55-n1.test.ts](../packages/engine/src/cards/programs/nocturne-op55-n1.test.ts) — replaces its play cost with 1 €$ when the fixer area is empty

<a id="faq-b91fa741-e2c0-4974-8663-74d7f661d3e3"></a>

## Offduty Malfini

**Question:** When resolving the [Play] effect, will this Unit be spent even if there is no rival Unit?

**Answer:** Yes.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Offduty Malfini](https://cyberpunktcg.com/cards/offduty-malfini) — `b91fa741-e2c0-4974-8663-74d7f661d3e3`

**Unit tests:**

- [packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts](../packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts) — offduty-malfini FAQ 1

<a id="faq-3aec4fa6-6b30-466a-a4a8-7449ce7ab078"></a>

## Over the Edge

**Question:** When resolving this effect, can you defeat a Unit with 0 power without a friendly d20?

**Answer:** No.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Over the Edge](https://cyberpunktcg.com/cards/over-the-edge) — `3aec4fa6-6b30-466a-a4a8-7449ce7ab078`

**Unit tests:**

- [packages/engine/src/cards/programs/over-the-edge.test.ts](../packages/engine/src/cards/programs/over-the-edge.test.ts) — ignores a rival d20 and resolves with no target when no friendly d20 exists

<a id="faq-6b61f796-5665-4ae0-bb6a-4b607cb20b28"></a>

## Over the Edge

**Question:** Can you defeat a friendly Unit with this Program's effect?

**Answer:** Yes.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Over the Edge](https://cyberpunktcg.com/cards/over-the-edge) — `6b61f796-5665-4ae0-bb6a-4b607cb20b28`

**Unit tests:**

- [packages/engine/src/cards/programs/over-the-edge.test.ts](../packages/engine/src/cards/programs/over-the-edge.test.ts) — pays 3 and offers friendly and rival Units at or below the friendly d20 value

<a id="faq-00b41165-2bad-41c3-8a4a-be0c6747f4d7"></a>

## Over the Edge

**Question:** If you don't control a friendly d20, can you play Over the Edge?

**Answer:** Yes.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Over the Edge](https://cyberpunktcg.com/cards/over-the-edge) — `00b41165-2bad-41c3-8a4a-be0c6747f4d7`

**Unit tests:**

- [packages/engine/src/cards/programs/over-the-edge.test.ts](../packages/engine/src/cards/programs/over-the-edge.test.ts) — ignores a rival d20 and resolves with no target when no friendly d20 exists

<a id="faq-995ef005-e877-4ffd-9fb4-2ac61ab90889"></a>

## Over the Edge

**Question:** Is a d20 in your Fixer area a friendly Gig?

**Answer:** No.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Over the Edge](https://cyberpunktcg.com/cards/over-the-edge) — `995ef005-e877-4ffd-9fb4-2ac61ab90889`

**Unit tests:**

- [packages/engine/tests/comprehensive-rules/retail-card-faq.test.ts](../packages/engine/tests/comprehensive-rules/retail-card-faq.test.ts) — Over the Edge cannot use a d20 still in the Fixer area

<a id="faq-7f11608a-92cf-4b9f-a3b0-9d170ef231c7"></a>

## Overwatch: Panam's Gift

**Question:** Can you activate the [Spend Icon:] effect even if your hand is empty?

**Answer:** Yes.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Overwatch: Panam's Gift](https://cyberpunktcg.com/cards/overwatch-panam-s-gift) — `7f11608a-92cf-4b9f-a3b0-9d170ef231c7`

**Unit tests:**

- [packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts](../packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts) — overwatch-panam-s-gift FAQ 1

<a id="faq-5514dcc7-6fee-4f37-8049-922a23664c21"></a>

## Overwatch: Panam's Gift

**Question:** If an equipped Zetatech Faceplate is triggered and goes into pending when you activate the [Quick] 1 €$ [Spend Icon:] effect. When you resolve the [Spend Icon:] effect, you move the Zetatech Faceplate to another Unit; can you resolve the pending effect from the Zetatech Faceplate?

**Answer:** Yes. The effect went into pending from the Unit the Zetatech Faceplate was equipped with before it was moved, and the Unit will resolve the effect from the Zetatech Faceplate even if it is no longer equipped.

**Status:** Unresolved source conflict; current-behavior tests only.

**Conflict:** The FAQ describes moving Zetatech Faceplate when Overwatch resolves. Overwatch discards a card and defeats a Unit. Panam Palmer: Nomad Cavalry has the Gear movement effect.

Sources: [card](https://cyberpunktcg.com/cards/overwatch-panam-s-gift); [rules](https://cyberpunktcg.com/comprehensive-rules).

**Official sources:**

- [Overwatch: Panam's Gift](https://cyberpunktcg.com/cards/overwatch-panam-s-gift) — `5514dcc7-6fee-4f37-8049-922a23664c21`

**Unit tests:**

- [packages/engine/tests/comprehensive-rules/retail-card-faq.test.ts](../packages/engine/tests/comprehensive-rules/retail-card-faq.test.ts) — Zetatech Faceplate still adjusts a Gig after Panam moves it off its spent host
- [packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts](../packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts) — overwatch-panam-s-gift FAQ 1

<a id="faq-933f4b48-5e65-48a8-97ba-3a2e255a8b7d"></a>

## Pacifica Netrunner

**Question:** When resolving the [Play] effect, do you choose a rival Unit already in the Field area?

**Answer:** Yes.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Pacifica Netrunner](https://cyberpunktcg.com/cards/pacifica-netrunner) — `933f4b48-5e65-48a8-97ba-3a2e255a8b7d`

**Unit tests:**

- [packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts](../packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts) — pacifica-netrunner FAQ 1

<a id="faq-2376d51c-ae2c-4eb6-aed9-d25a05d56e09"></a>

## Padre: Man of the Cross

**Question:** When resolving Padre's [Call] effect, can you choose "Spend a rival Unit" even if there are no rival Units?

**Answer:** Yes.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Padre: Man of the Cross](https://cyberpunktcg.com/cards/padre-man-of-the-cross) — `2376d51c-ae2c-4eb6-aed9-d25a05d56e09`

**Unit tests:**

- [packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts](../packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts) — padre-man-of-the-cross FAQ 1

<a id="faq-afa9a2eb-1766-49c4-95d5-2c1673aae7dd"></a>

## Padre: Man of the Cross

**Question:** Can you activate the [Spend Icon:] effect even if all Gigs are the same value?

**Answer:** Yes.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Padre: Man of the Cross](https://cyberpunktcg.com/cards/padre-man-of-the-cross) — `afa9a2eb-1766-49c4-95d5-2c1673aae7dd`

**Unit tests:**

- [packages/engine/src/cards/legends/padre-man-of-the-cross.test.ts](../packages/engine/src/cards/legends/padre-man-of-the-cross.test.ts) — allows a same-value pair, spends Padre, and leaves the Gig unchanged

<a id="faq-097a8261-ba28-407e-9f81-1cf59c8e995b"></a>

## Panam Palmer: Nomad Cavalry

**Question:** When resolving the [Spend Icon:] effect, can you move a Gear from this Legend to an unequipped friendly Unit in the ready position?

**Answer:** Yes.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Panam Palmer: Nomad Cavalry](https://cyberpunktcg.com/cards/panam-palmer-nomad-cavalry) — `097a8261-ba28-407e-9f81-1cf59c8e995b`

**Unit tests:**

- [packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts](../packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts) — panam-palmer-nomad-cavalry FAQ 1

<a id="faq-5c29eb76-b653-47e4-a7c5-ad38e770890c"></a>

## Panam Palmer: Nomad Cavalry

**Question:** For the second effect,  do I need both Units and Legends equipped?

**Answer:** No, a combination of any 5 equipped Units and equipped Legends satisfies the condition.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Panam Palmer: Nomad Cavalry](https://cyberpunktcg.com/cards/panam-palmer-nomad-cavalry) — `5c29eb76-b653-47e4-a7c5-ad38e770890c`

**Unit tests:**

- [packages/engine/src/cards/legends/panam-palmer-nomad-cavalry.test.ts](../packages/engine/src/cards/legends/panam-palmer-nomad-cavalry.test.ts) — at exactly five equipped friendly Units and Legends, readies all five at end of turn

<a id="faq-eb1edc97-4acc-49ca-b9e7-8c07cb28e1d9"></a>

## Panam Palmer: Strength Through Family

**Question:** If you've already called a Legend this turn and then play Panam Palmer, can you call a Legend again for free this turn?

**Answer:** No.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Panam Palmer: Strength Through Family](https://cyberpunktcg.com/cards/panam-palmer-strength-through-family) — `eb1edc97-4acc-49ca-b9e7-8c07cb28e1d9`

**Unit tests:**

- [packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts](../packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts) — panam-palmer-strength-through-family FAQ 1

<a id="faq-f8a56ec8-e7a1-401b-af72-95415aa2a792"></a>

## Panam Palmer: Strength Through Family

**Question:** When resolving the [Attack] effect, do you count all friendly face-up Legends in the field and the Legends area?

**Answer:** Yes.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Panam Palmer: Strength Through Family](https://cyberpunktcg.com/cards/panam-palmer-strength-through-family) — `f8a56ec8-e7a1-401b-af72-95415aa2a792`

**Unit tests:**

- [packages/engine/src/cards/units/panam-palmer-strength-through-family.test.ts](../packages/engine/src/cards/units/panam-palmer-strength-through-family.test.ts) — on Attack discards exactly 1 then draws for friendly face-up Legends in both valid areas

<a id="faq-070c816a-ea6e-43b6-9408-cf976ef42dac"></a>

## Peace Offering

**Question:** When you choose a Gig's value to set, does it have to be part of the value pair you control to draw 1?

**Answer:** No.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Peace Offering](https://cyberpunktcg.com/cards/peace-offering) — `070c816a-ea6e-43b6-9408-cf976ef42dac`

**Unit tests:**

- [packages/engine/src/cards/programs/peace-offering.test.ts](../packages/engine/src/cards/programs/peace-offering.test.ts) — may decline the copy and still performs the following value-pair draw
- [packages/engine/src/cards/programs/peace-offering.test.ts](../packages/engine/src/cards/programs/peace-offering.test.ts) — allows selecting an invalid target and still draws from an existing friendly pair

<a id="faq-42eac469-1258-4d90-ae2a-59f9459c5bae"></a>

## Peace Offering

**Question:** Can you play this Program even if you cannot set a Gig to another's value?

**Answer:** Yes.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Peace Offering](https://cyberpunktcg.com/cards/peace-offering) — `42eac469-1258-4d90-ae2a-59f9459c5bae`

**Unit tests:**

- [packages/engine/tests/comprehensive-rules/retail-card-faq.test.ts](../packages/engine/tests/comprehensive-rules/retail-card-faq.test.ts) — peace-offering resolves on an empty board without a target

<a id="faq-1f2d750b-a776-4d1c-bc79-a4621ab2cf0d"></a>

## Pepe Najarro: Working Doubles

**Question:** What is a value-pair?

**Answer:** A value-pair is 2 dice with the same value in the same Gig area.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Pepe Najarro: Working Doubles](https://cyberpunktcg.com/cards/pepe-najarro-working-doubles) — `1f2d750b-a776-4d1c-bc79-a4621ab2cf0d`

**Unit tests:**

- [packages/engine/src/cards/units/pepe-najarro-working-doubles.test.ts](../packages/engine/src/cards/units/pepe-najarro-working-doubles.test.ts) — with a value-pair offers exactly the spent face-up MERC Legends
- [packages/engine/src/cards/units/pepe-najarro-working-doubles.test.ts](../packages/engine/src/cards/units/pepe-najarro-working-doubles.test.ts) — does not trigger the ready choice without a friendly value-pair

<a id="faq-ae31fcd3-d3db-4bbe-b099-2a07cc0ba270"></a>

## Placide: Voodoo Sentinel

**Question:** When resolving the [Play] or [Attack] effects, can you choose to discard 1 Program if there are no rival Units in the Field area?

**Answer:** Yes.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Placide: Voodoo Sentinel](https://cyberpunktcg.com/cards/placide-voodoo-sentinel) — `ae31fcd3-d3db-4bbe-b099-2a07cc0ba270`

**Unit tests:**

- [packages/engine/src/cards/units/placide-voodoo-sentinel.test.ts](../packages/engine/src/cards/units/placide-voodoo-sentinel.test.ts) — may discard a Program even when there is no rival Unit to bottom-deck

<a id="faq-29b8e233-81e1-4660-9df8-eb9002af9562"></a>

## Pyramid Song

**Question:** When choosing both effects, can you choose the order in which you do them?

**Answer:** No.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Pyramid Song](https://cyberpunktcg.com/cards/pyramid-song) — `29b8e233-81e1-4660-9df8-eb9002af9562`

**Unit tests:**

- [packages/engine/src/cards/programs/pyramid-song.test.ts](../packages/engine/src/cards/programs/pyramid-song.test.ts) — both path continues after the first target prompt (power-down then bottom-deck)

<a id="faq-e18d31dd-7ee1-4494-8098-a72db45bfa2d"></a>

## Reboot Optics

**Question:** If Reboot Optics protects your Unit from being defeated in a fight, will it still lose?

**Answer:** Yes.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Reboot Optics](https://cyberpunktcg.com/cards/reboot-optics) — `e18d31dd-7ee1-4494-8098-a72db45bfa2d`

**Unit tests:**

- [packages/engine/src/cards/programs/reboot-optics.test.ts](../packages/engine/src/cards/programs/reboot-optics.test.ts) — protects the friendly attacker when a stronger rival defender fights

<a id="faq-06f40e31-2d2e-46d4-bfab-7670da4c189c"></a>

## Riot Shield

**Question:** Does the effect of Riot Shield force my Rival to activate [Go Solo] on their turn if they can?

**Answer:** No.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Riot Shield](https://cyberpunktcg.com/cards/riot-shield) — `06f40e31-2d2e-46d4-bfab-7670da4c189c`

**Unit tests:**

- [packages/engine/src/cards/gear/riot-shield.test.ts](../packages/engine/src/cards/gear/riot-shield.test.ts) — registers a rival Go Solo cost increase while attached
- [packages/engine/src/cards/gear/riot-shield.test.ts](../packages/engine/src/cards/gear/riot-shield.test.ts) — lets a rival Go Solo once they pay the +2 €$ (the legend funds 1 itself, 6 eddies cover the rest)
- [packages/engine/src/cards/gear/riot-shield.test.ts](../packages/engine/src/cards/gear/riot-shield.test.ts) — rejects a rival Go Solo when only the printed base cost is available
- [packages/engine/tests/comprehensive-rules/retail-card-faq.test.ts](../packages/engine/tests/comprehensive-rules/retail-card-faq.test.ts) — Riot Shield does not force the Rival to Go Solo despite enough Eddies

<a id="faq-7b34456c-7332-4134-9650-5864aee59890"></a>

## Rita Wheeler: No Stupid Questions

**Question:** When resolving the second effect of Rita Wheeler. If there are no cards left in your deck will you have to draw 1 and then lose the game?

**Answer:** Yes.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Rita Wheeler: No Stupid Questions](https://cyberpunktcg.com/cards/rita-wheeler-no-stupid-questions) — `7b34456c-7332-4134-9650-5864aee59890`

**Unit tests:**

- [packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts](../packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts) — rita-wheeler-no-stupid-questions FAQ 1

<a id="faq-88707f62-0eaf-4383-9304-c28a50c995e3"></a>

## River Ward: Detective on the Hunt

**Question:** Can you activate the [QUICK][Spend Icon:] effect on River Ward and fail to play a Gear from your hand?

**Answer:** Yes.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [River Ward: Detective on the Hunt](https://cyberpunktcg.com/cards/river-ward-detective-on-the-hunt) — `88707f62-0eaf-4383-9304-c28a50c995e3`

**Unit tests:**

- [packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts](../packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts) — river-ward-detective-on-the-hunt FAQ 1

<a id="faq-81489d83-54af-42d9-a5b3-8eb4e5399ae6"></a>

## River Ward: Detective on the Hunt

**Question:** When you play a Gear with cost 2 or less from your hand for free. Does it have to be played to this Legend?

**Answer:** No.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [River Ward: Detective on the Hunt](https://cyberpunktcg.com/cards/river-ward-detective-on-the-hunt) — `81489d83-54af-42d9-a5b3-8eb4e5399ae6`

**Unit tests:**

- [packages/engine/src/cards/legends/river-ward-detective-on-the-hunt.test.ts](../packages/engine/src/cards/legends/river-ward-detective-on-the-hunt.test.ts) — can equip a cheap Gear from hand to a friendly face-up Legend

<a id="faq-a6ed37cc-f3f9-42e6-8246-0edf668b0bc5"></a>

## River Ward: Detective on the Hunt

**Question:** When resolving River Ward's second effect, do you have to trash 1?

**Answer:** Yes.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [River Ward: Detective on the Hunt](https://cyberpunktcg.com/cards/river-ward-detective-on-the-hunt) — `a6ed37cc-f3f9-42e6-8246-0edf668b0bc5`

**Unit tests:**

- [packages/engine/src/cards/legends/river-ward-detective-on-the-hunt.test.ts](../packages/engine/src/cards/legends/river-ward-detective-on-the-hunt.test.ts) — triggers from an equipped friendly Unit using the defeated event-time attached state

<a id="faq-28a594b5-9188-4f9b-9d3d-8e0100d6ce5e"></a>

## River Ward: Detective on the Hunt

**Question:** When resolving the second effect of River Ward, will you put the card that wasn't trashed back on top of your deck?

**Answer:** Yes.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [River Ward: Detective on the Hunt](https://cyberpunktcg.com/cards/river-ward-detective-on-the-hunt) — `28a594b5-9188-4f9b-9d3d-8e0100d6ce5e`

**Unit tests:**

- [packages/engine/src/cards/legends/river-ward-detective-on-the-hunt.test.ts](../packages/engine/src/cards/legends/river-ward-detective-on-the-hunt.test.ts) — triggers from an equipped friendly Unit using the defeated event-time attached state

<a id="faq-e4837808-b775-4bbb-8e98-6c5c8441324e"></a>

## Rogue Amendiares: Preem Solo

**Question:** When you steal a gig with Rogue Amendiares, does the second effect trigger?

**Answer:** Yes.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Rogue Amendiares: Preem Solo](https://cyberpunktcg.com/cards/rogue-amendiares-preem-solo) — `e4837808-b775-4bbb-8e98-6c5c8441324e`

**Unit tests:**

- [packages/engine/tests/comprehensive-rules/retail-card-faq.test.ts](../packages/engine/tests/comprehensive-rules/retail-card-faq.test.ts) — Rogue Preem Solo triggers on the Gig she steals herself

<a id="faq-c66b9c47-a74d-4293-89ae-3d04bbb5bf92"></a>

## Rogue Amendiares: Preem Solo

**Question:** When Rogue Amendiares is face-up in your Legends area and you steal a gig with a friendly Legend. Will you trigger Rogue Amendiares' second effect?

**Answer:** Yes.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Rogue Amendiares: Preem Solo](https://cyberpunktcg.com/cards/rogue-amendiares-preem-solo) — `c66b9c47-a74d-4293-89ae-3d04bbb5bf92`

**Unit tests:**

- [packages/engine/src/cards/legends/rogue-amendiares-preem-solo.test.ts](../packages/engine/src/cards/legends/rogue-amendiares-preem-solo.test.ts) — draws 1 when a friendly Legend steals an even Gig
- [packages/engine/src/cards/legends/rogue-amendiares-preem-solo.test.ts](../packages/engine/src/cards/legends/rogue-amendiares-preem-solo.test.ts) — makes a Rival discard 1 when a friendly Legend steals an odd Gig

<a id="faq-b0f84fb0-46ee-4b99-ba25-565731cebbc8"></a>

## Rogue Amendiares: Preem Solo / Royce: Psycho on the Edge

**Question:** What happens to a Gear equipped to a Legend when the Legend is defeated?

**Answer:** When a Legend leaves the field or the legend's area, its equipped Gear follows the Legend to that new area; Gear cannot be equipped in the trash. So, when you remove the Legend from play, the Gear remains in the trash.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Rogue Amendiares: Preem Solo](https://cyberpunktcg.com/cards/rogue-amendiares-preem-solo) — `b0f84fb0-46ee-4b99-ba25-565731cebbc8`
- [Royce: Psycho on the Edge](https://cyberpunktcg.com/cards/royce-psycho-on-the-edge) — `903ccbd0-d2d9-46e0-9ffc-cd5ebddef04a`

**Unit tests:**

- [packages/engine/tests/comprehensive-rules/retail-card-faq.test.ts](../packages/engine/tests/comprehensive-rules/retail-card-faq.test.ts) — rogue-amendiares-preem-solo leaves equipped Gear in the trash when defeated (Rogue Amendiares: Preem Solo)
- [packages/engine/tests/comprehensive-rules/retail-card-faq.test.ts](../packages/engine/tests/comprehensive-rules/retail-card-faq.test.ts) — royce-psycho-on-the-edge leaves equipped Gear in the trash when defeated (Royce: Psycho on the Edge)

<a id="faq-9ce8258b-6b6a-4157-9054-7923068292d5"></a>

## Rogue Amendiares: Queen of the Afterlife

**Question:** If you play Rogue Amendiares on your rival's turn during the React step. Will you be able to activate the [QUICK] 2 €$, [SPEND ICON:] effect this turn?

**Answer:** No.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Rogue Amendiares: Queen of the Afterlife](https://cyberpunktcg.com/cards/rogue-amendiares-queen-of-the-afterlife) — `9ce8258b-6b6a-4157-9054-7923068292d5`

**Unit tests:**

- [packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts](../packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts) — rogue-amendiares-queen-of-the-afterlife FAQ 1

<a id="faq-587d8011-4472-47ec-a36a-bfaea64d61da"></a>

## Rogue Amendiares: Queen of the Afterlife

**Question:** If a friendly Unit steals a Gig with a value less than its power for the first time this turn, and then you play Rogue Amendiares to the field area. Then, if another friendly Unit steals a Gig with a value lower than its power, will you trigger Rogue Amendiares' first effect?

**Answer:** No.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Rogue Amendiares: Queen of the Afterlife](https://cyberpunktcg.com/cards/rogue-amendiares-queen-of-the-afterlife) — `587d8011-4472-47ec-a36a-bfaea64d61da`

**Unit tests:**

- [packages/engine/tests/comprehensive-rules/retail-card-faq.test.ts](../packages/engine/tests/comprehensive-rules/retail-card-faq.test.ts) — Rogue cannot ready Eddies for a second qualifying steal (late entry)
- [packages/engine/tests/comprehensive-rules/retail-card-faq.test.ts](../packages/engine/tests/comprehensive-rules/retail-card-faq.test.ts) — Saul's attacking bonus counts for Rogue even after the attacker and the Gig change

<a id="faq-30697bfe-be0f-4a0a-8de4-09f71eb30bbe"></a>

## Rogue Amendiares: Queen of the Afterlife

**Question:** The first effect of Rogue Amendiares has already resolved this turn from another friendly Unit stealing a Gig with value less than its power. If another friendly Unit steals a Gig with value less than its power this turn, will the first effect of Rogue Amendiares trigger again?

**Answer:** No.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Rogue Amendiares: Queen of the Afterlife](https://cyberpunktcg.com/cards/rogue-amendiares-queen-of-the-afterlife) — `30697bfe-be0f-4a0a-8de4-09f71eb30bbe`

**Unit tests:**

- [packages/engine/tests/comprehensive-rules/retail-card-faq.test.ts](../packages/engine/tests/comprehensive-rules/retail-card-faq.test.ts) — Rogue cannot ready Eddies for a second qualifying steal (same copy)

<a id="faq-8d449d55-52c2-4586-ae43-1f796902a3fa"></a>

## Rogue Amendiares: Queen of the Afterlife

**Question:** During this turn, you've already resolved the first effect of a friendly Rogue Amendiares, Queen of the Afterlife, in play; then you play another Rogue Amendiares. If another friendly Unit steals a Gig with a value less than its power this turn, will it trigger the effect of the Rogue Amendiares you played this turn?

**Answer:** No. - The first effect of Rogue Amendiares triggers only on "The first time another friendly Unit steals a Gig with value less than its power each turn"; any other time this turn would be the second time, and so forth.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Rogue Amendiares: Queen of the Afterlife](https://cyberpunktcg.com/cards/rogue-amendiares-queen-of-the-afterlife) — `8d449d55-52c2-4586-ae43-1f796902a3fa`

**Unit tests:**

- [packages/engine/tests/comprehensive-rules/retail-card-faq.test.ts](../packages/engine/tests/comprehensive-rules/retail-card-faq.test.ts) — Rogue cannot ready Eddies for a second qualifying steal (second copy)

<a id="faq-506cd2e9-d647-404d-a713-14e340241fcc"></a>

## Royce: Don't Call Me Simon

**Question:** When you resolve the [Play] effect, do you have to defeat a rival Unit if there is a valid target?

**Answer:** Yes.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Royce: Don't Call Me Simon](https://cyberpunktcg.com/cards/royce-don-t-call-me-simon) — `506cd2e9-d647-404d-a713-14e340241fcc`

**Unit tests:**

- [packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts](../packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts) — royce-don-t-call-me-simon FAQ 1

<a id="faq-3ae8916f-514c-47dd-b078-a5844f21277d"></a>

## Royce: Don't Call Me Simon

**Question:** If a rival Unit's base power of 4 has been lowered by -2 through an effect. Can you defeat that rival Unit with Royce's [Play] effect?

**Answer:** Yes.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Royce: Don't Call Me Simon](https://cyberpunktcg.com/cards/royce-don-t-call-me-simon) — `3ae8916f-514c-47dd-b078-a5844f21277d`

**Unit tests:**

- [packages/engine/src/cards/units/royce-don-t-call-me-simon.test.ts](../packages/engine/src/cards/units/royce-don-t-call-me-simon.test.ts) — uses the power-2 threshold at equal Street Cred and effective power
- [packages/engine/src/cards/units/royce-don-t-call-me-simon.test.ts](../packages/engine/src/cards/units/royce-don-t-call-me-simon.test.ts) — offers only rival Units and uses their effective rather than printed power

<a id="faq-4c90424e-2603-4927-8bbd-067de4332a36"></a>

## Royce: Psycho on the Edge

**Question:** Can you equip a Gear to your face-up Royce in the Legends area?

**Answer:** Yes.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Royce: Psycho on the Edge](https://cyberpunktcg.com/cards/royce-psycho-on-the-edge) — `4c90424e-2603-4927-8bbd-067de4332a36`

**Unit tests:**

- [packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts](../packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts) — royce-psycho-on-the-edge FAQ 1

<a id="faq-46c436af-2ee0-4b1a-b7d5-03df43ed5203"></a>

## Royce: Psycho on the Edge

**Question:** During your turn, will your Royce have +2 power for each of its equipped while in the Legends area?

**Answer:** Yes.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Royce: Psycho on the Edge](https://cyberpunktcg.com/cards/royce-psycho-on-the-edge) — `46c436af-2ee0-4b1a-b7d5-03df43ed5203`

**Unit tests:**

- [packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts](../packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts) — royce-psycho-on-the-edge FAQ 1

<a id="faq-76746ab1-b325-427c-a8ca-499dcff97fb3"></a>

## Ruthless Lowlife

**Question:** If your Ruthless Lowlife has been given the effect "A rival Unit must attack next turn if it can," and there are no rival Units. Can your Ruthless Lowlife attack the rival Gig area?

**Answer:** No.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Ruthless Lowlife](https://cyberpunktcg.com/cards/ruthless-lowlife) — `76746ab1-b325-427c-a8ca-499dcff97fb3`

**Unit tests:**

- [packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts](../packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts) — ruthless-lowlife FAQ 1

<a id="faq-18318e94-6979-4623-9cf5-fee73924d728"></a>

## Saburo Arasaka: Stubborn Patriarch

**Question:** Do your friendly ARASAKA Units have +1 power during the Fight and Steal step when attacking?

**Answer:** Yes.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Saburo Arasaka: Stubborn Patriarch](https://cyberpunktcg.com/cards/saburo-arasaka-stubborn-patriarch) — `18318e94-6979-4623-9cf5-fee73924d728`

**Unit tests:**

- [packages/engine/src/cards/legends/saburo-arasaka-stubborn-patriarch.test.ts](../packages/engine/src/cards/legends/saburo-arasaka-stubborn-patriarch.test.ts) — gives a friendly Arasaka Unit +1 power while it attacks
- [packages/engine/src/cards/legends/saburo-arasaka-stubborn-patriarch.test.ts](../packages/engine/src/cards/legends/saburo-arasaka-stubborn-patriarch.test.ts) — crosses the 10-power breakpoint and steals exactly 2 Gigs

<a id="faq-6b38d8b1-470f-402a-aeca-024e1db97b4d"></a>

## Safety Override

**Question:** When you resolve the effect of Safety Override, do you need to choose a friendly Unit currently in the Field area?

**Answer:** Yes.

**Status:** Unresolved source conflict; current-behavior tests only.

**Conflict:** The FAQ requires choosing one Unit when played. Current retail text applies to the next friendly Unit that loses a fight, without choosing one on play.

Sources: [card](https://cyberpunktcg.com/cards/safety-override); [rules](https://cyberpunktcg.com/comprehensive-rules).

**Official sources:**

- [Safety Override](https://cyberpunktcg.com/cards/safety-override) — `6b38d8b1-470f-402a-aeca-024e1db97b4d`

**Unit tests:**

- [packages/engine/src/cards/programs/safety-override.test.ts](../packages/engine/src/cards/programs/safety-override.test.ts) — is consumed after one friendly loss (single use)

<a id="faq-b9a0ac9f-8d03-47e3-beb8-6f064cee49c0"></a>

## Safety Override

**Question:** When the Safety Override effect on a friendly Unit defeats an opposing Unit, will your friendly Unit still be defeated by losing the fight?

**Answer:** Yes.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Safety Override](https://cyberpunktcg.com/cards/safety-override) — `b9a0ac9f-8d03-47e3-beb8-6f064cee49c0`

**Unit tests:**

- [packages/engine/src/cards/programs/safety-override.test.ts](../packages/engine/src/cards/programs/safety-override.test.ts) — can be played as a QUICK reaction and defeats the rival attacker when the defender loses
- [packages/engine/src/cards/programs/safety-override.test.ts](../packages/engine/src/cards/programs/safety-override.test.ts) — defeats the opposing rival Unit when a friendly Unit loses a fight

<a id="faq-2507570b-3a3a-4c5e-bb34-451ebf248cc4"></a>

## Sandayu Oda: Hanako's Guardian

**Question:** Can this Unit attack ready Units with its effect?

**Answer:** No.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Sandayu Oda: Hanako's Guardian](https://cyberpunktcg.com/cards/sandayu-oda-hanako-s-guardian) — `2507570b-3a3a-4c5e-bb34-451ebf248cc4`

**Unit tests:**

- [packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts](../packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts) — sandayu-oda-hanako-s-guardian FAQ 1

<a id="faq-0ae5584d-2dcc-4dd3-811e-953c63363cf9"></a>

## Sandayu Oda: Hanako's Guardian

**Question:** Does "This Unit can attack rival Units the turn it's played" effect allow Oda to attack a ready rival Unit?

**Answer:** No. You still need to attack a spent rival Unit to make a valid attack.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Sandayu Oda: Hanako's Guardian](https://cyberpunktcg.com/cards/sandayu-oda-hanako-s-guardian) — `0ae5584d-2dcc-4dd3-811e-953c63363cf9`

**Unit tests:**

- [packages/engine/tests/comprehensive-rules/retail-card-faq.test.ts](../packages/engine/tests/comprehensive-rules/retail-card-faq.test.ts) — sandayu-oda-hanako-s-guardian grants no attack on a ready Unit

<a id="faq-66f0aa50-b90c-4bf0-9a02-ddfbec146375"></a>

## Sandevistan

**Question:** If Sandevistan is equipped to a friendly Unit or Legend that is spent at the end of your turn, will you have to ready that Unit or Legend when the effect from the Sandevistan resolves?

**Answer:** Yes.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Sandevistan](https://cyberpunktcg.com/cards/sandevistan) — `66f0aa50-b90c-4bf0-9a02-ddfbec146375`

**Unit tests:**

- [packages/engine/src/cards/gear/sandevistan.test.ts](../packages/engine/src/cards/gear/sandevistan.test.ts) — readies the equipped Unit host at the end of its controller's turn
- [packages/engine/src/cards/gear/sandevistan.test.ts](../packages/engine/src/cards/gear/sandevistan.test.ts) — readies an equipped face-up Legend at the end of its controller's turn

<a id="faq-8b665720-9bdc-47ee-8930-9e8b6f6d41ef"></a>

## Sasha Yakovleva: Won't Let You Down

**Question:** During the steal step of an attack, if Sasha has a power of 0, will Sasha be able to steal a Gig?

**Answer:** No.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Sasha Yakovleva: Won't Let You Down](https://cyberpunktcg.com/cards/sasha-yakovleva-won-t-let-you-down) — `8b665720-9bdc-47ee-8930-9e8b6f6d41ef`

**Unit tests:**

- [packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts](../packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts) — sasha-yakovleva-won-t-let-you-down FAQ 1

<a id="faq-f548eacd-802d-4101-b47c-36cf1155e1df"></a>

## Sasha Yakovleva: Won't Let You Down

**Question:** Will you be able to trigger and resolve the [Attack] effect before you declare a valid attack target with Sasha Yakovleva?

**Answer:** No.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Sasha Yakovleva: Won't Let You Down](https://cyberpunktcg.com/cards/sasha-yakovleva-won-t-let-you-down) — `f548eacd-802d-4101-b47c-36cf1155e1df`

**Unit tests:**

- [packages/engine/src/cards/legends/sasha-yakovleva-won-t-let-you-down.test.ts](../packages/engine/src/cards/legends/sasha-yakovleva-won-t-let-you-down.test.ts) — reveals and adds the top deck card when attacking, then gains power equal to its cost

<a id="faq-d9ad00b9-ab93-498f-a6fa-bab6d833d949"></a>

## Satori: Sword of Saburo

**Question:** Your Unit, equipped with Satori, loses a fight and is defeated, but the opposing Unit also loses and is defeated. Will the Satori effect still trigger because the opposing Unit also loses?

**Answer:** No.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Satori: Sword of Saburo](https://cyberpunktcg.com/cards/satori-sword-of-saburo) — `d9ad00b9-ab93-498f-a6fa-bab6d833d949`

**Unit tests:**

- [packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts](../packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts) — satori-sword-of-saburo FAQ 1

<a id="faq-8ba81187-0232-4320-b876-cae87a389ea5"></a>

## Satori: Sword of Saburo

**Question:** If a friendly Unit equipped with Satori wins a fight from an attack by a rival Unit. Will the Satori effect trigger when the equipped friendly Unit wins this fight?

**Answer:** Yes.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Satori: Sword of Saburo](https://cyberpunktcg.com/cards/satori-sword-of-saburo) — `8ba81187-0232-4320-b876-cae87a389ea5`

**Unit tests:**

- [packages/engine/src/cards/gear/satori-sword-of-saburo.test.ts](../packages/engine/src/cards/gear/satori-sword-of-saburo.test.ts) — draws 1 after the equipped defender wins a fight against a rival unit

<a id="faq-1f7a2ac5-b236-4b1c-9f4b-6e0b34441174"></a>

## Saul Bright: Stormrider

**Question:** Will other friendly Units have +2 power during the attack's fight and steal steps?

**Answer:** Yes.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Saul Bright: Stormrider](https://cyberpunktcg.com/cards/saul-bright-stormrider) — `1f7a2ac5-b236-4b1c-9f4b-6e0b34441174`

**Unit tests:**

- [packages/engine/src/cards/units/saul-bright-stormrider.test.ts](../packages/engine/src/cards/units/saul-bright-stormrider.test.ts) — buffs another friendly Unit only while it attacks and never buffs Saul himself
- [packages/engine/src/cards/units/saul-bright-stormrider.test.ts](../packages/engine/src/cards/units/saul-bright-stormrider.test.ts) — gives another friendly attacking Unit +2 power and readies up to 3 Units
- [packages/engine/tests/comprehensive-rules/retail-card-faq.test.ts](../packages/engine/tests/comprehensive-rules/retail-card-faq.test.ts) — Saul's attacking bonus counts for Rogue even after the attacker and the Gig change

<a id="faq-461379b1-06dd-4753-91b2-1fdabc5024e0"></a>

## Screw: Lovelorn Fool

**Question:** Will you have to add another Unit from your trash when resolving the [Defeated] effect?

**Answer:** Yes.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Screw: Lovelorn Fool](https://cyberpunktcg.com/cards/screw-lovelorn-fool) — `461379b1-06dd-4753-91b2-1fdabc5024e0`

**Unit tests:**

- [packages/engine/src/cards/units/screw-lovelorn-fool.test.ts](../packages/engine/src/cards/units/screw-lovelorn-fool.test.ts) — offers exactly one other friendly Unit, excluding non-Units and rival trash

<a id="faq-0db0dbe4-a10b-458b-9b5c-9e478b71c615"></a>

## Screw: Lovelorn Fool

**Question:** When you resolve the [Defeated] effect, can you add another Screw, Lovelorn Fool from your trash to your hand?

**Answer:** Yes.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Screw: Lovelorn Fool](https://cyberpunktcg.com/cards/screw-lovelorn-fool) — `0db0dbe4-a10b-458b-9b5c-9e478b71c615`

**Unit tests:**

- [packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts](../packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts) — screw-lovelorn-fool FAQ 2

<a id="faq-0d03437c-9149-4ee7-8006-7bb8fd044608"></a>

## Shattered Memories

**Question:** Will you be able to play this Program if either player has no cards in their hand?

**Answer:** Yes.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Shattered Memories](https://cyberpunktcg.com/cards/shattered-memories) — `0d03437c-9149-4ee7-8006-7bb8fd044608`

**Unit tests:**

- [packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts](../packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts) — shattered-memories FAQ 1

<a id="faq-9e6de445-d9cb-42cc-8e94-20c941da7cd9"></a>

## Sketchy Ripper

**Question:** When you search the top 3 cards of your deck with the [Attack] effect, can you choose not to reveal any cards, even if there is a valid target, and then bottom-deck them in a random order?

**Answer:** Yes.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Sketchy Ripper](https://cyberpunktcg.com/cards/sketchy-ripper) — `9e6de445-d9cb-42cc-8e94-20c941da7cd9`

**Unit tests:**

- [packages/engine/src/cards/units/sketchy-ripper.test.ts](../packages/engine/src/cards/units/sketchy-ripper.test.ts) — can choose no Gear and still resolves the attack trigger

<a id="faq-c41cdb0c-25d6-47ec-8c4c-5bb900a14b3e"></a>

## Swordwise Huscle

**Question:** If the [Attack] effect has finished resolving with this Unit at 3 power and then, during the attack, this Unit has 5+ power. Can you draw 1 from the effect?

**Answer:** No.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Swordwise Huscle](https://cyberpunktcg.com/cards/swordwise-huscle) — `c41cdb0c-25d6-47ec-8c4c-5bb900a14b3e`

**Unit tests:**

- [packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts](../packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts) — swordwise-huscle FAQ 1

<a id="faq-9f5fa425-bb0f-4f5f-908c-d56b67d14862"></a>

## Synapse Burnout

**Question:** When this friendly Unit is in a fight, does it have +1 power for each friendly face-up Legend in the Legends and Field area?

**Answer:** Yes.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Synapse Burnout](https://cyberpunktcg.com/cards/synapse-burnout) — `9f5fa425-bb0f-4f5f-908c-d56b67d14862`

**Unit tests:**

- [packages/engine/src/cards/programs/synapse-burnout.test.ts](../packages/engine/src/cards/programs/synapse-burnout.test.ts) — counts a friendly Legend that used Go Solo and is now on the field

<a id="faq-2a2b9c9f-1076-493c-aa0f-24a274fbf85a"></a>

## Synapse Burnout

**Question:** If you use this on a friendly face-up Legend that was played to the Field area, will that Legend get +1 while fighting rival Units this turn?

**Answer:** Yes.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Synapse Burnout](https://cyberpunktcg.com/cards/synapse-burnout) — `2a2b9c9f-1076-493c-aa0f-24a274fbf85a`

**Unit tests:**

- [packages/engine/src/cards/programs/synapse-burnout.test.ts](../packages/engine/src/cards/programs/synapse-burnout.test.ts) — lets a Go Solo Legend count itself when it receives the power bonus

<a id="faq-4e9fde1b-cbe0-4025-9a04-c61b13ecde02"></a>

## Take Control

**Question:** When a rival Unit attempts to steal a Gig through an effect, it steals 1 fewer Gig this turn while under the effect of Take Control.

**Answer:** Yes.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Take Control](https://cyberpunktcg.com/cards/take-control) — `4e9fde1b-cbe0-4025-9a04-c61b13ecde02`

**Unit tests:**

- [packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts](../packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts) — take-control FAQ 1

<a id="faq-b6be2042-7260-4c72-a7e0-0478c9cda9f9"></a>

## Take Control

**Question:** When a friendly Unit equipped with a Gorilla Arms at 9 power attempts to steal a Gig from an attack but can only steal 0 Gigs due to a rival's Take Control effect, will the equipped Gorilla Arms trigger off the Unit's attempt to steal the Gig?

**Answer:** No.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Take Control](https://cyberpunktcg.com/cards/take-control) — `b6be2042-7260-4c72-a7e0-0478c9cda9f9`

**Unit tests:**

- [packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts](../packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts) — take-control FAQ 2

<a id="faq-2110a5e9-a27c-42b5-b3e4-ca464f1d2dd0"></a>

## T-Bug: Amateur Philosopher

**Question:** Do you have to reveal the friendly face-down Legend you look at when resolving this Unit's [Defeated] effect?

**Answer:** No.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [T-Bug: Amateur Philosopher](https://cyberpunktcg.com/cards/t-bug-amateur-philosopher) — `2110a5e9-a27c-42b5-b3e4-ca464f1d2dd0`

**Unit tests:**

- [packages/engine/src/cards/units/t-bug-amateur-philosopher.test.ts](../packages/engine/src/cards/units/t-bug-amateur-philosopher.test.ts) — on defeat, may choose a friendly face-down Legend to Call for free (a/d)
- [packages/engine/src/cards/units/t-bug-amateur-philosopher.test.ts](../packages/engine/src/cards/units/t-bug-amateur-philosopher.test.ts) — if a Legend was already Called this turn, the free Call is skipped but lookAt still occurs (c)

<a id="faq-2a1bca2f-eaca-4418-baeb-96aab1b4e476"></a>

## T-Bug: Amateur Philosopher

**Question:** When resolving this Unit's [Defeated] effect, do you have to look at all your friendly face-down Legends?

**Answer:** Yes.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [T-Bug: Amateur Philosopher](https://cyberpunktcg.com/cards/t-bug-amateur-philosopher) — `2a1bca2f-eaca-4418-baeb-96aab1b4e476`

**Unit tests:**

- [packages/engine/src/cards/units/t-bug-amateur-philosopher.test.ts](../packages/engine/src/cards/units/t-bug-amateur-philosopher.test.ts) — if a Legend was already Called this turn, the free Call is skipped but lookAt still occurs (c)

<a id="faq-5ecbb33e-871b-40cd-bb66-6997a692e1a6"></a>

## Tetratronic Rippler

**Question:** When resolving the effect to search the top card of your deck. Is the card you're searching for still counted as part of the deck?

**Answer:** Yes.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Tetratronic Rippler](https://cyberpunktcg.com/cards/tetratronic-rippler) — `5ecbb33e-871b-40cd-bb66-6997a692e1a6`

**Unit tests:**

- [packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts](../packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts) — tetratronic-rippler FAQ 5

<a id="faq-a241cffa-c134-4ea5-9692-c155375f63c3"></a>

## Tetratronic Rippler

**Question:** When a friendly Unit equipped with a Tetratronic Rippler is spent when declaring an attack, can you resolve the Tetratronic Rippler's triggered effect before the React step and before the attack ends?

**Answer:** Yes.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Tetratronic Rippler](https://cyberpunktcg.com/cards/tetratronic-rippler) — `a241cffa-c134-4ea5-9692-c155375f63c3`

**Unit tests:**

- [packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts](../packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts) — tetratronic-rippler FAQ 1

<a id="faq-07efe66d-4a02-424c-9d9f-a15163f36191"></a>

## Tetratronic Rippler

**Question:** When you spend a friendly Unit with the [Attack] keyword to declare an attack while equipped with Tetratronic Rippler, both effects trigger at the same time. Can you choose the order in which to resolve the two now-pending effects?

**Answer:** Yes.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Tetratronic Rippler](https://cyberpunktcg.com/cards/tetratronic-rippler) — `07efe66d-4a02-424c-9d9f-a15163f36191`

**Unit tests:**

- [packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts](../packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts) — tetratronic-rippler FAQ 2 (spend first)
- [packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts](../packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts) — tetratronic-rippler FAQ 2 (attack first)

<a id="faq-b577753b-b94c-4429-9fab-a209ef0aac85"></a>

## Tetratronic Rippler

**Question:** When you choose to activate the [Spend Icon:]  on a friendly Unit or Legend, the equipped Tetratronic Rippler's effect will trigger. Can you resolve the now pending Tetratronic Rippler effect before the activated [spend icon:] effect?

**Answer:** No.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Tetratronic Rippler](https://cyberpunktcg.com/cards/tetratronic-rippler) — `b577753b-b94c-4429-9fab-a209ef0aac85`

**Unit tests:**

- [packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts](../packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts) — tetratronic-rippler FAQ 3

<a id="faq-0e2f7008-09dc-4eda-ae31-750c16f84419"></a>

## Tetratronic Rippler

**Question:** When paying the cost to play a card or activate an effect, you spend a friendly face-up Legend, triggering the effect of the equipped Tetratronic Rippler. Can you resolve the now-pending Tetratronic Rippler effect before you finish resolving the activated Program?

**Answer:** No.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Tetratronic Rippler](https://cyberpunktcg.com/cards/tetratronic-rippler) — `0e2f7008-09dc-4eda-ae31-750c16f84419`

**Unit tests:**

- [packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts](../packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts) — tetratronic-rippler FAQ 4

<a id="faq-8151aa53-358f-4d39-b3f6-58b165127b8e"></a>

## The Heist

**Question:** When resolving this effect, you trash at least one Gear; can you choose not to add a Gear to your hand?

**Answer:** No.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [The Heist](https://cyberpunktcg.com/cards/the-heist) — `8151aa53-358f-4d39-b3f6-58b165127b8e`

**Unit tests:**

- [packages/engine/src/cards/programs/the-heist.test.ts](../packages/engine/src/cards/programs/the-heist.test.ts) — offers only Gear cards from among the trashed cards as the selection

<a id="faq-4f2133a0-c3cc-4955-9815-6026ed16735d"></a>

## The Heist

**Question:** When you resolve this effect, you trash a Gear with a cost equal to the value of a friendly Gig. When you choose the Gear, do you have to play it for free instead of adding it to your hand?

**Answer:** No.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [The Heist](https://cyberpunktcg.com/cards/the-heist) — `4f2133a0-c3cc-4955-9815-6026ed16735d`

**Unit tests:**

- [packages/engine/src/cards/programs/the-heist.test.ts](../packages/engine/src/cards/programs/the-heist.test.ts) — keeps the recovered Gear in hand when the free attachment is declined

<a id="faq-91373c98-159f-48e1-a231-045b5fe34631"></a>

## The Relic: Experimental Biochip

**Question:** When you resolve the [Defeated] effect to bottom-deck the equipped Unit or Legend, will the Gear that moved with it to the trash also be bottom-decked?

**Answer:** No.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [The Relic: Experimental Biochip](https://cyberpunktcg.com/cards/the-relic-experimental-biochip) — `91373c98-159f-48e1-a231-045b5fe34631`

**Unit tests:**

- [packages/engine/src/cards/gear/the-relic-experimental-biochip.test.ts](../packages/engine/src/cards/gear/the-relic-experimental-biochip.test.ts) — fires Defeated when its host is defeated, free-plays another Unit, and bottom-decks the host

<a id="faq-71b6fcd4-2bac-430b-8589-258ab1aae486"></a>

## Three Mouths, One Desire

**Question:** While you are searching the top 3 cards of your deck with this Program's effect, do those cards still count toward your deck count?

**Answer:** Yes.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Three Mouths, One Desire](https://cyberpunktcg.com/cards/three-mouths-one-desire) — `71b6fcd4-2bac-430b-8589-258ab1aae486`

**Unit tests:**

- [packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts](../packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts) — three-mouths-one-desire FAQ 1

<a id="faq-1267e60c-913c-4e6a-8f12-b785b77b6cd5"></a>

## Three Mouths, One Desire

**Question:** When resolving this Program's effect, if you have a min Gig, do you have to add 1 card from those searched to your hand?

**Answer:** Yes.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Three Mouths, One Desire](https://cyberpunktcg.com/cards/three-mouths-one-desire) — `1267e60c-913c-4e6a-8f12-b785b77b6cd5`

**Unit tests:**

- [packages/engine/tests/comprehensive-rules/retail-card-faq.test.ts](../packages/engine/tests/comprehensive-rules/retail-card-faq.test.ts) — Three Mouths requires at least one card even with a min Gig

<a id="faq-2a2fadce-85ca-49cd-a9a5-76a77e5cf615"></a>

## Towerfall

**Question:** If you have the same Street Cred value as your Rival, can you choose both options for the Program's effect?

**Answer:** No.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Towerfall](https://cyberpunktcg.com/cards/towerfall) — `2a2fadce-85ca-49cd-a9a5-76a77e5cf615`

**Unit tests:**

- [packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts](../packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts) — towerfall FAQ 1

<a id="faq-cabf44d5-8f4c-420e-b149-e408e4fcc699"></a>

## Towerfall

**Question:** When you have to choose both effects of this Program instead of one, you must resolve the "Give all rival Units -5 power this turn" before you resolve the "Bottom-deck all rival Units with power 0.

**Answer:** Yes.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Towerfall](https://cyberpunktcg.com/cards/towerfall) — `cabf44d5-8f4c-420e-b149-e408e4fcc699`

**Unit tests:**

- [packages/engine/src/cards/programs/towerfall.test.ts](../packages/engine/src/cards/programs/towerfall.test.ts) — applies both modes when the caster has less Street Cred

<a id="faq-cc187a60-e949-4ff2-a8d2-38adf6ff32e9"></a>

## Trust No One

**Question:** Does the Gig you chose to decrease when resolving this effect have to be the min Gig required to draw 1?

**Answer:** No.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Trust No One](https://cyberpunktcg.com/cards/trust-no-one) — `cc187a60-e949-4ff2-a8d2-38adf6ff32e9`

**Unit tests:**

- [packages/engine/src/cards/programs/trust-no-one.test.ts](../packages/engine/src/cards/programs/trust-no-one.test.ts) — may decline the Gig decrease and still draws for an existing friendly min Gig

<a id="faq-d731ae05-e1b3-4811-a67f-6512e9a00146"></a>

## Trust No One

**Question:** Can you play this Program if there are no Gigs to decrease?

**Answer:** Yes.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Trust No One](https://cyberpunktcg.com/cards/trust-no-one) — `d731ae05-e1b3-4811-a67f-6512e9a00146`

**Unit tests:**

- [packages/engine/tests/comprehensive-rules/retail-card-faq.test.ts](../packages/engine/tests/comprehensive-rules/retail-card-faq.test.ts) — trust-no-one resolves on an empty board without a target

<a id="faq-0c12a0d1-b75a-4269-b1b5-68d5e80acf4b"></a>

## Tyger's Whisper

**Question:** If you do not Call a Legend for free when resolving the [Play] effect. If you use the Call a Legend game action later this turn, can you do it for free?

**Answer:** No.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Tyger's Whisper](https://cyberpunktcg.com/cards/tyger-s-whisper) — `0c12a0d1-b75a-4269-b1b5-68d5e80acf4b`

**Unit tests:**

- [packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts](../packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts) — tyger-s-whisper FAQ 1

<a id="faq-1dcc06cf-2c53-4507-88d8-f5f002e2d656"></a>

## Tyger's Whisper

**Question:** If you play this Unit on your rival's turn, will you be able to Call a Legend for free when resolving the [Play] effect?

**Answer:** Yes.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Tyger's Whisper](https://cyberpunktcg.com/cards/tyger-s-whisper) — `1dcc06cf-2c53-4507-88d8-f5f002e2d656`

**Unit tests:**

- [packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts](../packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts) — tyger-s-whisper FAQ 2

<a id="faq-92d69f9f-e14d-491e-8589-7f79d56b5320"></a>

## Tyger's Whisper

**Question:** If you already Called a Legend once this turn, can you Call a Legend for free when resolving the [Play] effect?

**Answer:** No.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Tyger's Whisper](https://cyberpunktcg.com/cards/tyger-s-whisper) — `92d69f9f-e14d-491e-8589-7f79d56b5320`

**Unit tests:**

- [packages/engine/src/cards/units/tyger-s-whisper.test.ts](../packages/engine/src/cards/units/tyger-s-whisper.test.ts) — does not offer another Call after a Legend was already Called this turn

<a id="faq-51314e7a-dea5-4d38-aeeb-52f58dc2a55a"></a>

## Unlikely Bond

**Question:** When resolving this Program's effect, if there are no spent rival Units, do you have to bottom-deck a ready friendly Unit?

**Answer:** Yes.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Unlikely Bond](https://cyberpunktcg.com/cards/unlikely-bond) — `51314e7a-dea5-4d38-aeeb-52f58dc2a55a`

**Unit tests:**

- [packages/engine/src/cards/programs/unlikely-bond.test.ts](../packages/engine/src/cards/programs/unlikely-bond.test.ts) — still bottom-decks the ready friendly Unit when no spent rival Unit exists

<a id="faq-fbe43ae0-a606-4391-8183-342a43213365"></a>

## Valentino Guerrera

**Question:** If your Valentino Guerra attacks a rival Unit with [BLOCKER] that is in the ready position, can the attacked rival Unit in the ready position activate [BLOCKER] during the React step?

**Answer:** No.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Valentino Guerrera](https://cyberpunktcg.com/cards/valentino-guerrera) — `fbe43ae0-a606-4391-8183-342a43213365`

**Unit tests:**

- [packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts](../packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts) — valentino-guerrera FAQ 1

<a id="faq-c78f53c3-489c-4a0e-8d73-9ab7a8431419"></a>

## Valentino Street Racer

**Question:** If you play this Unit on your rival's turn and give another friendly Unit with cost 5 or less [Adrenaline], can you now attack with that Unit on your rival's turn?

**Answer:** No.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Valentino Street Racer](https://cyberpunktcg.com/cards/valentino-street-racer) — `c78f53c3-489c-4a0e-8d73-9ab7a8431419`

**Unit tests:**

- [packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts](../packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts) — valentino-street-racer FAQ 1

<a id="faq-22eadcab-b88a-45cd-9e07-ef51084da8cf"></a>

## V: Corporate Exile

**Question:** Can you play this Legend to the Field area by paying its cost instead of paying the cost to activate the [Go Solo] keyword?

**Answer:** Yes.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [V: Corporate Exile](https://cyberpunktcg.com/cards/v-corporate-exile) — `22eadcab-b88a-45cd-9e07-ef51084da8cf`

**Unit tests:**

- [packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts](../packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts) — v-corporate-exile FAQ 1

<a id="faq-80577b2c-f335-442e-9476-b2e38d0d03dd"></a>

## Viktor Vektor: Drop Your Illusions

**Question:** If you play a CYBERWARE Gear on your rival's turn, will you still get the -3 €$ effect?

**Answer:** Yes.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Viktor Vektor: Drop Your Illusions](https://cyberpunktcg.com/cards/viktor-vektor-drop-your-illusions) — `80577b2c-f335-442e-9476-b2e38d0d03dd`

**Unit tests:**

- [packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts](../packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts) — viktor-vektor-drop-your-illusions FAQ 1

<a id="faq-449ecd14-296c-4431-b445-261265f89c1d"></a>

## Viktor Vektor: Drop Your Illusions

**Question:** When playing your first CYBERWARE Gear this turn can you choose not to have the -3 €$ reduction?

**Answer:** No.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Viktor Vektor: Drop Your Illusions](https://cyberpunktcg.com/cards/viktor-vektor-drop-your-illusions) — `449ecd14-296c-4431-b445-261265f89c1d`

**Unit tests:**

- [packages/engine/src/cards/units/viktor-vektor-drop-your-illusions.test.ts](../packages/engine/src/cards/units/viktor-vektor-drop-your-illusions.test.ts) — reduces the first Cyberware Gear played each turn by 3 €$, minimum 1

<a id="faq-9047f2f5-b97d-47ae-964c-11e58ed5e4b6"></a>

## Viktor Vektor: Drop Your Illusions

**Question:** When you play your first CYBERWARE Gear each turn for -3 €$, does it also reduce the cost value of the Gear you play?

**Answer:** No.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Viktor Vektor: Drop Your Illusions](https://cyberpunktcg.com/cards/viktor-vektor-drop-your-illusions) — `9047f2f5-b97d-47ae-964c-11e58ed5e4b6`

**Unit tests:**

- [packages/engine/src/cards/units/viktor-vektor-drop-your-illusions.test.ts](../packages/engine/src/cards/units/viktor-vektor-drop-your-illusions.test.ts) — reduces the first Cyberware Gear played each turn by 3 €$, minimum 1

<a id="faq-03d7a874-2d53-4fc9-9f7d-905cebcedcc7"></a>

## Viktor Vektor: Sit Down and Relax

**Question:** When you search the top 5 cards of your deck with the [Call] effect, can you choose not to reveal any cards, even if there is a valid target, and instead put them on the bottom of the deck in random order?

**Answer:** Yes.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Viktor Vektor: Sit Down and Relax](https://cyberpunktcg.com/cards/viktor-vektor-sit-down-and-relax) — `03d7a874-2d53-4fc9-9f7d-905cebcedcc7`

**Unit tests:**

- [packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts](../packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts) — viktor-vektor-sit-down-and-relax FAQ 1

<a id="faq-602f90aa-bda8-44dc-97b6-f3e23e59918f"></a>

## Viktor Vektor: You Might Feel a Little Pinch

**Question:** When you resolve the [Play] effect, can you choose not to play a CYBERWARE Gear costing 2 or less from your trash for free?

**Answer:** No.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Viktor Vektor: You Might Feel a Little Pinch](https://cyberpunktcg.com/cards/viktor-vektor-you-might-feel-a-little-pinch) — `602f90aa-bda8-44dc-97b6-f3e23e59918f`

**Unit tests:**

- [packages/engine/src/cards/units/viktor-vektor-you-might-feel-a-little-pinch.test.ts](../packages/engine/src/cards/units/viktor-vektor-you-might-feel-a-little-pinch.test.ts) — equips a cheap Cyberware Gear from trash to another friendly Unit

<a id="faq-9eee394b-2dc7-4750-a5ef-5cb0fc988ee9"></a>

## V: Roamer of the Badlands

**Question:** If your V with 10 or more power steals 2 Gigs through an attack, will the first effect of V trigger for each of the Gigs stolen?

**Answer:** Yes.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [V: Roamer of the Badlands](https://cyberpunktcg.com/cards/v-roamer-of-the-badlands) — `9eee394b-2dc7-4750-a5ef-5cb0fc988ee9`

**Unit tests:**

- [packages/engine/src/cards/units/v-roamer-of-the-badlands.test.ts](../packages/engine/src/cards/units/v-roamer-of-the-badlands.test.ts) — pends one increase for each Gig this Unit steals at the same time

<a id="faq-1dd664ff-e61f-4b15-8e96-45f0dd31a13a"></a>

## V: Streetkid

**Question:** After you Trash 3 with the [Call] effect will you be forced to add 1 BRAINDANCE Program from the trash to your hand if there is a valid target?

**Answer:** Yes.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [V: Streetkid](https://cyberpunktcg.com/cards/v-streetkid) — `1dd664ff-e61f-4b15-8e96-45f0dd31a13a`

**Unit tests:**

- [packages/engine/src/cards/legends/v-streetkid.test.ts](../packages/engine/src/cards/legends/v-streetkid.test.ts) — trashes 3 on call and returns a Braindance Program from trash to hand

<a id="faq-ba7d3b2f-96f6-4570-8e03-b7f514512d9a"></a>

## V: Streetkid

**Question:** If you have only 2 cards left in your deck when you resolve the [Call] effect, will you be forced to trash them?

**Answer:** Yes.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [V: Streetkid](https://cyberpunktcg.com/cards/v-streetkid) — `ba7d3b2f-96f6-4570-8e03-b7f514512d9a`

**Unit tests:**

- [packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts](../packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts) — v-streetkid FAQ 2

<a id="faq-15ebfd43-82fa-4e07-a8e5-2432562e32ef"></a>

## V: Streetkid

**Question:** Can you add 1 for each BRAINDANCE Program that is trashed with the [Call] effect?

**Answer:** No.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [V: Streetkid](https://cyberpunktcg.com/cards/v-streetkid) — `15ebfd43-82fa-4e07-a8e5-2432562e32ef`

**Unit tests:**

- [packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts](../packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts) — v-streetkid FAQ 3

<a id="faq-ab2739ef-ffc9-493d-b523-b6823ba1b618"></a>

## Wakako Okada: Peace and Harmony

**Question:** When you are resolving the [Call] effect of Wakako Okada, can you choose "Give a rival Unit -2 power this turn" even if there are no rival Units?

**Answer:** Yes.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Wakako Okada: Peace and Harmony](https://cyberpunktcg.com/cards/wakako-okada-peace-and-harmony) — `ab2739ef-ffc9-493d-b523-b6823ba1b618`

**Unit tests:**

- [packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts](../packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts) — wakako-okada-peace-and-harmony FAQ 1

<a id="faq-8bbbcb97-0cb0-41b9-a674-7647d6085163"></a>

## Wakako Okada: Peace and Harmony

**Question:** When you resolve the [Spend Icon:] effect on Wakako Okada, can you choose a min Gig?

**Answer:** Yes.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Wakako Okada: Peace and Harmony](https://cyberpunktcg.com/cards/wakako-okada-peace-and-harmony) — `8bbbcb97-0cb0-41b9-a674-7647d6085163`

**Unit tests:**

- [packages/engine/tests/comprehensive-rules/retail-card-faq.test.ts](../packages/engine/tests/comprehensive-rules/retail-card-faq.test.ts) — Wakako can choose a min Gig and leave its value at one

<a id="faq-972b7a64-cc96-4e31-8e7f-5718d319914a"></a>

## We Gotta Live Together

**Question:** If you spend 3 €$ to play this Program, will the cost value change from 5 to 3?

**Answer:** No.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [We Gotta Live Together](https://cyberpunktcg.com/cards/we-gotta-live-together) — `972b7a64-cc96-4e31-8e7f-5718d319914a`

**Unit tests:**

- [packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts](../packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts) — we-gotta-live-together FAQ 1

<a id="faq-abf24590-be16-41a4-9314-05cf9964a483"></a>

## We Gotta Live Together

**Question:** Can you choose to spend 5 €$ instead of 3 €$ if your Rival controls at least 2 more gigs than you?

**Answer:** No.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [We Gotta Live Together](https://cyberpunktcg.com/cards/we-gotta-live-together) — `abf24590-be16-41a4-9314-05cf9964a483`

**Unit tests:**

- [packages/engine/src/cards/programs/we-gotta-live-together.test.ts](../packages/engine/src/cards/programs/we-gotta-live-together.test.ts) — costs 3 €$ when a Rival controls at least 2 more Gigs

<a id="faq-6a19fd88-c002-4d46-914c-dfe3b13fd27b"></a>

## Westbrook Netrunner

**Question:** If your Rival plays a Legend to the Field area after you played a Westbrook Netrunner, can the Rival Legend steal a gig with a lower value than its power?

**Answer:** No.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Westbrook Netrunner](https://cyberpunktcg.com/cards/westbrook-netrunner) — `6a19fd88-c002-4d46-914c-dfe3b13fd27b`

**Unit tests:**

- [packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts](../packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts) — westbrook-netrunner FAQ 1

<a id="faq-5b17e2c5-e679-4dad-a131-815a6618dd48"></a>

## Westbrook Netrunner

**Question:** You played a Westbrook Netrunner, resolved its [Play] effect, and ended your turn. During your rival's next turn, they use an effect to defeat your Westbrook Netrunner. Can the rival Legends now steal a Gig with a value lower than their power during that turn?

**Answer:** No.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Westbrook Netrunner](https://cyberpunktcg.com/cards/westbrook-netrunner) — `5b17e2c5-e679-4dad-a131-815a6618dd48`

**Unit tests:**

- [packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts](../packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts) — westbrook-netrunner FAQ 2

<a id="faq-d0d1a60f-cb84-4dbf-b131-c2ee9f7bae22"></a>

## Wild in the Streets

**Question:** Can you pay the cost to play this Program even if no Units are spent in the Field areas?

**Answer:** Yes.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Wild in the Streets](https://cyberpunktcg.com/cards/wild-in-the-streets) — `d0d1a60f-cb84-4dbf-b131-c2ee9f7bae22`

**Unit tests:**

- [packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts](../packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts) — wild-in-the-streets FAQ 1

<a id="faq-192c3c09-2160-4818-840a-ae6b1d9cf27f"></a>

## Wild in the Streets

**Question:** Can you choose a friendly Unit with the Wild in the Streets effect?

**Answer:** Yes.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Wild in the Streets](https://cyberpunktcg.com/cards/wild-in-the-streets) — `192c3c09-2160-4818-840a-ae6b1d9cf27f`

**Unit tests:**

- [packages/engine/src/cards/programs/wild-in-the-streets.test.ts](../packages/engine/src/cards/programs/wild-in-the-streets.test.ts) — can target either player's spent Unit but excludes every ready Unit

<a id="faq-7ea036d0-1f07-4425-9a47-198eec19fef1"></a>

## Wild in the Streets

**Question:** If you play this Program and there is only a spent friendly Unit in the Field area. Will you then be forced to choose and defeat your own spent Unit?

**Answer:** Yes.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Wild in the Streets](https://cyberpunktcg.com/cards/wild-in-the-streets) — `7ea036d0-1f07-4425-9a47-198eec19fef1`

**Unit tests:**

- [packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts](../packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts) — wild-in-the-streets FAQ 3

<a id="faq-7ec76a28-572e-45e7-81b2-53c8f38b8ce3"></a>

## Wraith Marauders

**Question:** When you steal a Gig with a Wraith Marauders, does the effect force you to ready a friendly Unit with power equal to the Gig's value?

**Answer:** Yes.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Wraith Marauders](https://cyberpunktcg.com/cards/wraith-marauders) — `7ec76a28-572e-45e7-81b2-53c8f38b8ce3`

**Unit tests:**

- [packages/engine/src/cards/units/wraith-marauders.test.ts](../packages/engine/src/cards/units/wraith-marauders.test.ts) — readies another friendly spent unit whose power equals the stolen Gig value

<a id="faq-61ad63b3-47d9-48ee-a3f6-4c2842b11c66"></a>

## Yorinobu Arasaka: Embracing Destruction

**Question:** You've already attacked with a friendly ARASAKA Unit this turn and then called a friendly Yorinobu Arasaka Legend face-up. Can Yorinobu Arasaka's effect trigger if you attack with another friendly ARASAKA Unit this turn?

**Answer:** No.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Yorinobu Arasaka: Embracing Destruction](https://cyberpunktcg.com/cards/yorinobu-arasaka-embracing-destruction) — `61ad63b3-47d9-48ee-a3f6-4c2842b11c66`

**Unit tests:**

- [packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts](../packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts) — yorinobu-arasaka-embracing-destruction FAQ 1

<a id="faq-05b95e35-b2a6-4f3d-a7a4-01c4ad87e196"></a>

## Yorinobu Arasaka: Embracing Destruction

**Question:** If you've already attacked with a friendly ARASAKA Unit this turn, will Yorinobu Arasaka's effect trigger a second time if another friendly ARASAKA Unit attacks?

**Answer:** No.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Yorinobu Arasaka: Embracing Destruction](https://cyberpunktcg.com/cards/yorinobu-arasaka-embracing-destruction) — `05b95e35-b2a6-4f3d-a7a4-01c4ad87e196`

**Unit tests:**

- [packages/engine/src/cards/legends/yorinobu-arasaka-embracing-destruction.test.ts](../packages/engine/src/cards/legends/yorinobu-arasaka-embracing-destruction.test.ts) — triggers only for the first friendly Arasaka Unit attack each turn

<a id="faq-16ff9b92-68eb-4215-9e05-eaa8bcd9afa4"></a>

## Yorinobu Arasaka: Steel Dragon

**Question:** If the Unit Yorinobu is playing has [ADRENALINE], can it attack the rival Gig area this turn?

**Answer:** Yes.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Yorinobu Arasaka: Steel Dragon](https://cyberpunktcg.com/cards/yorinobu-arasaka-steel-dragon) — `16ff9b92-68eb-4215-9e05-eaa8bcd9afa4`

**Unit tests:**

- [packages/engine/src/cards/units/yorinobu-arasaka-steel-dragon.test.ts](../packages/engine/src/cards/units/yorinobu-arasaka-steel-dragon.test.ts) — lets the free Unit attack the rival Gig area when it gains Adrenaline

<a id="faq-6e649617-ec75-42db-a1b0-a3c2b1ebee6c"></a>

## Yorinobu Arasaka: Steel Dragon

**Question:** When Yorinobu Arasaka is defeated, if it's the first time an ARASAKA Unit is defeated this turn, will Yorinobu Arasaka's effect trigger?

**Answer:** Yes.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Yorinobu Arasaka: Steel Dragon](https://cyberpunktcg.com/cards/yorinobu-arasaka-steel-dragon) — `6e649617-ec75-42db-a1b0-a3c2b1ebee6c`

**Unit tests:**

- [packages/engine/src/cards/units/yorinobu-arasaka-steel-dragon.test.ts](../packages/engine/src/cards/units/yorinobu-arasaka-steel-dragon.test.ts) — draws exactly one card when he is the first Arasaka Unit defeated in combat
- [packages/engine/src/cards/units/yorinobu-arasaka-steel-dragon.test.ts](../packages/engine/src/cards/units/yorinobu-arasaka-steel-dragon.test.ts) — draws when he is the first Arasaka Unit defeated by an effect

<a id="faq-d2074e1b-4efa-4cfb-bc7a-0ca063fcf804"></a>

## Yorinobu Arasaka: Steel Dragon

**Question:** If an ARASAKA Unit was defeated this turn and you then play a Yorinobu Arasaka, will Yorinobu Arasaka's effect trigger if another ARASAKA Unit is defeated this turn?

**Answer:** No.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Yorinobu Arasaka: Steel Dragon](https://cyberpunktcg.com/cards/yorinobu-arasaka-steel-dragon) — `d2074e1b-4efa-4cfb-bc7a-0ca063fcf804`

**Unit tests:**

- [packages/engine/src/cards/units/yorinobu-arasaka-steel-dragon.test.ts](../packages/engine/src/cards/units/yorinobu-arasaka-steel-dragon.test.ts) — does not draw if an Arasaka Unit was defeated before Yorinobu entered play this turn

<a id="faq-e9b2a0af-407e-4b34-801e-1bd130e0e099"></a>

## Yorinobu Arasaka: Steel Dragon

**Question:** Does the [Play] effect of Yorinobu Arasaka, "It can attack rival Units this turn," allow the Unit to declare an attack on a ready rival Unit this turn?

**Answer:** No. You still need a spent rival Unit as a valid attack target.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Yorinobu Arasaka: Steel Dragon](https://cyberpunktcg.com/cards/yorinobu-arasaka-steel-dragon) — `e9b2a0af-407e-4b34-801e-1bd130e0e099`

**Unit tests:**

- [packages/engine/tests/comprehensive-rules/retail-card-faq.test.ts](../packages/engine/tests/comprehensive-rules/retail-card-faq.test.ts) — yorinobu-arasaka-steel-dragon grants no attack on a ready Unit

<a id="faq-fc46987c-3869-4d97-b73b-686e1e08120e"></a>

## Zetatech Berserk

**Question:** When you play this Gear, the effect only reduces the €$ required to play the card; it does not change its cost value.

**Answer:** Yes.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Zetatech Berserk](https://cyberpunktcg.com/cards/zetatech-berserk) — `fc46987c-3869-4d97-b73b-686e1e08120e`

**Unit tests:**

- [packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts](../packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts) — zetatech-berserk FAQ 1

<a id="faq-a4b85193-1647-4001-a076-846f54d54481"></a>

## Zetatech Faceplate

**Question:** When a friendly Unit equipped with a Zetatech Faceplate is spent when declaring an attack, can you resolve the Zetatech Faceplate's triggered effect before the React step and before the attack ends?

**Answer:** Yes.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Zetatech Faceplate](https://cyberpunktcg.com/cards/zetatech-faceplate) — `a4b85193-1647-4001-a076-846f54d54481`

**Unit tests:**

- [packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts](../packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts) — zetatech-faceplate FAQ 1

<a id="faq-9f87591e-514c-44ee-bba4-515fc488fb77"></a>

## Zetatech Faceplate

**Question:** When you spend a friendly Unit with the [Attack] keyword to declare an attack while equipped with Zetatech Faceplate, both effects trigger at the same time. Can you choose the order in which to resolve the two now-pending effects?

**Answer:** Yes.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Zetatech Faceplate](https://cyberpunktcg.com/cards/zetatech-faceplate) — `9f87591e-514c-44ee-bba4-515fc488fb77`

**Unit tests:**

- [packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts](../packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts) — zetatech-faceplate FAQ 2 (spend first)
- [packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts](../packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts) — zetatech-faceplate FAQ 2 (attack first)

<a id="faq-9b281489-5883-47ca-80a9-fa6707655b12"></a>

## Zetatech Faceplate

**Question:** When you choose to activate the [Spend Icon:] on a friendly Unit or Legend, the equipped Zetatech Faceplate's effect will trigger. Can you resolve the now pending Zetatech Faceplate effect before the activated [Spend Icon] effect?

**Answer:** No.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Zetatech Faceplate](https://cyberpunktcg.com/cards/zetatech-faceplate) — `9b281489-5883-47ca-80a9-fa6707655b12`

**Unit tests:**

- [packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts](../packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts) — zetatech-faceplate FAQ 3

<a id="faq-62c60c04-72ec-4231-9ea7-f5b8048eb4d8"></a>

## Zetatech Faceplate

**Question:** When paying the cost to play a card or activate an effect, you spend a friendly face-up Legend, triggering the effect of the equipped Zetatech Faceplate. Can you resolve the now-pending Zetatech Faceplate effect before you finish resolving the activated Program?

**Answer:** No.

**Status:** Behavior tests mapped; CI requires them to pass.

**Official sources:**

- [Zetatech Faceplate](https://cyberpunktcg.com/cards/zetatech-faceplate) — `62c60c04-72ec-4231-9ea7-f5b8048eb4d8`

**Unit tests:**

- [packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts](../packages/engine/tests/comprehensive-rules/card-faq-regressions.test.ts) — zetatech-faceplate FAQ 4
