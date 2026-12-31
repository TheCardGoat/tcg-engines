import { normalizeRulesText } from "./ability-review.mjs";
import { baseTraits } from "./swu-db.mjs";

// Publisher's displayed value, secondary feed value and exact printing URL.
// Require review again if either value, the owner or the printing changes.
const publisherChecks = new Map([
  [
    "1994773472",
    {
      set: "SHD",
      number: "085",
      field: "HP",
      printed: 1,
      feed: "3",
      page: "6abb8bdca461dd197268c109?printing=6abba5c34b9f51472e1538af",
    },
  ],
  [
    "2965702252",
    {
      set: "SHD",
      number: "165",
      field: "Cost",
      printed: 2,
      feed: "3",
      page: "6abb8e2f251fe8c409c565bd?printing=6abba6093de1fc8660bb7293",
    },
  ],
  [
    "8095362491",
    {
      set: "SHD",
      number: "214",
      field: "HP",
      printed: 2,
      feed: "3",
      page: "6abb8e99abfe81703362a5a4?printing=6abba638aa9eec13f734e728",
    },
  ],
  [
    "0875657287",
    {
      set: "IBH",
      number: "55",
      field: "Cost",
      printed: 3,
      feed: "2",
      page: "6abb94e71b4b3029af8a843f?printing=6abbc07e98d1985124aeca6b",
    },
  ],
  [
    "9395521170",
    {
      set: "IBH",
      number: "73",
      field: "Cost",
      printed: 3,
      feed: "2",
      page: "6abb94ee1b4b3029af8a8541?printing=6abbc08098d1985124aecc0f",
    },
  ],
  [
    "8753464080",
    {
      set: "IBH",
      number: "101",
      field: "Cost",
      printed: 3,
      feed: "2",
      page: "6abb95622336930415269ff7?printing=6abbc0c613862c78ee719244",
    },
  ],
  [
    "6330903136",
    {
      set: "TWI",
      number: "113",
      field: "HP",
      printed: 4,
      feed: "3",
      page: "6abb9003c720a5c9cd8164c5?printing=6abbad8b6b0478d743c233a8",
    },
  ],
  [
    "7289764651",
    {
      set: "TWI",
      number: "054",
      field: "Cost",
      printed: 4,
      feed: "3",
      page: "6abb8f985fc2bdcc8cb56c88?printing=6abbad4092a75b3683054743",
    },
  ],
  [
    "8655450523",
    {
      set: "TWI",
      number: "138",
      field: "HP",
      printed: 6,
      feed: "3",
      page: "6abb9012c720a5c9cd8169c9?printing=6abbad8c6b0478d743c23591",
    },
  ],
  [
    "0511508627",
    {
      set: "TWI",
      number: "097",
      field: "HP",
      printed: 4,
      feed: "5",
      page: "6abb8f3af9999e5654430b16?printing=6abbaccbd4cc42791123fc21",
    },
  ],
  [
    "8170738715",
    {
      set: "LAW",
      number: "156",
      field: "HP",
      printed: 4,
      feed: "3",
      page: "6abb97bf71c3b2b9105f1c18?printing=6abbc846887108d807d55b81",
    },
  ],
  [
    "2755329102",
    {
      set: "LOF",
      number: "207",
      field: "HP",
      printed: 1,
      feed: "4",
      page: "6abb9444cb87d6ec0fc7d8f9?printing=6abbba2a3f2b7ff70bcaeb67",
    },
  ],
  [
    "2260777958",
    {
      set: "TWI",
      number: "045",
      field: "Arenas",
      printed: "ground",
      feed: ["Space"],
      page: "6abb8f925fc2bdcc8cb56ac2?printing=6abbad14c5cede85942dca21",
    },
  ],
  [
    "6757031085",
    {
      set: "JTL",
      number: "222",
      field: "Arenas",
      printed: "space",
      feed: ["Ground"],
      page: "6abb927eb7d25d2ba072900f?printing=6abbb46eae9c61f9d90225f2",
    },
  ],
  [
    "9667260960",
    {
      set: "JTL",
      number: "259",
      field: "Arenas",
      printed: "ground",
      feed: ["Space"],
      page: "6abb92cfd0061eb813d1d617?printing=6abbb4a9a66cfd0777d14594",
    },
  ],
  [
    "0656766123",
    {
      set: "ASH",
      number: "081",
      field: "Arenas",
      printed: "space",
      feed: ["Ground"],
      page: "6abb996dd7d0aa97c36fa25f?printing=6abbcce745d3914b6071dc34",
    },
  ],
  [
    "9985638644",
    {
      set: "SOR",
      number: "215",
      field: "Type",
      printed: "upgrade",
      feed: "Event",
      page: "6abb8cfdde6214ea0e762b16?printing=6abba3a94cfcc78a16f22895",
    },
  ],
  [
    "9185282472",
    {
      set: "TWI",
      number: "244",
      field: "HP",
      printed: 4,
      feed: "5",
      page: "6abb90bfe9810560a6b8ef1e?printing=6abbae0404c18b4109f92424",
    },
  ],
  [
    "0856603950",
    {
      set: "IC27",
      number: "192",
      field: "HP",
      printed: 4,
      feed: "5",
      page: "6abb90bfe9810560a6b8ef1e?printing=6b0830656685a374245054ae",
    },
  ],
  [
    "1747533523",
    {
      set: "SHD",
      number: "043",
      field: "HP",
      printed: 2,
      feed: "3",
      page: "6abb8dae68ad15774f2a2630?printing=6abba595474972482d4e49f7",
    },
  ],
  [
    "8777351722",
    {
      set: "TWI",
      number: "012",
      field: "Power",
      printed: 4,
      feed: "5",
      page: "6abb8f845fc2bdcc8cb566ba?printing=6abbad13c5cede85942dc849",
    },
  ],
  [
    "6234240452",
    {
      set: "ASH",
      number: "253",
      field: "Power",
      printed: 2,
      feed: "3",
      page: "6abb9a80ec4dc2579c28425d?printing=6abbce4d3aef5080dc58cb33",
    },
  ],
  // The card FAQ for TWI 096 adds the Twi’lek trait omitted by the gallery.
  [
    "0505904136",
    {
      set: "SHD",
      number: "114",
      field: "Traits",
      printed: ["imperial", "official"],
      feed: ["IMPERIAL", "OFFICER"],
      page: "6abb8de43256422f3efbeb89?printing=6abba5c54b9f51472e153aaa",
    },
  ],
  [
    "8261033110",
    {
      set: "SHD",
      number: "233",
      field: "Traits",
      printed: ["tactic"],
      feed: ["LAW"],
      page: "6abb8ea3abfe81703362aa01?printing=6abba639aa9eec13f734e881",
    },
  ],
  [
    "5787840677",
    {
      set: "LOF",
      number: "262",
      field: "Traits",
      printed: ["tactic"],
      feed: ["LEARNED"],
      page: "6abb948020bcff5d45ef10bf?printing=6abbba6cb4b566da2fe9425d",
    },
  ],
  [
    "6190335038",
    {
      set: "TWI",
      number: "096",
      field: "Traits",
      printed: ["force", "jedi", "republic", "twi'lek"],
      feed: ["FORCE", "JEDI", "REPUBLIC"],
      page: "6abb8fcc10dda82c75da8cb4?printing=6abbad4392a75b3683054aae",
      errata: "https://starwarsunlimited.com/es/how-to-play?chapter=reglas-del-juego",
    },
  ],
]);

