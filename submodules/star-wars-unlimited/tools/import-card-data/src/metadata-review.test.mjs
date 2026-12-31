import assert from "node:assert/strict";
import test from "node:test";
import { reviewMetadata, withPublisherStats } from "./metadata-review.mjs";

test("normalizes printed cost and aspect icons but preserves the amount and instructions", () => {
  const text = "Action [1 resource, Exhaust]: A [Heroism] unit gets –1/–0.";
  const row = { FrontText: "Action [{{C=1}}, {Exhaust}]: A Heroism unit gets -1/-0." };
  const { fields, notation } = reviewMetadata({ text }, row);
  assert.deepEqual(fields, []);
  assert.deepEqual(notation, ["FrontText"]);
  for (const change of [
    text.replace("1 resource", "2 resources"),
    text.replace("Heroism", "Villainy"),
    text.replace("–1", "1"),
    text.replace("A [", "Another ["),
  ])
    assert.deepEqual(reviewMetadata({ text: change }, row).fields, ["FrontText"]);
});

test("disagreements verified with the publisher reopen when either value changes", () => {
  const card = { id: "1747533523", hp: 2 };
  const row = { cid: card.id, Set: "SHD", Number: "043", HP: "3" };
  const { fields, reviewed } = reviewMetadata(card, row);
  assert.deepEqual(fields, []);
  assert.equal(reviewed.printed, 2);
  assert.match(reviewed.url, /^https:\/\/www.starwarsunlimited.com\/card\//);
  assert.deepEqual(reviewMetadata({ ...card, hp: 3 }, row).fields, ["HP"]);
  for (const change of [{ HP: "2" }, { HP: "1" }, { Number: "044" }, { Set: "TWI" }])
    assert.deepEqual(reviewMetadata(card, { ...row, ...change }).fields, ["HP"]);
});

test("verify both sides of split cards and distinguish absent modifiers from a changed cost", () => {
  const card = {
    title: "A",
    backSideTitle: "B",
    traits: ["imperial", "official"],
    backSideTraits: ["imperial", "vehicle"],
  };
  const row = { Name: "A // B", Traits: ["OFFICIAL", "IMPERIAL", "VEHICLE"] };
  assert.deepEqual(reviewMetadata(card, row).fields, []);
  assert.deepEqual(reviewMetadata(card, { Name: "A", Traits: ["Imperial", "Official"] }).fields, [
    "Name",
    "Traits",
  ]);
  const upgrade = { cardType: "upgrade", keywords: ["fortify"], upgradeHp: 0, upgradePower: 0 };
  assert.deepEqual(reviewMetadata(upgrade, {}).fields, []);
  assert.deepEqual(reviewMetadata(upgrade, { HP: "1" }).fields, ["HP"]);
  assert.deepEqual(reviewMetadata({ ...upgrade, keywords: [] }, {}).fields, ["Power", "HP"]);
});

test("verified reprints use the publisher HP and reopen a changed feed without changing the engine", () => {
  for (const [cid, Set, Number] of [
    ["0856603950", "IC27", "192"],
    ["9185282472", "TWI", "244"],
  ]) {
    const row = { cid, Set, Number, HP: "5" };
    const original = { id: cid, hp: 5 };
    const pinned = withPublisherStats(original, row);
    assert.equal(pinned.hp, 4);
    assert.equal(original.hp, 5);
    assert.equal(reviewMetadata(pinned, row).reviewed.printed, 4);
    assert.deepEqual(reviewMetadata(pinned, { ...row, HP: "6" }).fields, ["HP"]);
    assert.equal(withPublisherStats(original, { ...row, Number: "193" }), original);
  }
});

test("cost, arena and category are independently checked for each printing", () => {
  const row = {
    cid: "2965702252",
    Set: "SHD",
    Number: "165",
    Cost: "3",
    Type: "Unit",
    Arenas: ["Ground"],
  };
  const unit = { id: row.cid, cardType: "unit", types: ["unit"], arena: "ground", cost: 3, hp: 2 };
  const card = withPublisherStats(unit, row);
  assert.equal(card.cost, 2);
  assert.equal(card.hp, 2);
  assert.deepEqual(reviewMetadata(card, { ...row, HP: "2" }).fields, []);
  assert.equal(reviewMetadata(card, row).reviewed.field, "Cost");
  assert.deepEqual(
    reviewMetadata(card, { ...row, HP: "2", Type: "Event", Arenas: ["Space"], Cost: "4" }).fields,
    ["Type", "Arenas", "Cost"],
  );
  const conflict = {
    cid: "6757031085",
    Set: "JTL",
    Number: "222",
    Type: "Unit",
    Arenas: ["Ground"],
  };
  const space = { id: conflict.cid, types: ["unit"], cardType: "unit", arena: "space" };
  assert.equal(reviewMetadata(space, conflict).reviewed.printed, "space");
  assert.deepEqual(reviewMetadata(space, { ...conflict, Arenas: ["Ground", "Space"] }).fields, [
    "Arenas",
  ]);
  assert.throws(
    () =>
      withPublisherStats(
        { id: "9985638644", cardType: "event" },
        { cid: "9985638644", Set: "SOR", Number: "215" },
      ),
    /card type/,
  );
});

test("the published trait erratum takes precedence and an extra or missing trait reopens review", () => {
  const row = {
    cid: "6190335038",
    Set: "TWI",
    Number: "096",
    Traits: ["FORCE", "JEDI", "REPUBLIC"],
  };
  const traits = ["force", "jedi", "republic", "twi'lek"];
  const card = { id: row.cid, traits };
  assert.deepEqual(reviewMetadata(card, row).fields, []);
  assert.match(reviewMetadata(card, row).reviewed.errata, /starwarsunlimited\.com/);
  assert.deepEqual(reviewMetadata({ ...card, traits: traits.slice(0, -1) }, row).fields, [
    "Traits",
  ]);
  assert.deepEqual(reviewMetadata(card, { ...row, Traits: [...row.Traits, "FRIEND"] }).fields, [
    "Traits",
  ]);
});
