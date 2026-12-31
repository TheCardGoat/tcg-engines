import assert from "node:assert/strict";
import test from "node:test";
import { nativeAbilities } from "./import-card-data.mjs";
import { asCard, asPrinting, validateSet } from "./swu-db.mjs";
import { readDefinition, signGenerated, unchangedGenerated } from "./existing.mjs";

const row = {
  Set: "TST",
  Number: "001",
  Name: "Sample",
  Type: "Unit",
  VariantType: "Normal",
  cid: "0123456789",
  FrontArt: "https://cdn.swu-db.com/card.png",
  Cost: "1",
  HP: "3",
  Power: "1",
  Rarity: "Common",
  Unique: false,
  Arenas: ["Ground"],
};
const variant = { ...row, Number: "002", VariantType: "Hyperspace", cid: "9876543210" };
const parse = (data, total_cards = data.length) =>
  validateSet({ setId: "TST", numberCards: 1 }, { data, total_cards });

test("rejects incomplete or misleading set and printing identities", () => {
  assert.throws(() => parse([row], 2), /Incomplete/);
  assert.throws(() => parse([row, row]), /duplicate/);
  assert.throws(() => parse([row, { ...variant, Name: "Other" }]), /variant parent/);
  assert.throws(() => parse([{ ...row, Number: "002" }]), /sequence/);
  assert.throws(() => parse([{ ...row, FrontArt: "https://example.org/stale" }]), /Invalid/);
  assert.throws(() => asCard({ ...row, Cost: "1.5" }), /Invalid Cost/);
});

test("stable release fingerprints ignore prices and order but flag card changes", () => {
  const ready = parse([row, variant]);
  assert.equal(
    ready.metadataSha256,
    parse([{ ...variant, MarketPrice: "100" }, row]).metadataSha256,
  );
  assert.notEqual(ready.metadataSha256, parse([{ ...row, HP: "1" }, variant]).metadataSha256);
  assert.deepEqual(ready.parents.get(row.cid).variants, [variant]);
  assert.equal(asPrinting(row).id, "TST_001");
  assert.equal(asPrinting(variant).id, variant.cid);
});

test("indexes references separately from unconditional printed abilities", () => {
  const sample = asCard({
    ...row,
    Keywords: ["Raid", "Shielded", "Hidden"],
    FrontText: "Raid 1 (reminder)\nShielded\nWhile upgraded, this unit gains Hidden.",
  });
  assert.deepEqual(sample.keywords, ["raid", "shielded"]);
  assert.equal(sample.power, 1);
  assert.deepEqual(
    asCard({ ...row, Type: "Token Upgrade", Power: "-1", HP: "-1", Number: "T01" }).types,
    ["upgrade", "token"],
  );
});

test("annotated and manually authored effects are never evaluated and survive variant merges", () => {
  const body =
    'export const sample = {id:"id",setId:{set:"TST",number:1}, printings:[],abilities:[ability.custom("value, [brackets]")]} satisfies SwuUnitCard;';
  const signed = signGenerated(body);
  assert.equal(unchangedGenerated(signed), true);
  assert.equal(unchangedGenerated(signed + " // hand edit"), false);
  assert.equal(unchangedGenerated(body), false);
  const local = readDefinition("sample.ts", body);
  const next = local.withPrintings([asPrinting(row)]);
  assert.ok(next.includes('abilities:[ability.custom("value, [brackets]")]'));
  assert.equal(readDefinition("sample.ts", next).card.printings[0].id, "TST_001");
});

test("base locations are traits, not identity suffixes, and conflicts require review", () => {
  const base = { ...row, Type: "Base", Name: "Echo Base", Subtitle: "Hoth" };
  for (const Traits of [undefined, ["HOTH"]]) {
    const card = asCard({ ...base, Traits });
    assert.deepEqual(card.traits, ["hoth"]);
    assert.equal(card.subtitle, undefined);
    assert.equal(card.canonicalId, "echo-base");
  }
  assert.throws(() => asCard({ ...base, Traits: ["NABOO"] }), /location/);
  assert.throws(() => asCard({ ...base, Subtitle: undefined }), /location/);
  assert.equal(asCard({ ...row, Subtitle: "Hoth" }).subtitle, "Hoth");
});

test("leader with two reminders and no keyword index", () => {
  const leader = asCard({
    ...row,
    Type: "Leader",
    Keywords: null,
    BackText: "Ambush (attack) Raid 1 (power)",
  });
  assert.deepEqual(leader.keywords, ["ambush", "raid"]);
  assert.equal(
    asCard({ ...row, Keywords: null, FrontText: "If a unit attacks, Raid 1." }).keywords,
    undefined,
  );
});

test("unknown clauses stay out of play even when the general parser can propose the first instruction", () => {
  const suggestions = [];
  const card = {
    id: "test",
    cardType: "unit",
    text: "When Played: Draw a card. If you do, heal 99 damage from your base.\nOn Attack: Give an Experience token to this unit.",
  };
  const abilities = nativeAbilities(card, suggestions);
  assert.deepEqual(
    abilities.map((a) => a.trigger.event),
    ["attack"],
  );
  assert.equal(suggestions.length, 1);
  assert.equal(suggestions[0].source, "text/1");
  assert.equal(suggestions[0].suggestion[0].effects[0].type, "draw");
});

test("unknown attachment conditions and unrecognized deployment clauses are never auto-played", () => {
  for (const [cardType, field, text] of [
    ["upgrade", "text", "Attach to a unit with a new restriction."],
    [
      "leader",
      "epicAction",
      "Epic Action: If you control 5 or more resources, deploy this leader. Then, draw 3 cards.",
    ],
  ]) {
    const drafts = [];
    assert.deepEqual(nativeAbilities({ id: "test", cardType, [field]: text }, drafts), []);
    assert.equal(drafts[0].source, field + "/1");
  }
});

test("a complete token payment compiles; changing the recipient type reopens review", () => {
  const text =
    "When Played/On Attack: You may defeat a Shield token on a friendly Gungan unit. If you do, create a Beast token and give a Shield token to it.";
  const card = { id: "test", cardType: "unit", text };
  assert.deepEqual(
    nativeAbilities(card).map((a) => a.effects[0].effects[0].type),
    ["removeShield", "removeShield"],
  );
  const drafts = [];
  assert.deepEqual(
    nativeAbilities({ ...card, text: text.replace("Gungan", "Wookiee") }, drafts),
    [],
  );
  assert.equal(drafts.length, 1);
});