// Managed printings use the last independently verified value. A change
// in the secondary feed still reopens reviewMetadata below.
export function withPublisherStats(card, row) {
  const expected = publisherChecks.get(row.cid);
  if (
    !expected ||
    card.id !== row.cid ||
    expected.set !== row.Set ||
    expected.number !== row.Number
  )
    return card;
  if (expected.field === "Type" && card.cardType !== expected.printed)
    throw new Error("Review printed card type for " + row.cid);
  const key = { Cost: "cost", HP: "hp", Power: "power", Arenas: "arena" }[expected.field];
  return key ? { ...card, [key]: expected.printed } : card;
}

function compare(value) {
  return (Array.isArray(value) ? value.map(compare).sort().join("|") : String(value ?? ""))
    .replaceAll("’", "'")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

function symbols(value) {
  return (
    normalizeRulesText(compare(value))
      // FFG icons and the two public database encodings. Preserve the
      // quantity and require the complete icon, including its closing brace.
      .replace(
        /\{{1,2}(exhaust|c=\d+|command|cunning|villainy|heroism|vigilance|aggression)\}{1,2}/g,
        "$1",
      )
      .replace(/\[(command|cunning|villainy|heroism|vigilance|aggression)\]/g, "$1")
      .replace(/\[(\d+) resources?(?=[,\] ])/g, "[c=$1")
      .replace(/\[c=(\d+)\]/g, "c=$1")
      .replace(/(?<=\bpay )c=(\d+)\b/g, "$1")
      .replace(/\b([’']?c-3p)0\b/g, "$1o")
  );
}
function combined(front, back) {
  return back ? [...new Set([...(front ?? []), ...back])] : front;
}

function printedType(card) {
  if (!card.types.includes("token")) return card.cardType;
  if (card.cardType === "upgrade") return "token upgrade";
  if (card.types.includes("unit")) return "token unit";
  if (card.title === "The Force") return "force token";
  if (card.title === "Credit") return "credit token";
  return "token";
}

export function reviewMetadata(card, row) {
  const hasLocation = card.cardType === "base";
  const values = {
    // Types and arenas can change targeting even when the rules text agrees.
    ...(card.types && {
      Type: printedType(card),
      Arenas: card.arena,
    }),
    Name: card.backSideTitle ? card.title + " // " + card.backSideTitle : card.title,
    Subtitle: card.backSideSubtitle
      ? card.subtitle + " // " + card.backSideSubtitle
      : card.subtitle,
    Cost: card.cost,
    Power: card.power ?? card.upgradePower,
    HP: card.hp ?? card.upgradeHp,
    FrontText: card.text,
    BackText: card.deployBox,
    EpicAction: card.epicAction,
    Unique: card.unique,
    Rarity: card.rarity,
    Aspects: combined(card.aspects, card.backSideAspects),
    Traits: combined(card.traits, card.backSideTraits),
  };
  const expected = publisherChecks.get(row.cid);
  const fields = [],
    notation = [];
  let reviewed;
  for (const [field, local] of Object.entries(values)) {
    const raw = row[field];
    if (expected?.field === field) {
      if (
        card.id === row.cid &&
        row.Set === expected.set &&
        row.Number === expected.number &&
        JSON.stringify(local) === JSON.stringify(expected.printed) &&
        JSON.stringify(raw) === JSON.stringify(expected.feed)
      ) {
        reviewed = {
          field,
          printed: local,
          feed: raw,
          url: "https://www.starwarsunlimited.com/card/" + expected.page,
          ...(expected.errata && { errata: expected.errata }),
        };
      } else fields.push(field);
      continue;
    }
    const remote =
      hasLocation && field === "Traits"
        ? baseTraits(row)
        : hasLocation && field === "Subtitle"
          ? undefined
          : raw;
    if (compare(remote) === compare(local)) continue;
    // The provider omits the arena for the three Beast printings and
    // Mandalorian. Keep the explicit CR 3.7 token arena in the catalog.
    if (
      field === "Arenas" &&
      local === "ground" &&
      remote == null &&
      row.Type === "Token Unit" &&
      ["Beast", "Mandalorian"].includes(row.Name)
    ) {
      notation.push(field);
      continue;
    }
    if (
      (["FrontText", "BackText", "EpicAction"].includes(field) &&
        symbols(local) === symbols(remote)) ||
      (field === "Name" && compare(remote) === "c-3p0" && compare(local) === "c-3po") ||
      // Fortify attaches to the base. It supplies no unit stat icons.
      (card.cardType === "upgrade" &&
        card.keywords?.includes("fortify") &&
        ["Power", "HP"].includes(field) &&
        local === 0 &&
        raw == null)
    ) {
      notation.push(field);
    } else fields.push(field);
  }
  return { fields, notation, reviewed };
}
