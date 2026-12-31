import type { SourceCardRecord } from "../source.ts";

/** Official corrections: https://www.alphaclashtcg.com/play/ban-errata .
 * Apply by name so every interchangeable printing uses current rules.
 */
export function applyPrintedErrata(record: SourceCardRecord): SourceCardRecord {
  switch (record.name) {
    // AC7-136 and AC7-032. Resolve marketplace transcription errors from
    // the printed name and effect. These are not gameplay errata.
    case "Otherwordly Technology":
      return { ...record, name: "Otherworldly Technology" };
    case "Tempestwrath":
      return {
        ...record,
        description:
          record.description
            ?.replace(/diminshes/g, "diminishes")
            .replace(/diminshed/g, "diminished") ?? null,
      };
    // Genesis Returns, AC4-025 and AC4-032. Products 587013 and 587020
    // mislabel the types. Use the printed type lines and the publisher gallery.
    case "Grenade Launcher":
      return { ...record, cardType: "Accessory", subtypes: ["Contender Weapon"] };
    case "Reaper's Embrace":
      return { ...record, cardType: "Action", subtypes: ["Quick"] };
    case "Moxie, Preparing for Battle":
    case "Moxie, Preparing For Battle":
      return {
        ...record,
        description: "Trigger - Enter: If you control a Weapon, you may draw a card.",
      };
    // Rulebook 8, Appendices B and C. Keep the target and payment wording
    // consistent across the printed catalog and executed definition.
    case "Zephyrstrike":
      return {
        ...record,
        cardType: "Accessory",
        subtypes: ["Weapon"],
        description:
          "Attach: W\n\nAttach to a [Windhoof] or [Avenging Guy] Clash card only. The attached card gets Barrage 2.",
      };
    case "Guardian's Defense":
      return {
        ...record,
        description:
          record.description?.replace(
            "Exhaust attached Clash card",
            "Engage and exhaust attached Clash card",
          ) ?? null,
      };
    case "Warcry, Faithful Protector":
      return {
        ...record,
        description:
          record.description?.replace(
            /you may exhaust this card/i,
            "you may engage and exhaust this card",
          ) ?? null,
      };
    case "Earth Gem":
      return {
        ...record,
        description:
          record.description?.replace(
            /Then send this card to Oblivion/i,
            "Then send the attached [Earth Gem] to Oblivion",
          ) ?? null,
      };
    case "Torque, Retaliating":
      return {
        ...record,
        description:
          record.description?.replace(
            /damage to target Clash card you control/i,
            "damage to another target Clash card you control",
          ) ?? null,
      };
    case "Dragon Helm":
      return {
        ...record,
        description:
          "Safeguard, Unrivaled\n\nAttach: GG\n\nAttach to a [Khagan] Contender only. It gains Safeguard. Opposing effects cannot send your [Khagan] Clash cards to Oblivion.\n\nThe attached Contender can engage and exhaust the attached [Dragon Helm]. With [Dragon Helm], [Fire Mace], [Flame Shield] and [Dragonscale Armor] attached, create one green 10/10 (Alpha) Eternal Dragon Clash token with Breakthrough, Exclusive and Flight.",
      };
    // The SotV/Vault Trials feed renders differently colored diamonds as
    // "Fire", and some dashes as "B". Only repair the verified attach line.
    case "Titan's Grip":
    case "Weapon of Choice":
    case "Dual Weaponry": {
      const pip =
        record.name === "Titan's Grip" ? "W" : record.name === "Weapon of Choice" ? "U" : "B";
      return {
        ...record,
        description:
          record.description?.replace(/^Attach (.+)$/im, (line) =>
            line.replace(/ B Redu/g, " – Redu").replaceAll("Fire", pip),
          ) ?? null,
      };
    }
    case "Death's Bone Blade":
    case "Toxic Transfusion (047)":
    case "Toxic Transfusion (036)":
    case "Gravity Defying Hammer (048)":
    case "Gravity Defying Hammer (056)":
      return {
        ...record,
        description:
          record.description
            ?.replace(/^(Attach [^\r\n]*?) B (Reduce)/im, "$1 – $2")
            .replaceAll("can‚Äôt", "can’t")
            .replace("Counter - Atack:", "Counter - Attack:") ?? null,
      };
    case "Machina, Savage Striker":
      return {
        ...record,
        description:
          record.description?.replace(/a non-Trap Accessory/i, "a non-token, non-Trap Accessory") ??
          null,
      };
    case "Zhao Li, Reconnaissance Agent":
      return {
        ...record,
        description:
          "Exclusive\n\nThe first time you play or set a non-Relic Accessory in your Accessory Zone during your turn, your [Earth] Clash cards get +1/+1 until your next turn begins.\n\nDraw a card whenever you activate a non-Ambush Trap.",
      };
    // Publisher clarification, "Accelerated Too Fast…Equilibrium Restored?"
    // and rulebook 8, Appendices B and C. One entry, after engagement.
    case "Alpha Aster, the Omnipotent":
      return {
        ...record,
        description:
          "30: While the Portal is open, this Contender has +1/-1.\n\nOnce each turn in your Primary Phase, you can engage this Contender. The next non-token Alpha or Harbinger Clash entering under your control gets these Enter effects for its colors.\nBlack — You may banish up to one card from each Oblivion.\nGreen — You may put a target card in either Oblivion second from the top of its owner's deck.\nWhite — Foretell two.\nBlue — You may take a banished Clash card into your hand if its initial cost is no greater than the entering card's.\nRed — Draw one, then discard one.\n\nOnce per turn, if the Portal is open and it is an opponent's turn, draw a card when your Alpha or Harbinger Clash is defeated or sent to Oblivion.",
      };
    // AC2-022. The diamond in the discard discount is black.
    case "Enter from Beyond":
      return {
        ...record,
        description:
          "You may discard one card to reduce the resource cost to play this card by B.\n\nCounter - Attack: If the Portal is open, put a Clash card with an initial resource cost of one or less from any Oblivion into your Clash Zone.",
      };

    // TCGplayer product 655306 repeats AC6-049's text and stats. The
    // project face and gallery AC6-051 agree. See also VIP-003's 5/5.
    case "Cadavros, Vile Virtuoso":
      return {
        ...record,
        attack: "3",
        defense: "3",
        description:
          "If this card is discarded from your hand by a Contender effect, you may draw a card.\n\nAction: Diminish two cards. If you do, your Contender gains one health.",
      };
    case "Khagan, the Dragon VIP Promo":
      return { ...record, attack: "5" };
    // CR 8.0 Appendix B, AC5-112. Use the same hand effect on the Iconic Rare.
    case "An Accelerator of Sorts":
    case "An Accelerator of Sorts (Iconic Rare)":
      return {
        ...record,
        description:
          'Attach: U\n\nAttached Contender gets, "Once per turn, during your Primary Phase, you may engage attached [An Accelerator of Sorts]. If you do, put target [Alpha symbol] or [Harbinger symbol] Clash card you control into your Resource Zone engaged. If you do, you may reveal an [Alpha symbol] or [Harbinger symbol] Clash card without Unrivaled from your hand that has an initial resource cost less than or equal to the targeted Clash card and put it into play. It gets Observant until end of turn."\n\nThis card can only be attached to an [Alpha Aster] Contender.',
      };

    // Vault Trials printings 699771, 699867 and 699852 (project faces).
    case "Clarity, Harbiner of Darkness":
      return {
        ...record,
        name: "Clarity, Harbinger of Darkness",
        description: "Necrotic",
        resourceCost: "B2",
      };
    case "Weapon's  Keep":
    case "Weapon's Keep":
      return {
        ...record,
        name: "Weapon's Keep",
        description: record.description?.replace("your may have", "you may have") ?? null,
        resourceCost: "WW3",
      };
    case "Shaowlight's Light Beam":
      return { ...record, name: "Shadowlight's Light Beam", resourceCost: "WW3" };

    // Publisher-linked DeckPlanet faces, verified 2026-10-12.
    case "War, Bloodlust Commander":
      return {
        ...record,
        affiliation: "Harbinger",
        description:
          "Exclusive\nTrigger - Attack: If you control a [Harbinger symbol] Contender, create a 1/1 red [Harbinger symbol] War Minion Clash token.\nThe first time each turn a [Harbinger symbol] Clash token you control deals clash damage to a Contender, draw a card.",
      };
    case "Death, Queen of the Dark":
      return {
        ...record,
        affiliation: "Harbinger",
        description:
          "Flight\nFor each [Death] Clash card in your Oblivion with a different name, you may reduce the cost to play this by ⯁.",
      };
    case "Chains of Dominion":
      return { ...record, colors: ["Colorless"] };
    case "The Beginning of the End":
      return { ...record, cardType: "Clashground", subtypes: [], locationName: "Bardaga" };
    case "War's Gauntlets":
      return {
        ...record,
        resourceCost: "R2",
        rarity: "Common",
        description: record.description?.replaceAll("Javeiln", "Javelin") ?? null,
      };
    case "Anzudak, in the Mix":
      return { ...record, resourceCost: "RRR6", rarity: "Uncommon" };
    case "Danger Detected":
      return { ...record, resourceCost: "U1", rarity: "Uncommon" };
    // Printed SotV-003 face: two black pips, total two.
    // https://tcgplayer-cdn.tcgplayer.com/product/698868_in_1000x1000.jpg
    case "Death, Critical Moment":
      return { ...record, resourceCost: "BB2" };
    // Printed SotV-002 face: two black pips, total four.
    // https://tcgplayer-cdn.tcgplayer.com/product/698867_in_1000x1000.jpg
    case "Death, Charging Through":
      return { ...record, resourceCost: "BB4" };
    // Printed SotV-013 face: one green pip, total cost two.
    // https://tcgplayer-cdn.tcgplayer.com/product/698894_in_1000x1000.jpg
    case "Pestilence, Toxic Touch":
      return { ...record, resourceCost: "G2" };
    // Rechecked the project face and the gallery. Three white diamonds
    // are below the total. The fourth symbol is a one-use reduction.
    // https://multi-deckplanet.us-southeast-1.linodeobjects.com/alpha_clash/SotV-021.webp
    // https://tcgplayer-cdn.tcgplayer.com/product/698858_in_1000x1000.jpg
    case "Conquest, Harbinger of Domination":
      return {
        ...record,
        resourceCost: "WWW5",
        description:
          "Exclusive\nWhile the Portal is open, this card gets Close Combat.\nTrigger - Victory: You may put a [Conquest] Clash card with a resource cost of three or less from your hand into play without paying its resource cost.\nTrigger - Challenge: Until end of turn, the next [Conquest] Clash card or Weapon you play costs W less.",
      };

    // Feed title omits an 'a'; verified printed AC6-042 face.
    // https://multi-deckplanet.us-southeast-1.linodeobjects.com/alpha_clash/AC6-042.webp
    case "Cadvros' Lair":
      return { ...record, name: "Cadavros' Lair" };
    // ST5-005 prints "Commendation"; the suffix is only a product rarity label.
    // https://multi-deckplanet.us-southeast-1.linodeobjects.com/alpha_clash/ST5-005.webp
    case "Commendation (Starter Rare)":
      return { ...record, name: "Commendation" };
    // https://multi-deckplanet.us-southeast-1.linodeobjects.com/alpha_clash/AC5-024.webp
    case "I'm Out":
      return {
        ...record,
        name: "I'm Out!",
        description:
          "Counter - Attack: Send target Weapon attached to a Clash card you control to Oblivion. If you do, prevent the next two clash damage that would be dealt this turn from a Clash card you don't control. Then you may ready target Clash card after this Clash.",
      };
    // https://multi-deckplanet.us-southeast-1.linodeobjects.com/alpha_clash/AC5-118.webp
    case "From Beginning to End":
      return {
        ...record,
        description:
          "You may reduce the cost of this card by U for each color among Clash cards you control.\nCounter - Play: Send target card being played with an initial resource cost of three or less to Oblivion. Then banish this card.",
      };
    // https://multi-deckplanet.us-southeast-1.linodeobjects.com/alpha_clash/AC5-088.webp
    case "From Death to Life":
      return {
        ...record,
        description:
          "You may send a Clash card you control to Oblivion. If you do, reduce the cost of this card by W for each specified resource on that Clash card.\nCounter - Attack: Put target Clash card without Unrivaled from your Oblivion with an initial resource cost of five or less into play. Then banish this card.",
      };
    // https://multi-deckplanet.us-southeast-1.linodeobjects.com/alpha_clash/AC5-082.webp
    case "Archaic Shield":
      return {
        ...record,
        description:
          "Counter - Attack: Foretell two cards. Then reveal the top card of your deck. You may send it to Oblivion. If you do, prevent the next X damage dealt this turn where X is that card's initial resource cost.",
      };
    // Both faces print the same English title; the suffix is a product label.
    // https://multi-deckplanet.us-southeast-1.linodeobjects.com/alpha_clash/AC4-163.webp
    case "Genesis, the Inevitable (Alpha Rare)":
      return { ...record, name: "Genesis, the Inevitable" };
    // https://multi-deckplanet.us-southeast-1.linodeobjects.com/alpha_clash/AC2-088.webp
    case "Haven's Favorite Rock":
      return { ...record, resourceCost: "UU3" };
    // Verified lower-left character labels; absent from the feed.
    // https://tcgplayer-cdn.tcgplayer.com/product/586995_in_1000x1000.jpg
    // https://tcgplayer-cdn.tcgplayer.com/product/586996_in_1000x1000.jpg
    case "Death, Dwelling in Darkness":
    case "Death, Overseer":
      return { ...record, characterName: "Death" };
    // Printed faces preserve colors lost by the feed's diamond glyphs.
    // https://tcgplayer-cdn.tcgplayer.com/product/535370_in_1000x1000.jpg
    case "Impenetrable Armor":
      return {
        ...record,
        description:
          "Attach: G\nAttached Clash card can't be sent to Oblivion or returned to your hand by card effects.",
      };
    // https://tcgplayer-cdn.tcgplayer.com/product/535398_in_1000x1000.jpg
    case "Convergence":
      return {
        ...record,
        description:
          "Exclusive\nAttach: W\nAttached Clash card gets +1/+0 and Breakthrough.\nAt the end of your turn, if the Portal is open, ready attached Clash card.\nDuring your opponent's turn, while this card is in your Accessory Zone, [Conquest] Clash cards you control get +1/+0.",
      };
    // https://tcgplayer-cdn.tcgplayer.com/product/535436_in_1000x1000.jpg
    case "Torque, the Lawless One":
      return {
        ...record,
        description:
          "Trigger - Victory: Deal two damage to target Contender or Clash card.\nWhen this card would be dealt clash damage, you may pay RR. If you do, prevent that damage and up to one other target [Torque] Clash card you control gets +2/+2 and Breakthrough until end of turn.",
      };

    // Feed symbol color lost; verified printed face:
    // https://tcgplayer-cdn.tcgplayer.com/product/535449_in_1000x1000.jpg
    case "Collateral Damage":
      return {
        ...record,
        description:
          "Counter - Attack: Deal three damage to target attacking Clash card. Then, if the Portal is open, you may pay RR. If you do, deal two damage to another target Clash card.",
      };
    // Verified card faces in the publisher-linked DeckPlanet gallery:
    // https://multi-deckplanet.us-southeast-1.linodeobjects.com/alpha_clash/<number>.webp
    case "The Absence, Voice of the Void": // AC7-001
    case "The Absence, New Host": // AC7-015
    case "The Absence, Shadow Incarnate": // AC7-016
      return { ...record, affiliation: "None" };
    case "Colonel Edwards, Mastermind": // AC5-011, helmet symbol
      return { ...record, affiliation: "Alpha Hunter" };
    case "Avenging Guy, Taking Aim": // AC5-043, lightning symbol
      return { ...record, affiliation: "Rogue" };
    case "Bow of a Thousand Truths (Iconic Rare)": // AC5-152 card face verified
      return {
        ...record,
        resourceCost: "G2",
        description:
          'Attach: G\nAttached Contender gets, "When this Contender becomes engaged, target Clash card gets -2/-0 until end of turn. If that target was distracted this turn, it gets -3/-0 instead."\nWhenever you play a card with [Arrow] in its name, draw a card.\nThis card can only be attached to an [Avenging Guy] Contender.',
      };
    // Publisher card face: https://alphaclashtcg.com/news/equilibrium-spoiler-season-nthmx
    // AC5-007: the bonus counts only Weapons attached by this action.
    // Verified AC5-025 face: https://multi-deckplanet.us-southeast-1.linodeobjects.com/alpha_clash/AC5-025.webp
    // AC5-037 face shows a single green resource, not two green pips.
    // https://multi-deckplanet.us-southeast-1.linodeobjects.com/alpha_clash/AC5-037.webp
    case "Baiting":
      return { ...record, resourceCost: "G1" };
    // Verified AC5-057 face: the first discard depends on drawing two cards.
    case "Give and Take":
      return {
        ...record,
        description:
          "Draw two cards. If you do, discard two cards.\nEach opponent discards a card. If they do, then they draw a card.",
      };
    // AC5-113 face: readiness follows rule 408.2; the text does not say "ready".
    case "Check out my Ramp":
      return { ...record, description: "Put a card from your hand into your Resource Zone." };
    // AC5-089 face: unrelated feed text and wrong total cost.
    case "Clarity's Sacrifice":
      return {
        ...record,
        resourceCost: "W3",
        description:
          "Counter - Play: Send target Clash card you control to Oblivion. If you do, prevent all non-clash damage that would be dealt to another target Clash card you control this turn. Then draw a card.",
      };
    // AC5-083 face: Weapon, and Counter ability requires an attached Clash host.
    case "Piercing Poleax":
      return {
        ...record,
        subtypes: ["Weapon"],
        description:
          "Attach: WW\nAttached Clash card gets +1/+0.\nCounter - Attack: If this card is attached to a Clash card, you may send it to Oblivion. If you do, target Clash card gets Superspeed until end of turn.",
      };
    // AC5-058 face: the second damage instruction follows the first.
    case "Ricochet Arrow":
      return {
        ...record,
        description:
          "Deal two damage to target Clash card you don't control. Then, if you control a Clashground, deal two damage to another target Clash card you don't control.",
      };
    // AC5-087 face: exactly one initial cost; separate bonus, with no "instead".
    case "Reanimation":
      return {
        ...record,
        description:
          "Return target Clash card with an initial resource cost of one from your Oblivion to play.\nIf this card was played from your Oblivion, return target Clash card with an initial resource cost of three or more from your Oblivion to your hand.",
      };
    case "From Useless to Somewhat Useful": // AC5-147 printed face reveals three, not five.
      return {
        ...record,
        description:
          "You may reduce the cost of this card by R for each Accessory in your Oblivion.\nCounter - Attack: You may reveal the top three cards of your deck. If you do, you may put up to two [Alpha Hunter symbol] Clash cards with different names into play with a combined initial resource cost of three or less. Then create a red Badge Weapon Accessory token for each Clash card put into play this way. Until end of turn, those Clash cards get +1/+1 for each Badge token created this way. Then banish this card.",
      };
    case "At Your Service": // AC5-146 printed face: both replacement resources enter engaged.
      return {
        ...record,
        description:
          "Put target resource you control and another target resource you don't control on the bottom of their owners' decks. If you do, each player puts the top card of their deck into their Resource Zone engaged.",
      };
    case "Skypiercer": // AC5-141 printed face: damage and Flight restriction require detachment.
      return {
        ...record,
        description:
          "Counter - Attack: Detach a Contender Weapon you control. If you do, deal two damage to target attacking Clash card and it loses Flight and can't gain Flight until end of turn.",
      };
    case "Remote Detonation": // AC5-140 printed face: the second send is conditional.
      return {
        ...record,
        description:
          "Counter - Attack: Send target non-token Accessory you control to Oblivion. If you do, send target attached Weapon to Oblivion.",
      };
    case "Gunned Down": // AC5-110 printed face: the second instruction is conditional.
      return {
        ...record,
        description:
          "Counter - Play: Engage target Clash card with a Bounty Counter. If you do, that player diminishes one card.",
      };
    case "Soul Barrier":
      return {
        ...record,
        description:
          "Counter - Play: If the Portal is open, send a Clash card you control to Oblivion. If you do, prevent the next X non-clash damage dealt this turn where X is that Clash card's initial resource cost. Then you may set a Trap from your hand.",
      };
    case "Rank Up":
      return {
        ...record,
        description:
          "You may only play this card if your Contender is an [Alpha Hunter symbol].\nCreate one red Badge Weapon Accessory token and attach it to target [Alpha Hunter symbol] Clash card you control. Then you may attach target unattached Weapon with an initial resource cost of one or less to that Clash card. The attached Clash card gets +1/+0 until end of turn for each Weapon attached this way.",
      };
    case "Dynasty Blade": // AC3-076 card face: Contender Weapon
      return { ...record, subtypes: ["Contender Weapon"] };
    case "Cataclysmic Surge": // AC7-200
      return { ...record, colors: ["Black"] };
    // Rulebook v8.0 errata, September 2026, pages 102-103.
    case "Augmented Reality":
      return {
        ...record,
        description:
          "You may only play this card if your Contender is a blue [Rogue].\nChoose one —\n- Clash cards target player controls get +0/+2 until end of turn, then that player draws two cards.\n- Clash cards target player controls get -2/-0 until end of turn, then that player diminishes two cards.",
      };
    case "Purging Heat":
      return {
        ...record,
        description:
          "Counter - Attack: Discard a non-Clash card from your hand. If you do, target opponent reveals their hand. Choose a non-Clash card. That player discards that card.",
      };
    case "Earthly Barricade":
      return {
        ...record,
        description:
          "Counter - Attack: Choose target Clash card you control. Prevent the next two clash damage that would be dealt to it this turn, then your Contender gains two health.",
      };
    case "LINN, the Nanite Assassin":
      return {
        ...record,
        description:
          "Exclusive\nTrigger - Enter: Target opponent diminishes one card. Then, you may put one Bounty Counter on target Clash card you don't control.\nAt the end of your turn, if one or more Clash cards with Bounty Counters were defeated this turn, you may put target non-Exclusive Clash card with an initial resource cost of two or less from any Oblivion into your Clash Zone.",
      };
    case "Morac, the Devourer":
      return {
        ...record,
        description:
          "Ambush\nCounter - Attack: You may pay BB. If you do, put this card into play from your Accessory Zone. If the Portal is open, you may pay B instead.\nTrigger - Enter: You may search your deck for a non-[Morac] non-Unrivaled [Discarded Symbol] Clash card with initial resource cost of three or less, reveal it, and add it to your hand. Then shuffle your deck.\nIf this card would deal clash damage to an [Alpha symbol] Clash card, it deals double that damage to that Clash card instead.",
      };
    case "Bombardment":
      return { ...record, cardType: "Action", subtypes: ["Basic"] };
    case "Haven, the Resourceful Helper":
      return {
        ...record,
        description:
          "Trigger - Enter: If you control another [Earth] Clash card, you may draw a card.",
      };
    default:
      return record;
  }
}
