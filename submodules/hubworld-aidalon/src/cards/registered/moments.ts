import type { Printing } from "../printing";

export const moments: Printing[] = [
  {
    id: "PRC-121",
    name: "Assigning a Specialist",
    type: "moment",
    cost: 0,
    abilities: [
      {
        timing: "reaction",
        text: "Complete a breach to search for and show an agent, add it to your Council, then shuffle.",
      },
    ],
  },
  {
    id: "PRC-123",
    name: "All According to Plan",
    type: "moment",
    cost: 0,
    abilities: [
      {
        timing: "reaction",
        text: "When an opposing player discovers a grid card, archive their bottom two Network cards.",
      },
    ],
  },
  {
    id: "PRC-124",
    name: "Eyes in the Sky",
    type: "moment",
    cost: 1,
    abilities: [
      {
        timing: "reaction",
        text: "When confronting a card, avoid it unless the defender spends 3 shards.",
      },
    ],
  },
  {
    id: "PRC-125",
    name: "Export Policy 61-A",
    type: "moment",
    cost: 0,
    abilities: [
      {
        timing: "action",
        text: "Scrap one Archives card to gain 4 shards.",
      },
    ],
  },
  {
    id: "PRC-126",
    name: "Thorough Investigation",
    type: "moment",
    cost: 1,
    abilities: [
      {
        timing: "reaction",
        text: "After breaching the Archives, discover one card from the defender’s Council.",
      },
    ],
  },
  {
    id: "PRC-127",
    name: "Double Trouble",
    type: "moment",
    cost: 1,
    abilities: [
      {
        timing: "reaction",
        text: "After you resolve a discovery ability, resolve it again.",
      },
    ],
  },
  {
    id: "PRC-128",
    name: "Trading Secrets",
    type: "moment",
    cost: 0,
    abilities: [
      {
        timing: "instant",
        text: "Archive your top two Network cards for 2 shards.",
      },
    ],
  },
  {
    id: "PRC-129",
    name: "Proper Procedures",
    type: "moment",
    cost: 2,
    abilities: [
      {
        timing: "reaction",
        text: "When a player passes a slot, have them approach it again.",
      },
    ],
  },
  {
    id: "PRC-130",
    name: "Public Appearance",
    type: "moment",
    cost: 0,
    abilities: [
      {
        timing: "action",
        text: "Show an agent from your Council or Archives to gain 4 shards and draw once.",
      },
    ],
  },
  {
    id: "PRC-131",
    name: "Confiscation Code 339",
    type: "moment",
    cost: 1,
    abilities: [
      {
        timing: "reaction",
        text: "On passing a card, scrap one Archives card to archive the passed card.",
      },
    ],
  },
  {
    id: "PRC-132",
    name: "Buyout",
    type: "moment",
    cost: 0,
    abilities: [
      {
        timing: "reaction",
        text: "When engaging a grid card, lower its scrap cost by 2 for this engagement.",
      },
    ],
  },
  {
    id: "PRC-133",
    name: "Increased Security",
    type: "moment",
    cost: 1,
    abilities: [
      {
        timing: "reaction",
        text: "During a confrontation with your obstacle, add 3 barrier for this engagement.",
      },
    ],
  },
  {
    id: "PRC-134",
    name: "Above the Noise",
    type: "moment",
    cost: 1,
    abilities: [
      {
        timing: "instant",
        text: "Archive a grid card to lose 1 heat.",
      },
    ],
  },
  {
    id: "PRC-136",
    name: "Closed-Door Meeting",
    type: "moment",
    cost: 0,
    abilities: [
      {
        timing: "reaction",
        text: "When you complete a Network breach, archive its top two cards.",
      },
    ],
  },
  {
    id: "PRC-137",
    name: "Satisfaction Guaranteed",
    type: "moment",
    cost: 0,
    abilities: [
      {
        timing: "action",
        text: "Exhaust a front-row card to gain 4 shards.",
      },
    ],
  },
  {
    id: "PRC-138",
    name: "Rapid Growth",
    type: "moment",
    cost: 0,
    abilities: [
      {
        timing: "action",
        text: "Stage one, two or three cards.",
      },
    ],
  },
  {
    id: "PRC-139",
    name: "VIP Treatment",
    type: "moment",
    cost: 1,
    abilities: [
      {
        timing: "instant",
        text: "Archive a grid card to exhaust a card in either grid.",
      },
    ],
  },
  {
    id: "PRC-140",
    name: "Mass Production",
    type: "moment",
    cost: 0,
    abilities: [
      {
        timing: "instant",
        text: "Exhaust three grid cards for 3 shards and one draw.",
      },
    ],
  },
  {
    id: "PRC-141",
    name: "Upwardly Mobile",
    type: "moment",
    cost: 0,
    abilities: [
      {
        timing: "action",
        text: "Search your Network for a source, show and stage it, then shuffle.",
      },
    ],
  },
  {
    id: "PRC-142",
    name: "Forced Liquidation",
    type: "moment",
    cost: 1,
    abilities: [
      {
        timing: "reaction",
        text: "Approaching a forged card, exhaust forged cards with combined barrier of at least 6 to archive it.",
      },
    ],
  },
  {
    id: "PRC-145",
    name: "Prefab Construction",
    type: "moment",
    cost: 0,
    abilities: [
      {
        timing: "instant",
        text: "Forge one of your grid cards at a 3-shard discount.",
      },
    ],
  },
  {
    id: "PRC-146",
    name: "Threading Through",
    type: "moment",
    cost: 1,
    abilities: [
      {
        timing: "instant",
        text: "Shift one of your grid cards.",
      },
    ],
  },
  {
    id: "PRC-147",
    name: "Calling in Favors",
    type: "moment",
    cost: 0,
    abilities: [
      {
        timing: "action",
        actions: 2,
        text: "Spend two actions for 4 shards and draw one card.",
      },
    ],
  },
  {
    id: "PRC-148",
    name: "Infiltrate",
    type: "moment",
    cost: 0,
    abilities: [
      {
        timing: "reaction",
        text: "At the start of a Council discovery, discover two extra cards.",
      },
    ],
  },
  {
    id: "PRC-149",
    name: "Furloughed",
    type: "moment",
    cost: 0,
    abilities: [
      {
        timing: "instant",
        text: "During a delve, remove 1 opposing heat. The opponent loses 3 shards.",
      },
    ],
  },
  {
    id: "PRC-150",
    name: "Rummaging for Parts",
    type: "moment",
    cost: 1,
    abilities: [
      {
        timing: "instant",
        text: "Draw two, then shuffle two Council cards into your Network.",
      },
    ],
  },
  {
    id: "PRC-151",
    name: "Time and a Half",
    type: "moment",
    cost: 0,
    abilities: [
      {
        timing: "action",
        text: "Gain 5 shards if your rival has at least 2 more heat than you.",
      },
    ],
  },
  {
    id: "PRC-152",
    name: "Routine Maintenance",
    type: "moment",
    cost: 0,
    abilities: [
      {
        timing: "reaction",
        text: "On a completed breach, exhaust one of your facedown cards to unforge a defender’s card costing 4 shards or less.",
      },
    ],
  },
  {
    id: "PRC-153",
    name: "Passing the Buck",
    type: "moment",
    cost: 2,
    abilities: [
      {
        timing: "instant",
        text: "While approaching a district, exhaust one of your Council path cards to move 1 heat from your pool to the defender.",
      },
    ],
  },
  {
    id: "PRC-155",
    name: "Unwavering Loyalty",
    type: "moment",
    cost: 1,
    abilities: [
      {
        timing: "reaction",
        text: "When an opponent engages your grid card, add 3 to its scrap cost for this engagement.",
      },
    ],
  },
  {
    id: "PRC-156",
    name: "Dodge",
    type: "moment",
    cost: 0,
    abilities: [
      {
        timing: "reaction",
        text: "Cancel a confrontation or discovery ability.",
      },
    ],
  },
  {
    id: "PRC-157",
    name: "Fun Run",
    type: "moment",
    cost: 0,
    abilities: [
      {
        timing: "reaction",
        text: "Gain an action when you complete a breach.",
      },
    ],
  },
  {
    id: "PRC-158",
    name: "Fade into the Crowd",
    type: "moment",
    cost: 1,
    abilities: [
      {
        timing: "instant",
        text: "Swap two of your grid cards.",
      },
    ],
  },
  {
    id: "PRC-159",
    name: "Finders Keepers",
    type: "moment",
    cost: 0,
    abilities: [
      {
        timing: "action",
        text: "Take 1 heat to gain 4 shards and draw a card.",
      },
    ],
  },
  {
    id: "PRC-160",
    name: "Bump & Lift",
    type: "moment",
    cost: 0,
    abilities: [
      {
        timing: "instant",
        text: "While an opponent with more shards approaches a card in your grid, steal 1 shard from them.",
      },
    ],
  },
  {
    id: "PRC-161",
    name: "Mazed",
    type: "moment",
    cost: 0,
    abilities: [
      {
        timing: "reaction",
        text: "When discovering a moment in the Council or Network, archive it and draw a card.",
      },
    ],
  },
  {
    id: "PRC-162",
    name: "Crosswalk",
    type: "moment",
    cost: 0,
    abilities: [
      {
        timing: "instant",
        text: "Exhaust your seeker during your delve to approach an adjacent position.",
      },
    ],
  },
  {
    id: "PRC-163",
    name: "Smooth Handoff",
    type: "moment",
    cost: 1,
    abilities: [
      {
        timing: "instant",
        text: "Return a grid card to your Council, then stage a card.",
      },
    ],
  },
  {
    id: "PRC-164",
    name: "Smash & Grab",
    type: "moment",
    cost: 0,
    abilities: [
      {
        timing: "reaction",
        text: "As you complete a Council breach, steal 2 shards from the defender.",
      },
    ],
  },
];
