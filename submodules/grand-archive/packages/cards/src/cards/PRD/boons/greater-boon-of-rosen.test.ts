import { pantheon } from "../../../testing/pantheon.ts";
import { lavastorm } from "../../RDO/actions/lavastorm.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { seaspriteDiver } from "../../SP4/allies/seasprite-diver.ts";
import { powercell } from "../../MRC/tokens/powercell.ts";
import { greaterBoonOfRosen } from "./greater-boon-of-rosen.ts";
import { it, expect } from "vitest";

/** @covers dnqUeoEgJi-a1 */
/** @covers dnqUeoEgJi-a2 */
for (const own of [true, false])
  it(`sacrifices exactly two Powercell items, then replaces only friendly Automaton deaths (friendly=${own})`, () => {
    const { game, p, q, command, bestow, pass, pay } = pantheon(greaterBoonOfRosen, {
      reserve: 7,
      zones: {
        hand: [lavastorm],
        field: [powercell, powercell, own ? seaspriteDiver : woodlandSquirrels],
      },
      second: { field: [powercell, own ? woodlandSquirrels : seaspriteDiver] },
    });
    const cells = p.cards(powercell).map((c) => c.objectId),
      bad = q.card(powercell).objectId;
    const before = game.state;
    for (const costSelections of [
      [],
      [cells.slice(0, 1)],
      [[cells[0]!, cells[0]!]],
      [[cells[0]!, bad]],
    ]) {
      expect(p.tryExecute(command(3, { costSelections })).ok).toBe(false);
      expect(game.state).toEqual(before);
    }
    bestow(3, { costSelections: [cells] });
    expect(p.cards(powercell)).toHaveLength(0);
    expect(q.cards(powercell)).toHaveLength(1);
    p.activate(lavastorm, { reservePayment: pay(4) });
    pass();
    expect(p.cards(powercell, { zone: "field" })).toHaveLength(own ? 1 : 0);
    expect(q.cards(powercell, { zone: "field" })).toHaveLength(1);
    expect((own ? p : q).cards(seaspriteDiver, { zone: "graveyard" })).toHaveLength(1);
  });
