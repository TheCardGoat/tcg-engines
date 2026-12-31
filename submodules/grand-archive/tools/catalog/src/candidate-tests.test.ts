import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { it, expect } from "vitest";
import { candidateTestReferences } from "./candidate-tests.ts";

it("indexes named value imports without crediting comments, shadows, types, skipped tests or other packages", async () => {
  const directory = await mkdtemp(path.join(tmpdir(), "ga-candidate-tests-"));
  try {
    await writeFile(
      path.join(directory, "candidate-b.test.ts"),
      `
      import {visible as card,shadow,unused,type Marker,skipped,typed,shorthand} from "./testing/review-set.ts";
      import {other} from "./other.ts";
      type Shape=typeof typed;
      // unused, shadow
      function call(shadow:Marker){ return [shadow,other]; }
      it.skip("later",()=>start(skipped));
      it("plays a card",()=>start(card,card,{shorthand}));
    `,
    );
    await writeFile(
      path.join(directory, "candidate-a.test.ts"),
      `
      import {visible} from "./testing/review-set.ts";
      it("checks a second use",()=>play(visible));
    `,
    );
    await writeFile(
      path.join(directory, "unrelated.test.ts"),
      `
      import {unused} from "./testing/review-set.ts";
      check(unused);
    `,
    );
    expect(await candidateTestReferences(directory)).toEqual(
      new Map([
        ["visible", ["candidate-a.test.ts", "candidate-b.test.ts"]],
        ["shorthand", ["candidate-b.test.ts"]],
      ]),
    );
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});
